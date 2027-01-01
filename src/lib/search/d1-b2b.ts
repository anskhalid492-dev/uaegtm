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
import { normalizeName, normalizeTerm } from "@/lib/reference/normalize";
import { isTerm } from "./local-index";
import { COMPANY_FLAG_BITS, listOf, PEOPLE_FLAG_BITS } from "./b2b-index";
import type { B2BCounts, CompanyFacet, CompanyHit, CompanyQuery, CompanySearchService, FacetCounts, Page, PeopleFacet, PeopleQuery, PeopleSearchService, PersonHit, Range } from "./b2b-types";
import type { PrivacyGuard } from "./d1-local";
import { BOUNDED_SORT_MAX, sortDef, type SortDef } from "./sorts";
import { decodeBounded, encodeBounded } from "./bounded-cursor";
import { InvalidQuery, SortUnavailable, type IncludeExclude } from "./types";

export type B2BLimits = { resultsWindow: number; keywordWindow: number; countsBudget: number; sortMax: number };
export const B2B_DEFAULT_LIMITS: B2BLimits = { resultsWindow: 15_000, keywordWindow: 2_000, countsBudget: 50_000, sortMax: BOUNDED_SORT_MAX };
const MAX_LIMIT = 100;
const MAX_WORDS = 5;
const MAX_VALUES = 200;
/** Filter values are matched with instr() against "|a|b|": no value may contain the separator. */
const SAFE = /^[^|"\\\u0000-\u001f]{1,200}$/;
const FACET_VALUES = 50;
/** Rows read per counted row (measured on the D1 engine: index entry + row + join ≈ 2.6). */
const READS_PER_ROW = 3;

type Cond = { col: string; in?: string[]; out?: string[] };
/**
 * `either`: ANY of these column conditions (typed locations: an emirate OR an area). `tech`: ANY of
 * these technology ids in the row's "|id|id|" list. `never`: a typed keyword matched nothing, so
 * the search is exact and returns nothing (rather than ignoring the keyword).
 */
type Filters = { conds: Cond[]; ranges: { col: string; r: Range }[]; equals: { col: string; v: string }[]; all: number; none: number; words: string[]; anyOf: string[][]; either?: Cond[]; tech?: string[]; never?: boolean };
/** Area ids in the reference geography whose name or alias equals one of these normalised names (exact). */
export type PlaceResolver = (normalizedNames: string[]) => Promise<string[]>;
/** Typed keywords resolved to stored values before the query is built. */
type Resolved = { location?: { emirates: string[]; places: string[] }; tech?: string[] };
type Driver = { kind: "words"; word: string } | { kind: "anyWords"; words: string[] } | { kind: "equals"; col: string; v: string } | { kind: "sort" };
type Dir = "asc" | "desc";
const MAX_TITLES = 5;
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
  const ws = [...new Set(normalizeName(text ?? "").split(" ").filter(isTerm))];
  if (ws.length > MAX_WORDS) throw new InvalidQuery(`Use at most ${MAX_WORDS} keywords`);
  return ws;
}

/** Job title phrases ("any of"): each phrase's words, normalised like keywords. */
function phrasesOf(titles: string[] | undefined): string[][] {
  if (!titles?.length) return [];
  if (titles.length > MAX_TITLES || titles.some((t) => typeof t !== "string" || t.length > 60)) throw new InvalidQuery(`Use at most ${MAX_TITLES} job titles`);
  const out = titles.map((t) => [...new Set(normalizeName(t).split(" ").filter(isTerm))]).filter((ws) => ws.length);
  if (out.some((ws) => ws.length > MAX_WORDS)) throw new InvalidQuery(`Use at most ${MAX_WORDS} words per job title`);
  return out;
}

