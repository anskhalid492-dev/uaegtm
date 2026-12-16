// D1 implementation of People and Companies search over the index of migration b2b/0003.
//
// Bounded like Local Business search (d1-local.ts): every query reads ONE index through an explicit
// LIMIT window (the "driver", in name order) and checks every other filter on the row it read, with
// plain comparisons and instr() only (no per-row json_each, no temporary tables: D1 bills those reads).
// - Results stop as soon as the page is full; if the window runs out first the page is marked partial
//   and the cursor continues where the scan stopped.
// - Counts are a separate call over a bounded window: exact when the window held everything,
//   otherwise "at least" (a lower bound), never presented as exact.
// - People results are privacy-checked after the query (suppressed people are also removed at write
//   time); companies carry no personal data.

import type { Db } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";
import { COMPANY_FLAG_BITS, listOf, PEOPLE_FLAG_BITS } from "./b2b-index";
import type { B2BCounts, CompanyFacet, CompanyHit, CompanyQuery, CompanySearchService, FacetCounts, Page, PeopleFacet, PeopleQuery, PeopleSearchService, PersonHit, Range } from "./b2b-types";
import type { PrivacyGuard } from "./d1-local";
import { InvalidQuery, type IncludeExclude } from "./types";

export type B2BLimits = { resultsWindow: number; keywordWindow: number; countsBudget: number };
export const B2B_DEFAULT_LIMITS: B2BLimits = { resultsWindow: 15_000, keywordWindow: 2_000, countsBudget: 50_000 };
const MAX_LIMIT = 100;
const MAX_WORDS = 5;
const MAX_VALUES = 200;
/** Filter values are matched with instr() against "|a|b|": no value may contain the separator. */
const SAFE = /^[^|"\\\u0000-\u001f]{1,200}$/;
const FACET_VALUES = 50;
/** Rows read per counted row (measured on the D1 engine: index entry + row + join ≈ 2.6). */
const READS_PER_ROW = 3;

type Cond = { col: string; in?: string[]; out?: string[] };
type Filters = { conds: Cond[]; ranges: { col: string; r: Range }[]; equals: { col: string; v: string }[]; all: number; none: number; words: string[] };
type Driver = { kind: "words"; word: string } | { kind: "equals"; col: string; v: string } | { kind: "sort" };
type Spec = { table: string; words: string; indexed: Set<string> };

const PEOPLE: Spec = { table: "search_people", words: "search_people_words", indexed: new Set(["seniority", "function", "emirate", "company_id"]) };
const COMPANIES: Spec = { table: "search_companies", words: "search_companies_words", indexed: new Set(["industry", "size_band", "hq_emirate", "domain"]) };

export function encodeB2BCursor(sortKey: string, doc: number) {
  return btoa(unescape(encodeURIComponent(JSON.stringify([sortKey, doc])))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeCursor(c: string | undefined): [string, number] | null {
  if (!c) return null;
  try {
    const v = JSON.parse(decodeURIComponent(escape(atob(c.replace(/-/g, "+").replace(/_/g, "/")))));
    if (Array.isArray(v) && typeof v[0] === "string" && Number.isInteger(v[1])) return [v[0], v[1]];
  } catch {
    /* fall through */
  }
  throw new InvalidQuery("Invalid cursor");
}

function values(v: string[] | undefined, what: string): string[] | undefined {
  if (!v?.length) return undefined;
  if (v.length > MAX_VALUES || v.some((x) => typeof x !== "string" || !SAFE.test(x))) throw new InvalidQuery(`Invalid ${what}`);
  return v;
}
const cond = (col: string, v: IncludeExclude | undefined, what: string): Cond[] => {
  const c = { col, in: values(v?.in, what), out: values(v?.out, what) };
  return c.in || c.out ? [c] : [];
};
function range(col: string, r: Range | undefined): { col: string; r: Range }[] {
  if (!r) return [];
  for (const x of [r.min, r.max]) if (x !== undefined && (typeof x !== "number" || !Number.isFinite(x))) throw new InvalidQuery("Invalid range");
  return r.min !== undefined || r.max !== undefined ? [{ col, r }] : [];
}
function flagBits(table: Record<string, number>, list: string[] | undefined): number {
  let f = 0;
  for (const k of list ?? []) {
    if (!(k in table)) throw new InvalidQuery("Unknown filter");
    f |= table[k];
  }
  return f;
}
function wordsOf(text: string | undefined): string[] {
  const ws = [...new Set(normalizeName(text ?? "").split(" ").filter(Boolean))];
  if (ws.length > MAX_WORDS) throw new InvalidQuery(`Use at most ${MAX_WORDS} keywords`);
  return ws;
}

/** SQL for every filter except the driver's own, checked on the row x (plain comparisons only). */
function residual(f: Filters, skipCol?: string): { sql: string; args: unknown[] } {
  const parts = ["x.visible = 1"];
  const args: unknown[] = [];
  for (const c of f.conds) {
    if (c.col === skipCol) continue;
    if (c.in) {
      parts.push(`instr(?, '|' || x.${c.col} || '|') > 0`);
      args.push(`|${c.in.join("|")}|`);
    }
    if (c.out) {
      parts.push(`(x.${c.col} IS NULL OR instr(?, '|' || x.${c.col} || '|') = 0)`);
      args.push(`|${c.out.join("|")}|`);
    }
  }
  for (const { col, r } of f.ranges) {
    if (r.min !== undefined) {
      parts.push(`x.${col} >= ?`);
      args.push(r.min);
    }
    if (r.max !== undefined) {
      parts.push(`x.${col} <= ?`);
      args.push(r.max);
    }
  }
  for (const e of f.equals) {
    parts.push(`x.${e.col} = ?`);
    args.push(e.v);
  }
  if (f.all) {
    parts.push("(x.flags & ?) = ?");
    args.push(f.all, f.all);
  }
  if (f.none) {
    parts.push("(x.flags & ?) = 0");
    args.push(f.none);
  }
  // Every keyword must start a word of the row (its stored keyword list), the driver's included.
  for (const w of f.words) {
    parts.push("instr(x.terms, ?) > 0");
    args.push(`"${w}`);
  }
  return { sql: parts.join(" AND "), args };
}

function driverOf(s: Spec, f: Filters): Driver {
  if (f.words.length) return { kind: "words", word: [...f.words].sort((a, b) => b.length - a.length)[0] };
  const eq = f.equals.find((e) => s.indexed.has(e.col));
  if (eq) return { kind: "equals", col: eq.col, v: eq.v };
  // A filter with exactly one included value can drive through its (value, name) index.
  const one = f.conds.find((c) => s.indexed.has(c.col) && c.in?.length === 1);
  if (one) return { kind: "equals", col: one.col, v: one.in![0] };
  return { kind: "sort" };
}

/** (sort_key, doc) of the driver's next `limit` entries after the cursor, in name order. */
function windowSql(s: Spec, d: Driver, cursor: [string, number] | null, limit: number, keywordWindow: number): { sql: string; args: unknown[] } {
  const after = cursor ? " AND (sort_key, doc) > (?, ?)" : "";
  const cargs = cursor ? [cursor[0], cursor[1]] : [];
  if (d.kind === "words") {
    // Exact word in name order, plus longer words starting with it (bounded window), merged in name
    // order with the LIMIT on the compound itself (wrapping it would make SQLite sort everything).
    return {
      sql: `SELECT sort_key, doc FROM ${s.words} WHERE term = ?${after}
            UNION SELECT sort_key, doc FROM (SELECT sort_key, doc FROM ${s.words} WHERE term > ? AND term < ? LIMIT ?) WHERE 1${after}
            ORDER BY sort_key, doc LIMIT ?`,
      args: [d.word, ...cargs, d.word, `${d.word}￿`, keywordWindow, ...cargs, limit],
    };
  }
  if (d.kind === "equals") return { sql: `SELECT sort_key, doc FROM ${s.table} WHERE visible = 1 AND ${d.col} = ?${after} ORDER BY sort_key, doc LIMIT ?`, args: [d.v, ...cargs, limit] };
  return { sql: `SELECT sort_key, doc FROM ${s.table} WHERE visible = 1${after} ORDER BY sort_key, doc LIMIT ?`, args: [...cargs, limit] };
}

type Base<Row> = { db: Db; spec: Spec; limits: B2BLimits; select: string; join: string; hit: (r: Row) => unknown };

async function runSearch<Row extends { sort_key: string; doc: number }>(b: Base<Row>, f: Filters, cursorStr: string | undefined, limitIn: number | undefined): Promise<{ rows: Row[]; nextCursor: string | null; partial: boolean; exhaustive: boolean }> {
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limitIn ?? 25)));
  const cursor = decodeCursor(cursorStr);
  const d = driverOf(b.spec, f);
  const skip = d.kind === "equals" ? d.col : undefined;
  const w = windowSql(b.spec, d, cursor, b.limits.resultsWindow, b.limits.keywordWindow);
  const res = residual({ ...f, equals: f.equals.filter((e) => e.col !== skip), conds: f.conds.filter((c) => !(c.col === skip && c.in?.length === 1 && !c.out)) }, undefined);
  const page = b.db
    .prepare(`SELECT ${b.select} FROM (${w.sql}) w JOIN ${b.spec.table} x ON x.doc = w.doc ${b.join} WHERE ${res.sql} ORDER BY w.sort_key, w.doc LIMIT ?`)
    .bind(...w.args, ...res.args, limit + 1);
  const overflow =
    d.kind === "words"
      ? b.db.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM ${b.spec.words} WHERE term > ? AND term < ? LIMIT ?)`).bind(d.word, `${d.word}￿`, b.limits.keywordWindow + 1).first<{ n: number }>()
      : Promise.resolve({ n: 0 });
  const [{ results }, over] = await Promise.all([page.all<Row>(), overflow]);
  const exhaustive = (over?.n ?? 0) <= b.limits.keywordWindow;
  if (results.length > limit) {
    const last = results[limit - 1];
    return { rows: results.slice(0, limit), nextCursor: encodeB2BCursor(last.sort_key, last.doc), partial: false, exhaustive };
  }
  // Not a full page: either everything was shown, or the window ran out first (then continue there).
  const end = windowSql(b.spec, d, cursor, b.limits.resultsWindow, b.limits.keywordWindow);
  const stop = await b.db.prepare(`SELECT sort_key, doc FROM (${end.sql}) LIMIT 1 OFFSET ?`).bind(...end.args, b.limits.resultsWindow - 1).first<{ sort_key: string; doc: number }>();
  return { rows: results, nextCursor: stop ? encodeB2BCursor(stop.sort_key, stop.doc) : null, partial: !!stop, exhaustive };
}

async function runCounts<F extends string>(b: Base<unknown>, f: Filters, facets: F[], facetCol: Record<F, string>): Promise<B2BCounts<F>> {
  // Budget in rows READ: each counted row costs ~3 reads (driver index entry, row, join). The total
  // gets half of the budget, the facets share the other half.
  const totalWindow = Math.max(500, Math.floor(b.limits.countsBudget / 2 / READS_PER_ROW));
  const each = Math.max(500, Math.floor(b.limits.countsBudget / 2 / READS_PER_ROW / Math.max(1, facets.length)));
  const total = async () => {
    const d = driverOf(b.spec, f);
    const w = windowSql(b.spec, d, null, totalWindow, b.limits.keywordWindow);
    const res = residual(f);
    const r = await b.db.prepare(`SELECT COUNT(*) AS scanned, COALESCE(SUM(CASE WHEN ${res.sql} THEN 1 ELSE 0 END), 0) AS hits FROM (${w.sql}) w JOIN ${b.spec.table} x ON x.doc = w.doc`).bind(...res.args, ...w.args).first<{ scanned: number; hits: number }>();
    return { value: r?.hits ?? 0, kind: (r?.scanned ?? 0) < totalWindow ? ("exact" as const) : ("at_least" as const) };
  };
  // Each facet counts with every filter except its own (so the other values stay choosable).
  const facet = async (name: F): Promise<[F, FacetCounts]> => {
    const col = facetCol[name];
    const g: Filters = { ...f, conds: f.conds.filter((c) => c.col !== col) };
    const d = driverOf(b.spec, g);
    const w = windowSql(b.spec, d, null, each, b.limits.keywordWindow);
    const res = residual(g);
    const { results } = await b.db
      .prepare(`SELECT x.${col} AS value, COUNT(*) AS seen, SUM(CASE WHEN ${res.sql} THEN 1 ELSE 0 END) AS count FROM (${w.sql}) w JOIN ${b.spec.table} x ON x.doc = w.doc GROUP BY x.${col}`)
      .bind(...res.args, ...w.args) // the residual sits in the SELECT list, before the window
      .all<{ value: string | null; seen: number; count: number }>();
    const scanned = results.reduce((n, r) => n + r.seen, 0);
    const values = results.filter((r) => r.count > 0).sort((p, q) => q.count - p.count).slice(0, FACET_VALUES).map((r) => ({ value: r.value, count: r.count }));
    return [name, { kind: scanned < each ? "exact" : "at_least", values }];
  };
  const [t, ...fs] = await Promise.all([total(), ...facets.map(facet)]);
  return { total: t, facets: Object.fromEntries(fs) as Partial<Record<F, FacetCounts>> };
}

// ---------- People ----------

type PersonRow = { doc: number; sort_key: string; contact_id: string; name: string; title: string | null; company_id: string | null; company_name: string | null; seniority: string | null; function: string | null; emirate: string | null; country: string | null; flags: number; sr: string };
const PEOPLE_FACETS: Record<PeopleFacet, string> = { seniority: "seniority", function: "function", emirate: "emirate", industry: "industry", size_band: "size_band" };

function peopleFilters(q: PeopleQuery): Filters {
  if (q.companyId !== undefined && (typeof q.companyId !== "string" || !SAFE.test(q.companyId))) throw new InvalidQuery("Invalid company");
  return {
    conds: [...cond("seniority", q.seniority, "seniority"), ...cond("function", q.function, "job function"), ...cond("emirate", q.emirates, "emirates"), ...cond("industry", q.industries, "industries"), ...cond("size_band", q.sizeBands, "company sizes")],
    ranges: [],
    equals: q.companyId ? [{ col: "company_id", v: q.companyId }] : [],
    all: flagBits(PEOPLE_FLAG_BITS, q.flags?.all),
    none: flagBits(PEOPLE_FLAG_BITS, q.flags?.none),
    words: wordsOf(q.text),
  };
}

export class D1PeopleSearch implements PeopleSearchService {
  private base: Base<PersonRow>;
  constructor(db: Db, private guard: PrivacyGuard, opts: { limits?: Partial<B2BLimits> } = {}) {
    this.base = {
      db,
      spec: PEOPLE,
      limits: { ...B2B_DEFAULT_LIMITS, ...opts.limits },
      select: "x.doc, x.sort_key, x.contact_id, x.name, x.title, x.company_id, x.company_name, x.seniority, x.function, x.emirate, x.country, x.flags, c.origin_source_id || ':' || c.origin_record_key AS sr",
      join: "JOIN contacts c ON c.id = x.contact_id",
      hit: (r) => r,
    };
  }
  async search(q: PeopleQuery): Promise<Page<PersonHit>> {
    const r = await runSearch<PersonRow>(this.base, peopleFilters(q), q.cursor, q.limit);
    const blocked = r.rows.length ? await this.guard(r.rows.map((x) => ({ id: x.contact_id, sourceRecord: x.sr, contactId: `b2b:contact:${x.contact_id}` }))) : new Set<string>();
    const items = r.rows.filter((x) => !blocked.has(x.contact_id)).map((x) => ({ id: x.contact_id, name: x.name, title: x.title, companyId: x.company_id, companyName: x.company_name, seniority: x.seniority, function: x.function, emirate: x.emirate, country: x.country, flags: listOf(PEOPLE_FLAG_BITS, x.flags) }));
    return { items, nextCursor: r.nextCursor, partial: r.partial, exhaustive: r.exhaustive, withheld: r.rows.length - items.length };
  }
  counts(q: PeopleQuery, facets: PeopleFacet[]): Promise<B2BCounts<PeopleFacet>> {
    return runCounts(this.base as Base<unknown>, peopleFilters({ ...q, cursor: undefined }), facets, PEOPLE_FACETS);
  }
}

// ---------- Companies ----------

type CompanyRow = { doc: number; sort_key: string; company_id: string; name: string; domain: string | null; industry: string | null; size_band: string | null; employees: number | null; hq_country: string | null; hq_emirate: string | null; people: number; flags: number };
const COMPANY_FACETS: Record<CompanyFacet, string> = { industry: "industry", size_band: "size_band", emirate: "hq_emirate", country: "hq_country" };

function companyFilters(q: CompanyQuery): Filters {
  if (q.domain !== undefined && (typeof q.domain !== "string" || !SAFE.test(q.domain))) throw new InvalidQuery("Invalid domain");
  return {
    conds: [...cond("industry", q.industries, "industries"), ...cond("size_band", q.sizeBands, "company sizes"), ...cond("hq_emirate", q.emirates, "emirates"), ...cond("hq_country", q.countries, "countries")],
    ranges: [...range("employees", q.employees), ...range("annual_revenue", q.revenue), ...range("founded_year", q.founded)],
    equals: q.domain ? [{ col: "domain", v: q.domain.trim().toLowerCase().replace(/^www\./, "") }] : [],
    all: flagBits(COMPANY_FLAG_BITS, q.flags?.all),
    none: flagBits(COMPANY_FLAG_BITS, q.flags?.none),
    words: wordsOf(q.text),
  };
}

export class D1CompanySearch implements CompanySearchService {
  private base: Base<CompanyRow>;
  constructor(db: Db, opts: { limits?: Partial<B2BLimits> } = {}) {
    this.base = { db, spec: COMPANIES, limits: { ...B2B_DEFAULT_LIMITS, ...opts.limits }, select: "x.doc, x.sort_key, x.company_id, x.name, x.domain, x.industry, x.size_band, x.employees, x.hq_country, x.hq_emirate, x.people, x.flags", join: "", hit: (r) => r };
  }
  async search(q: CompanyQuery): Promise<Page<CompanyHit>> {
    const r = await runSearch<CompanyRow>(this.base, companyFilters(q), q.cursor, q.limit);
    const items = r.rows.map((x) => ({ id: x.company_id, name: x.name, domain: x.domain, industry: x.industry, sizeBand: x.size_band, employees: x.employees, hqCountry: x.hq_country, hqEmirate: x.hq_emirate, people: x.people, flags: listOf(COMPANY_FLAG_BITS, x.flags) }));
    return { items, nextCursor: r.nextCursor, partial: r.partial, exhaustive: r.exhaustive, withheld: 0 };
  }
  counts(q: CompanyQuery, facets: CompanyFacet[]): Promise<B2BCounts<CompanyFacet>> {
    return runCounts(this.base as Base<unknown>, companyFilters({ ...q, cursor: undefined }), facets, COMPANY_FACETS);
  }
}