/** SQL for every filter except the driver's own, checked on the row x (plain comparisons only). */
function residual(f: Filters, skipCol?: string): { sql: string; args: unknown[] } {
  const parts = ["x.visible = 1"];
  const args: unknown[] = [];
  if (f.never) parts.push("0");
  if (f.either?.length) {
    parts.push(`(${f.either.map((c) => `instr(?, '|' || x.${c.col} || '|') > 0`).join(" OR ")})`);
    for (const c of f.either) args.push(`|${c.in!.join("|")}|`);
  }
  if (f.tech?.length) {
    parts.push(`(${f.tech.map(() => "instr(x.tech, ?) > 0").join(" OR ")})`);
    for (const id of f.tech) args.push(`|${id}|`);
  }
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
  // Job titles: ANY phrase, each with all of its words.
  if (f.anyOf.length) {
    parts.push(`(${f.anyOf.map((ws) => `(${ws.map(() => "instr(x.terms, ?) > 0").join(" AND ")})`).join(" OR ")})`);
    for (const ws of f.anyOf) for (const w of ws) args.push(`"${w}`);
  }
  return { sql: parts.join(" AND "), args };
}

function driverOf(s: Spec, f: Filters): Driver {
  if (f.words.length) return { kind: "words", word: [...f.words].sort((a, b) => b.length - a.length)[0] };
  // Titles: the union of each phrase's longest word (every match contains at least one of them).
  if (f.anyOf.length) return { kind: "anyWords", words: [...new Set(f.anyOf.map((ws) => [...ws].sort((a, b) => b.length - a.length)[0]))] };
  const eq = f.equals.find((e) => s.indexed.has(e.col));
  if (eq) return { kind: "equals", col: eq.col, v: eq.v };
  // A filter with exactly one included value can drive through its (value, name) index.
  const one = f.conds.find((c) => s.indexed.has(c.col) && c.in?.length === 1);
  if (one) return { kind: "equals", col: one.col, v: one.in![0] };
  return { kind: "sort" };
}

/** (sort_key, doc) of the driver's next `limit` entries after the cursor, in name order (either direction). */
function windowSql(s: Spec, d: Driver, cursor: [string, number] | null, limit: number, keywordWindow: number, dir: Dir = "asc"): { sql: string; args: unknown[] } {
  const after = cursor ? ` AND (sort_key, doc) ${dir === "asc" ? ">" : "<"} (?, ?)` : "";
  const cargs = cursor ? [cursor[0], cursor[1]] : [];
  const order = dir === "asc" ? "sort_key, doc" : "sort_key DESC, doc DESC";
  // Exact word in name order, plus longer words starting with it (bounded window), merged in name
  // order with the LIMIT on the compound itself (wrapping it would make SQLite sort everything).
  const wordParts = (word: string) => ({
    sql: `SELECT sort_key, doc FROM ${s.words} WHERE term = ?${after}
          UNION SELECT sort_key, doc FROM (SELECT sort_key, doc FROM ${s.words} WHERE term > ? AND term < ? LIMIT ?) WHERE 1${after}`,
    args: [word, ...cargs, word, `${word}\uffff`, keywordWindow, ...cargs],
  });
  if (d.kind === "words" || d.kind === "anyWords") {
    const parts = (d.kind === "words" ? [d.word] : d.words).map(wordParts);
    return { sql: `${parts.map((p) => p.sql).join("\n UNION ")} ORDER BY ${order} LIMIT ?`, args: [...parts.flatMap((p) => p.args), limit] };
  }
  if (d.kind === "equals") return { sql: `SELECT sort_key, doc FROM ${s.table} WHERE visible = 1 AND ${d.col} = ?${after} ORDER BY ${order} LIMIT ?`, args: [d.v, ...cargs, limit] };
  return { sql: `SELECT sort_key, doc FROM ${s.table} WHERE visible = 1${after} ORDER BY ${order} LIMIT ?`, args: [...cargs, limit] };
}

/** True when every keyword's "longer words" window held all of them (else results are a sample). */
async function keywordsExhaustive(db: Db, s: Spec, d: Driver, keywordWindow: number): Promise<boolean> {
  const words = d.kind === "words" ? [d.word] : d.kind === "anyWords" ? d.words : [];
  const counts = await Promise.all(words.map((w) => db.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM ${s.words} WHERE term > ? AND term < ? LIMIT ?)`).bind(w, `${w}\uffff`, keywordWindow + 1).first<{ n: number }>()));
  return counts.every((c) => (c?.n ?? 0) <= keywordWindow);
}

type Base<Row> = { db: Db; spec: Spec; limits: B2BLimits; select: string; join: string; hit: (r: Row) => unknown };

async function runSearch<Row extends { sort_key: string; doc: number }>(b: Base<Row>, f: Filters, cursorStr: string | undefined, limitIn: number | undefined, dir: Dir = "asc"): Promise<{ rows: Row[]; nextCursor: string | null; partial: boolean; exhaustive: boolean }> {
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limitIn ?? 25)));
  const cursor = decodeCursor(cursorStr);
  const d = driverOf(b.spec, f);
  const skip = d.kind === "equals" ? d.col : undefined;
  const w = windowSql(b.spec, d, cursor, b.limits.resultsWindow, b.limits.keywordWindow, dir);
  const res = residual({ ...f, equals: f.equals.filter((e) => e.col !== skip), conds: f.conds.filter((c) => !(c.col === skip && c.in?.length === 1 && !c.out)) }, undefined);
  const order = dir === "asc" ? "w.sort_key, w.doc" : "w.sort_key DESC, w.doc DESC";
  const page = b.db.prepare(`SELECT ${b.select} FROM (${w.sql}) w JOIN ${b.spec.table} x ON x.doc = w.doc ${b.join} WHERE ${res.sql} ORDER BY ${order} LIMIT ?`).bind(...w.args, ...res.args, limit + 1);
  const [{ results }, exhaustive] = await Promise.all([page.all<Row>(), keywordsExhaustive(b.db, b.spec, d, b.limits.keywordWindow)]);
  if (results.length > limit) {
    const last = results[limit - 1];
    return { rows: results.slice(0, limit), nextCursor: encodeB2BCursor(last.sort_key, last.doc), partial: false, exhaustive };
  }
  // Not a full page: either everything was shown, or the window ran out first (then continue there).
  const end = windowSql(b.spec, d, cursor, b.limits.resultsWindow, b.limits.keywordWindow, dir);
  const stop = await b.db.prepare(`SELECT sort_key, doc FROM (${end.sql}) LIMIT 1 OFFSET ?`).bind(...end.args, b.limits.resultsWindow - 1).first<{ sort_key: string; doc: number }>();
  return { rows: results, nextCursor: stop ? encodeB2BCursor(stop.sort_key, stop.doc) : null, partial: !!stop, exhaustive };
}

// ---------- Bounded sorts (C-71) ----------
// Sorting by anything but name has no index of its own (one per filter and sort would multiply the
// writes of every published record). So it runs only when the EXACT number of matches is at most
// BOUNDED_SORT_MAX: the driver's window is read once to prove that (count) and once to sort the
// matches; anything bigger, or a keyword sample, is refused with SortUnavailable rather than shown
// as a sorted sample. Unknown values sort last in either direction; ties break on name, then doc.
// Cursor: ["b", sort id, unknown flag, value, sort_key, doc].
async function runBoundedSort<Row extends { sort_key: string; doc: number }>(b: Base<Row>, f: Filters, def: SortDef, cursorStr: string | undefined, limitIn: number | undefined): Promise<{ rows: Row[]; nextCursor: string | null; partial: boolean; exhaustive: boolean }> {
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limitIn ?? 25)));
  const cursor = decodeBounded(def.id, cursorStr);
  const col = def.column!;
  const d = driverOf(b.spec, f);
  const W = b.limits.resultsWindow;
  const w = windowSql(b.spec, d, null, W, b.limits.keywordWindow);
  const res = residual(f);
  const [count, exhaustive] = await Promise.all([
    b.db.prepare(`SELECT COUNT(*) AS scanned, COALESCE(SUM(CASE WHEN ${res.sql} THEN 1 ELSE 0 END), 0) AS hits FROM (${w.sql}) w JOIN ${b.spec.table} x ON x.doc = w.doc`).bind(...res.args, ...w.args).first<{ scanned: number; hits: number }>(),
    keywordsExhaustive(b.db, b.spec, d, b.limits.keywordWindow),
  ]);
  if (!count || count.scanned >= W || count.hits > b.limits.sortMax || !exhaustive) throw new SortUnavailable(def.label, b.limits.sortMax);
  const unknown = def.numeric ? `(x.${col} IS NULL)` : `(x.${col} IS NULL OR x.${col} = '')`;
  const value = def.numeric ? `COALESCE(${def.desc ? "-" : ""}x.${col}, 0)` : `COALESCE(lower(x.${col}), '')`;
  const after = cursor ? ` AND (${unknown}, ${value}, x.sort_key, x.doc) > (?, ?, ?, ?)` : "";
  const { results } = await b.db
    .prepare(`SELECT ${b.select}, ${unknown} AS _u, ${value} AS _v FROM (${w.sql}) w JOIN ${b.spec.table} x ON x.doc = w.doc ${b.join} WHERE ${res.sql}${after} ORDER BY _u, _v, x.sort_key, x.doc LIMIT ?`)
    .bind(...w.args, ...res.args, ...(cursor ?? []), limit + 1)
    .all<Row & { _u: number; _v: string | number }>();
  const rows = results.slice(0, limit);
  const last = rows[rows.length - 1];
  return { rows, nextCursor: results.length > limit && last ? encodeBounded(def.id, [last._u, last._v, last.sort_key, last.doc]) : null, partial: false, exhaustive: true };
}

/** Name order (either direction) or a bounded sort, from an allowlisted id. */
function runSorted<Row extends { sort_key: string; doc: number }>(b: Base<Row>, product: "people" | "companies", f: Filters, q: { sort?: string; cursor?: string; limit?: number }) {
  const def = sortDef(product, q.sort);
  if (!def) throw new InvalidQuery("Unknown sort order");
  if (def.kind === "always") return runSearch<Row>(b, f, q.cursor, q.limit, def.id === "name_desc" ? "desc" : "asc");
  return runBoundedSort<Row>(b, f, def, q.cursor, q.limit);
}

/**
 * The one counted-column filter a search may have for the running totals (migration b2b/0007) to
 * answer it exactly: no keywords, ranges, presence flags or other filters, and at most one column
 * with chosen values (no exclusions). null when the totals can't answer it.
 */
function plainCounted(f: Filters, counted: Set<string>): { cond: Cond | null } | null {
  if (f.never || f.words.length || f.anyOf.length || f.ranges.length || f.equals.length || f.all || f.none || f.either?.length || f.tech?.length) return null;
  if (f.conds.length > 1) return null;
  const c = f.conds[0];
  if (!c) return { cond: null };
  if (!counted.has(c.col) || c.out?.length || !c.in?.length) return null;
  return { cond: c };
}

/** Exact counts from the running totals (search_counts, kept by triggers on every write). */
async function totalsTable(db: Db, tbl: "people" | "companies") {
  const { results } = await db.prepare("SELECT col, val, n FROM search_counts WHERE tbl = ? AND n > 0").bind(tbl).all<{ col: string; val: string; n: number }>();
  return results;
}

async function runCounts<F extends string>(b: Base<unknown>, f: Filters, facets: F[], facetCol: Record<F, string>): Promise<B2BCounts<F>> {
  // Exact and instant when the running totals can answer (no filter, or one counted column, C-156);
  // facets a single filter doesn't cover still use the bounded scan below.
  const tbl = b.spec.table === "search_people" ? "people" : "companies";
  const plain = plainCounted(f, new Set(Object.values(facetCol) as string[]));
  let rows: { col: string; val: string; n: number }[] | null = null;
  if (plain) {
    try {
      rows = await totalsTable(b.db, tbl);
      if (!rows.some((r) => r.col === "")) rows = null; // not backfilled here (older database): scan instead
    } catch {
      rows = null; // the table doesn't exist yet in this database
    }
  }
  if (plain && rows) {
    const t = rows;
    const valuesOf = (col: string) =>
      t
        .filter((r) => r.col === col)
        .sort((p, q) => q.n - p.n)
        .slice(0, FACET_VALUES)
        .map((r) => ({ value: r.val === "" ? null : r.val, count: r.n }));
    const c = plain.cond;
    const total = c ? t.filter((r) => r.col === c.col && c.in!.includes(r.val)).reduce((n, r) => n + r.n, 0) : (t.find((r) => r.col === "")?.n ?? 0);
    const rest = facets.filter((name) => c && facetCol[name] !== c.col);
    const scan = rest.length ? await runScanCounts(b, f, rest, facetCol, false) : { facets: {} as Partial<Record<F, FacetCounts>> };
    const out: Partial<Record<F, FacetCounts>> = { ...scan.facets };
    for (const name of facets) if (!c || facetCol[name] === c.col) out[name] = { kind: "exact", values: valuesOf(facetCol[name]) };
    return { total: { value: total, kind: "exact" }, facets: out };
  }
  return runScanCounts(b, f, facets, facetCol);
}

async function runScanCounts<F extends string>(b: Base<unknown>, f: Filters, facets: F[], facetCol: Record<F, string>, withTotal = true): Promise<B2BCounts<F>> {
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
  const [t, ...fs] = await Promise.all([withTotal ? total() : Promise.resolve({ value: 0, kind: "exact" as const }), ...facets.map(facet)]);
  return { total: t, facets: Object.fromEntries(fs) as Partial<Record<F, FacetCounts>> };
}

// ---------- People ----------

type PersonRow = { doc: number; sort_key: string; contact_id: string; name: string; title: string | null; company_id: string | null; company_name: string | null; seniority: string | null; function: string | null; department: string | null; emirate: string | null; country: string | null; company_employees: number | null; flags: number; sr: string };
const PEOPLE_FACETS: Record<PeopleFacet, string> = { seniority: "seniority", function: "function", emirate: "emirate", industry: "industry", size_band: "size_band" };

/** Emirate names (English and Arabic, normalised) to their codes, for typed locations. */
const EMIRATE_NAMES = new Map(
  ([
    ["AE-AZ", "Abu Dhabi", "أبوظبي"],
    ["AE-DU", "Dubai", "دبي"],
    ["AE-SH", "Sharjah", "الشارقة"],
    ["AE-AJ", "Ajman", "عجمان"],
    ["AE-UQ", "Umm Al Quwain", "أم القيوين"],
    ["AE-RK", "Ras Al Khaimah", "رأس الخيمة"],
    ["AE-FU", "Fujairah", "الفجيرة"],
  ] as const).flatMap(([code, en, ar]) => [[normalizeName(en), code], [normalizeName(ar), code]] as [string, string][]),
);

/** Typed keywords of one filter: at most MAX_TITLES, each at most 60 characters. */
function typed(v: string[] | undefined, what: string): string[] | undefined {
  if (!v?.length) return undefined;
  if (v.length > MAX_TITLES || v.some((t) => typeof t !== "string" || t.length > 60)) throw new InvalidQuery(`Use at most ${MAX_TITLES} ${what}`);
  return v;
}

/** Industry values are stored normalised (normalizeTerm), so a typed value matches exactly once normalised. */
function industryValues(v: IncludeExclude | undefined): IncludeExclude | undefined {
  if (!v) return undefined;
  const n = (xs: string[] | undefined) => (xs ? [...new Set(xs.map((x) => (typeof x === "string" ? normalizeTerm(x) : x)).filter(Boolean))] : undefined);
  return { in: n(v.in), out: n(v.out) };
}

function peopleFilters(q: PeopleQuery, r: Resolved = {}): Filters {
  if (q.companyId !== undefined && (typeof q.companyId !== "string" || !SAFE.test(q.companyId))) throw new InvalidQuery("Invalid company");
  const conds = [...cond("seniority", q.seniority, "seniority"), ...cond("function", q.function, "job function"), ...cond("emirate", q.emirates, "emirates"), ...cond("industry", industryValues(q.industries), "industries"), ...cond("size_band", q.sizeBands, "company sizes")];
  let never = false;
  let either: Cond[] | undefined;
  if (r.location) {
    const { emirates, places } = r.location;
    if (!emirates.length && !places.length) never = true;
    // Emirates alone stay an ordinary condition, so one emirate can still drive through its index.
    else if (!places.length) conds.push({ col: "emirate", in: values(emirates, "locations") });
    else either = [...(emirates.length ? [{ col: "emirate", in: values(emirates, "locations") }] : []), { col: "place_id", in: values(places, "locations") }];
  }
  if (r.tech && !r.tech.length) never = true;
  return {
    never,
    either,
    tech: r.tech?.length ? r.tech : undefined,
    conds,
    ranges: range("company_employees", q.employees),
    equals: q.companyId ? [{ col: "company_id", v: q.companyId }] : [],
    all: flagBits(PEOPLE_FLAG_BITS, q.flags?.all),
    none: flagBits(PEOPLE_FLAG_BITS, q.flags?.none),
    words: wordsOf(q.text),
    anyOf: phrasesOf(q.titles),
  };
}

// ── Page details (C-164): city, employer revenue and technologies, read for the shown page only ──────
const MAX_TECH = 12;
async function techNames(db: Db, tagLists: (string | null)[]): Promise<Map<number, string>> {
  const ids = [...new Set(tagLists.flatMap((t) => tagIds(t)))];
  if (!ids.length) return new Map();
  const { results } = await db.prepare("SELECT id, label FROM tags WHERE kind = 'technology' AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all<{ id: number; label: string }>();
  return new Map(results.map((t) => [t.id, t.label]));
}
function tagIds(t: string | null): number[] {
  if (!t) return [];
  try {
    const v = JSON.parse(t) as unknown;
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}
async function enrichPeople(db: Db, items: PersonHit[]): Promise<void> {
  if (!items.length) return;
  const { results } = await db
    .prepare("SELECT c.id, c.city, co.annual_revenue, co.tag_ids FROM contacts c LEFT JOIN companies co ON co.id = c.company_id AND co.publish_status = 'published' WHERE c.id IN (SELECT value FROM json_each(?))")
    .bind(JSON.stringify(items.map((i) => i.id)))
    .all<{ id: string; city: string | null; annual_revenue: number | null; tag_ids: string | null }>();
  const names = await techNames(db, results.map((r) => r.tag_ids));
  const by = new Map(results.map((r) => [r.id, r]));
  for (const i of items) {
    const r = by.get(i.id);
    i.city = r?.city ?? null;
    i.companyRevenue = r?.annual_revenue ?? null;
    i.technologies = tagIds(r?.tag_ids ?? null).map((t) => names.get(t)).filter((x): x is string => !!x).slice(0, MAX_TECH);
  }
}
async function enrichCompanies(db: Db, items: CompanyHit[]): Promise<void> {
  if (!items.length) return;
  const ids = JSON.stringify(items.map((i) => i.id));
  const [{ results }, { results: withEmail }] = await Promise.all([
    db.prepare("SELECT id, hq_city, tag_ids FROM companies WHERE id IN (SELECT value FROM json_each(?))").bind(ids).all<{ id: string; hq_city: string | null; tag_ids: string | null }>(),
    // Index search_people_company: one range per company on the page.
    db.prepare(`SELECT company_id, COUNT(*) AS n FROM search_people WHERE company_id IN (SELECT value FROM json_each(?)) AND visible = 1 AND (flags & ${PEOPLE_FLAG_BITS.email}) <> 0 GROUP BY company_id`).bind(ids).all<{ company_id: string; n: number }>(),
  ]);
  const emails = new Map(withEmail.map((r) => [r.company_id, r.n]));
  const names = await techNames(db, results.map((r) => r.tag_ids));
  const by = new Map(results.map((r) => [r.id, r]));
  for (const i of items) {
    const r = by.get(i.id);
    i.hqCity = r?.hq_city ?? null;
    i.peopleWithEmail = emails.get(i.id) ?? 0;
    i.technologies = tagIds(r?.tag_ids ?? null).map((t) => names.get(t)).filter((x): x is string => !!x).slice(0, MAX_TECH);
  }
}

export class D1PeopleSearch implements PeopleSearchService {
  private base: Base<PersonRow>;
  private places?: PlaceResolver;
  constructor(db: Db, private guard: PrivacyGuard, opts: { limits?: Partial<B2BLimits>; places?: PlaceResolver } = {}) {
    this.places = opts.places;
    this.base = {
      db,
      spec: PEOPLE,
      limits: { ...B2B_DEFAULT_LIMITS, ...opts.limits },
      select: "x.doc, x.sort_key, x.contact_id, x.name, x.title, x.company_id, x.company_name, x.seniority, x.function, x.department, x.emirate, x.country, x.company_employees, x.flags, c.origin_source_id || ':' || c.origin_record_key AS sr",
      join: "JOIN contacts c ON c.id = x.contact_id",
      hit: (r) => r,
    };
  }
  /** Resolves typed locations and technologies to stored values (exact). One small indexed read each. */
  private async resolve(q: PeopleQuery): Promise<Resolved> {
    const out: Resolved = {};
    const locations = typed(q.locations, "locations");
    const tech = typed(q.technologies, "technologies");
    const work: Promise<void>[] = [];
    if (locations) {
      const names = [...new Set(locations.map(normalizeName).filter(Boolean))];
      const emirates = [...new Set(names.map((n) => EMIRATE_NAMES.get(n)).filter((c): c is string => !!c))];
      const rest = names.filter((n) => !EMIRATE_NAMES.has(n));
      out.location = { emirates, places: [] };
      if (rest.length && this.places) work.push(this.places(rest).then((ids) => void (out.location!.places = [...new Set(ids)].slice(0, MAX_VALUES))));
    }
    if (tech) {
      const names = [...new Set(tech.map(normalizeTerm).filter(Boolean))];
      work.push(
        this.base.db
          .prepare("SELECT id FROM tags WHERE kind = 'technology' AND name IN (SELECT value FROM json_each(?))")
          .bind(JSON.stringify(names))
          .all<{ id: number }>()
          .then(({ results }) => void (out.tech = results.map((x) => String(x.id)))),
      );
    }
    await Promise.all(work);
    return out;
  }
  async search(q: PeopleQuery): Promise<Page<PersonHit>> {
    const r = await runSorted<PersonRow>(this.base, "people", peopleFilters(q, await this.resolve(q)), q);
    const blocked = r.rows.length ? await this.guard(r.rows.map((x) => ({ id: x.contact_id, sourceRecord: x.sr, contactId: `b2b:contact:${x.contact_id}` }))) : new Set<string>();
    const items = r.rows.filter((x) => !blocked.has(x.contact_id)).map((x) => ({ id: x.contact_id, name: x.name, title: x.title, companyId: x.company_id, companyName: x.company_name, seniority: x.seniority, function: x.function, department: x.department, emirate: x.emirate, country: x.country, companyEmployees: x.company_employees, flags: listOf(PEOPLE_FLAG_BITS, x.flags) }));
    await enrichPeople(this.base.db, items);
    return { items, nextCursor: r.nextCursor, partial: r.partial, exhaustive: r.exhaustive, withheld: r.rows.length - items.length };
  }
  async counts(q: PeopleQuery, facets: PeopleFacet[]): Promise<B2BCounts<PeopleFacet>> {
    return runCounts(this.base as Base<unknown>, peopleFilters({ ...q, cursor: undefined }, await this.resolve(q)), facets, PEOPLE_FACETS);
  }
}

// ---------- Companies ----------

type CompanyRow = { doc: number; sort_key: string; company_id: string; name: string; domain: string | null; industry: string | null; size_band: string | null; employees: number | null; annual_revenue: number | null; founded_year: number | null; company_type: string | null; hq_country: string | null; hq_emirate: string | null; people: number; flags: number };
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
    anyOf: [],
  };
}

export class D1CompanySearch implements CompanySearchService {
  private base: Base<CompanyRow>;
  constructor(db: Db, opts: { limits?: Partial<B2BLimits> } = {}) {
    this.base = { db, spec: COMPANIES, limits: { ...B2B_DEFAULT_LIMITS, ...opts.limits }, select: "x.doc, x.sort_key, x.company_id, x.name, x.domain, x.industry, x.size_band, x.employees, x.annual_revenue, x.founded_year, x.company_type, x.hq_country, x.hq_emirate, x.people, x.flags", join: "", hit: (r) => r };
  }
  async search(q: CompanyQuery): Promise<Page<CompanyHit>> {
    const r = await runSorted<CompanyRow>(this.base, "companies", companyFilters(q), q);
    const items: CompanyHit[] = r.rows.map((x) => ({ id: x.company_id, name: x.name, domain: x.domain, industry: x.industry, sizeBand: x.size_band, employees: x.employees, annualRevenue: x.annual_revenue, foundedYear: x.founded_year, companyType: x.company_type, hqCountry: x.hq_country, hqEmirate: x.hq_emirate, people: x.people, flags: listOf(COMPANY_FLAG_BITS, x.flags) }));
    await enrichCompanies(this.base.db, items);
    return { items, nextCursor: r.nextCursor, partial: r.partial, exhaustive: r.exhaustive, withheld: 0 };
  }
  counts(q: CompanyQuery, facets: CompanyFacet[]): Promise<B2BCounts<CompanyFacet>> {
    return runCounts(this.base as Base<unknown>, companyFilters({ ...q, cursor: undefined }), facets, COMPANY_FACETS);
  }
}
