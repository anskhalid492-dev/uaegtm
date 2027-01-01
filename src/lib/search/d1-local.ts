// D1 implementation of LocalSearchService over the index of migrations local/0006–0008.
//
// Bounded by design (founder, 2026-12-15): no search may read an unbounded number of rows. A LIMIT on
// the final result does not bound what SQLite scans, so every query reads ONE index through an
// explicit LIMIT window ("driver") and checks every other filter on the row it already read.
//
// What D1 counts as rows read was measured on the D1 engine (2026-12-15, bench notes): every index
// entry and table row visited; every scan of a temporary (materialised) table again; every element of
// a JSON list expanded with json_each. instr() on a row's own text costs nothing extra. D1 also allows
// at most five SELECTs in one compound query. So the queries here use no temporary tables, no
// per-row json_each and no compound unions: filters are checked with plain comparisons and instr()
// on the row's stored keyword and category lists.
//
// - Results: the driver follows the requested order (name), so SQLite stops as soon as the page is
//   full. If the window runs out first, the page holds every match up to that point, is marked
//   partial, and the cursor continues from where the scan stopped.
// - Counts (separate call, never blocking results): exact precomputed counts where the filters match
//   a precomputed scope; otherwise counted in one pass over a bounded window and returned as exact
//   (the window held everything), an estimate (sample rate × exact size of the driver's index), or a
//   lower bound.
//
// Rows read per call are measured with D1's own metadata in bench/bench.d1.test.ts.

import type { Db } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";
import { noCategoryWords, type CategoryMatcher } from "./category-words";
import { readCounts, type CountFacet } from "./local-counts";
import { FLAG_BITS, FLAGS, type Flag } from "./local-index";
import { decodeHours } from "@/lib/normalize/compact";
import { BOUNDED_SORT_MAX, sortDef, type SortDef } from "./sorts";
import { decodeBounded, encodeBounded } from "./bounded-cursor";
import { InvalidQuery, SortUnavailable, type CountKind, type FacetCounts, type LocalCounts, type LocalFacet, type LocalHit, type LocalProfile, type LocalQuery, type LocalResult, type LocalSearchService } from "./types";

/** Returns the ids that must not be shown. Production passes the privacy service (checkSubjects). */
/** `begin`, when present, gives a guard for one request whose storage read has already started. */
/** `contactId`, when given, is also checked (e.g. "b2b:contact:ct_…": a removal registered for that record). */
export type PrivacyGuard = ((rows: { id: string; sourceRecord: string; contactId?: string }[]) => Promise<Set<string>>) & { begin?: () => PrivacyGuard };

export type SearchLimits = {
  /** Driver rows one results page may scan. A full scan costs ~2 reads per row (+1 per row to find where it stopped). */
  resultsWindow: number;
  /** Entries of longer words starting with a keyword ("gym" → "gyms"), and of a keyword's categories beyond three, that one search sorts. */
  keywordWindow: number;
  /** Rows one counts call may read, across all its targets. */
  countsBudget: number;
};
/** ≤ ~45k rows read for any results page, ≤ ~50k for any counts call (initial engineering target: 50k). */
export const DEFAULT_LIMITS: SearchLimits = { resultsWindow: 15_000, keywordWindow: 2_000, countsBudget: 50_000 };
/** Keyword frequency is counted up to this many index entries per word when choosing which word drives. */
const SELECTIVITY_CAP = 1_000;
/**
 * Scan window when several keywords are all common: the driver's matches are checked one by one for
 * the other words, so a full window costs ~3 reads per row. A smaller window keeps such a page near
 * 15k rows read at 1M (measured 45k with the full window); if it ends before the page is full the
 * page is labelled partial and the cursor continues there.
 */
const MULTI_WORD_WINDOW = 5_000;
/** D1 allows five SELECTs per compound query: one exact-word stream, one longer-words window, three category streams. */
const MAX_CATEGORY_STREAMS = 3;

const MAX_LIMIT = 100;
// Search box + sidebar keywords + custom categories that name no category (C-163); extra words are only per-row checks.
const MAX_WORDS = 8;
const MAX_VALUES = 200;
const SAFE = /^[^"\\\u0000-\u001f]+$/;
const j = (v: unknown) => JSON.stringify(v);

type Word = { word: string; nodes: string[] };
type Row = { doc: number; nodes: string; terms: string; location_id: string; name: string; sort_key: string; emirate_code: string | null; place_id: string | null; primary_node_id: string | null; flags: number; business_status: string; rating: number | null; reviews: number | null; website?: string | null };
type CountRows = Map<string, { value: string; n: number }[]>;
type BoundedRow = { v: string | null; n: number };

export const flagList = (f: number): Flag[] => FLAGS.filter((k) => (f & FLAG_BITS[k]) !== 0);

function list(v: string[] | undefined, what: string): string[] | undefined {
  if (!v?.length) return undefined;
  if (v.length > MAX_VALUES || v.some((x) => typeof x !== "string" || x.length > 100 || !SAFE.test(x))) throw new InvalidQuery(`Too many or invalid ${what} values`);
  return [...new Set(v)];
}
function bits(v: Flag[] | undefined): number {
  let b = 0;
  for (const f of v ?? []) {
    if (!(f in FLAG_BITS)) throw new InvalidQuery(`Unknown flag ${f}`);
    b |= FLAG_BITS[f];
  }
  return b;
}

export function encodeCursor(sortKey: string, doc: number) {
  return btoa(unescape(encodeURIComponent(j([sortKey, doc]))));
}
function decodeCursor(c: string): [string, number] {
  try {
    const v = JSON.parse(decodeURIComponent(escape(atob(c))));
    if (Array.isArray(v) && typeof v[0] === "string" && Number.isInteger(v[1])) return [v[0], v[1]];
  } catch {}
  throw new InvalidQuery("Invalid cursor");
}

/** Validated, de-duplicated filters. */
export type Filters = { e?: string[]; eOut?: string[]; p?: string[]; pOut?: string[]; c?: string[]; cOut?: string[]; all: number; none: number; any: number; status?: string[]; ratingMin?: number; reviewsMin?: number; words: Word[] };
function filters(q: LocalQuery, words: Word[]): Filters {
  return {
    e: list(q.emirates?.in, "emirate"),
    eOut: list(q.emirates?.out, "emirate"),
    p: list(q.places?.in, "place"),
    pOut: list(q.places?.out, "place"),
    c: list(q.categories?.in, "category"),
    cOut: list(q.categories?.out, "category"),
    all: bits(q.flags?.all),
    none: bits(q.flags?.none),
    any: bits(q.flags?.any),
    status: list(q.status, "status"),
    ratingMin: q.ratingMin,
    reviewsMin: q.reviewsMin,
    words,
  };
}
/** The filters a facet is counted under: its own filter is left out, so the customer can widen it. */
function withoutFacet(f: Filters, facet: LocalFacet): Filters {
  if (facet === "flags") return { ...f, all: 0, none: 0, any: 0 };
  if (facet === "emirate") return { ...f, e: undefined, eOut: undefined };
  if (facet === "place") return { ...f, p: undefined, pOut: undefined };
  return { ...f, c: undefined, cOut: undefined };
}

/**
 * Every filter as an expression on the row's own columns. No subquery runs per row: value lists are
 * bound once (json_each(?) on a parameter is read once per statement), category and keyword lists
 * are matched with instr() on the row's stored JSON text (["a","b"]): '"a"' for a category id,
 * '"wor' for a keyword prefix.
 */
function residual(f: Filters): { sql: string; args: unknown[] } {
  const sql: string[] = ["s.visible = 1"];
  const args: unknown[] = [];
  const add = (s: string, ...a: unknown[]) => {
    sql.push(s);
    args.push(...a);
  };
  const inOut = (col: string, inc?: string[], exc?: string[]) => {
    if (inc) add(inc.length === 1 ? `${col} = ?` : `${col} IN (SELECT value FROM json_each(?))`, inc.length === 1 ? inc[0] : j(inc));
    if (exc) add(`(${col} IS NULL OR ${col} NOT IN (SELECT value FROM json_each(?)))`, j(exc));
  };
  const anyNode = (ids: string[]) => {
    for (const id of ids) args.push(`"${id}"`);
    return `(${ids.map(() => "instr(s.nodes, ?) > 0").join(" OR ")})`;
  };
  inOut("s.emirate_code", f.e, f.eOut);
  inOut("s.place_id", f.p, f.pOut);
  if (f.c) sql.push(anyNode(f.c));
  if (f.cOut) sql.push(`NOT ${anyNode(f.cOut)}`);
  if (f.all) add("(s.flags & ?) = ?", f.all, f.all);
  if (f.none) add("(s.flags & ?) = 0", f.none);
  if (f.any) add("(s.flags & ?) <> 0", f.any);
  if (f.ratingMin !== undefined) add("s.rating >= ?", f.ratingMin);
  if (f.reviewsMin !== undefined) add("s.reviews >= ?", f.reviewsMin);
  if (f.status) add(f.status.length === 1 ? "s.business_status = ?" : "s.business_status IN (SELECT value FROM json_each(?))", f.status.length === 1 ? f.status[0] : j(f.status));
  for (const w of f.words) {
    args.push(`"${w.word}`);
    sql.push(w.nodes.length ? `(instr(s.terms, ?) > 0 OR ${anyNode(w.nodes)})` : "instr(s.terms, ?) > 0");
  }
  return { sql: sql.join(" AND "), args };
}

/**
 * The index the scan follows, in name order. Only a single value drives (its own index is in name
 * order); a filter with several values is checked per row while a wider index drives, which keeps one
 * ordered scan that stops as soon as the page is full. `size` names the precomputed scope whose total
 * is the exact number of rows a sorted driver can return (for estimates).
 */
type Driver = { kind: "sorted"; from: string; where: string; args: unknown[]; size: string } | { kind: "keyword"; word: Word };
function driver(f: Filters): Driver {
  if (f.words.length) return { kind: "keyword", word: f.words[0] }; // words() puts the most selective first
  if (f.p?.length === 1) return { kind: "sorted", from: "search_local", where: "visible = 1 AND place_id = ?", args: [f.p[0]], size: `p:${f.p[0]}` };
  if (f.c?.length === 1) return { kind: "sorted", from: "search_local_categories", where: "node_id = ?", args: [f.c[0]], size: `c:${f.c[0]}` };
  if (f.e?.length === 1) return { kind: "sorted", from: "search_local", where: "visible = 1 AND emirate_code = ?", args: [f.e[0]], size: `e:${f.e[0]}` };
  return { kind: "sorted", from: "search_local", where: "visible = 1", args: [], size: "" };
}

/**
 * Keyword candidates as one stream in name order, merged from ordered index streams. SQLite merges a
 * UNION ... ORDER BY of inputs that are already ordered lazily (plan: MERGE (UNION), no sort), so a
 * page stops reading as soon as it is full:
 * - businesses with exactly this word (search_local_words is in name order per word, migration 0008);
 * - longer words that start with it ("gym" → "gyms"): at most `bounded` entries, sorted;
 * - businesses in categories the word names: up to three streams in name order; more categories are
 *   one window of at most `bounded` entries, sorted.
 * The two bounded windows are the same set on every page (taken in index order), so paging is stable;
 * overflowSql() tells whether either held more than it took.
 */
function keywordSql(w: Word, cursor: [string, number] | null, bounded: number) {
  const after = cursor ? " AND (sort_key, doc) > (?, ?)" : "";
  const afterOuter = cursor ? " WHERE (sort_key, doc) > (?, ?)" : "";
  const c = cursor ?? [];
  const arms = [`SELECT sort_key, doc FROM search_local_words WHERE term = ?${after}`];
  const args: unknown[] = [w.word, ...c];
  arms.push(`SELECT sort_key, doc FROM (SELECT sort_key, doc FROM search_local_words WHERE term > ? AND term < ? LIMIT ${bounded})${afterOuter}`);
  args.push(w.word, `${w.word}\u{10FFFF}`, ...c);
  if (w.nodes.length <= MAX_CATEGORY_STREAMS)
    for (const n of w.nodes) {
      arms.push(`SELECT sort_key, doc FROM search_local_categories WHERE node_id = ?${after}`);
      args.push(n, ...c);
    }
  else {
    arms.push(`SELECT sort_key, doc FROM (SELECT sort_key, doc FROM search_local_categories WHERE node_id IN (SELECT value FROM json_each(?)) LIMIT ${bounded})${afterOuter}`);
    args.push(j(w.nodes), ...c);
  }
  return { sql: `${arms.join(" UNION ")} ORDER BY sort_key, doc`, args };
}
/** One row if a bounded keyword window held more than it took (then results are a labelled sample). */
function overflowSql(w: Word, bounded: number) {
  const probes = [`SELECT * FROM (SELECT 1 AS more FROM search_local_words WHERE term > ? AND term < ? LIMIT 1 OFFSET ${bounded})`];
  const args: unknown[] = [w.word, `${w.word}\u{10FFFF}`];
  if (w.nodes.length > MAX_CATEGORY_STREAMS) {
    probes.push(`SELECT * FROM (SELECT 1 AS more FROM search_local_categories WHERE node_id IN (SELECT value FROM json_each(?)) LIMIT 1 OFFSET ${bounded})`);
    args.push(j(w.nodes));
  }
  return { sql: probes.join(" UNION ALL "), args };
}

/** The driver's window in name order, starting after the cursor: at most `limit` rows, skipping `offset`. */
function windowSql(d: Driver, cursor: [string, number] | null, limit: number, bounded: number, offset = 0) {
  const tail = `LIMIT ${limit}${offset ? ` OFFSET ${offset}` : ""}`;
  if (d.kind === "keyword") {
    const k = keywordSql(d.word, cursor, bounded);
    // LIMIT on the compound itself: wrapped in another SELECT, SQLite no longer knows the stream is in
    // name order and sorts all of it again (measured on D1: 45k rows read instead of ~100).
    return { sql: `${k.sql} ${tail}`, args: k.args };
  }
  return {
    sql: `SELECT sort_key, doc FROM ${d.from} WHERE ${d.where}${cursor ? " AND (sort_key, doc) > (?, ?)" : ""} ORDER BY sort_key, doc ${tail}`,
    args: [...d.args, ...(cursor ?? [])],
  };
}

/** The precomputed scope that holds exactly these filters, or null. */
export function scopeOf(f: Filters): string | null {
  if (f.words.length || f.eOut || f.pOut || f.cOut || f.all || f.none || f.any || f.status || f.ratingMin !== undefined || f.reviewsMin !== undefined) return null;
  if ((f.e?.length ?? 0) > 1 || (f.p?.length ?? 0) > 1 || (f.c?.length ?? 0) > 1) return null;
  const e = f.e?.[0];
  const p = f.p?.[0];
  const c = f.c?.[0];
  if (p) return c || e ? null : `p:${p}`; // area + emirate is resolved by counts() (an area lies in one emirate)
  if (e && c) return `ec:${e}|${c}`;
  if (e) return `e:${e}`;
  if (c) return `c:${c}`;
  return "";
}
/** Which facets each scope stores (each scope leaves out its own dimensions). */
export function scopeHas(scope: string, facet: CountFacet): boolean {
  if (facet === "total" || facet === "flags" || scope === "") return true;
  const t = scope.slice(0, scope.indexOf(":"));
  if (t === "e") return facet !== "emirate";
  if (t === "c") return facet !== "category";
  if (t === "p") return facet !== "place";
  if (t === "ec") return facet === "place";
  return false;
}

/** Most common first, then by value; at most 200 (the same order whatever the source). */
function topValues(xs: { value: string | null; count: number }[]) {
  return xs.sort((a, b) => b.count - a.count || (a.value === b.value ? 0 : a.value === null ? -1 : b.value === null ? 1 : a.value < b.value ? -1 : 1)).slice(0, 200);
}

const hit = (r: Row): LocalHit => ({ id: r.location_id, name: r.name, emirateCode: r.emirate_code, placeId: r.place_id, primaryNodeId: r.primary_node_id, flags: flagList(r.flags), businessStatus: r.business_status, rating: r.rating ?? null, reviews: r.reviews ?? null, website: r.website ?? null });
const NONE = "\u0001none";

export class D1LocalSearch implements LocalSearchService {
  private limits: SearchLimits;
  constructor(
    private db: Db,
    private guard: PrivacyGuard,
    private categoryWords: CategoryMatcher = noCategoryWords,
    options: { limits?: Partial<SearchLimits> } = {},
  ) {
    this.limits = { ...DEFAULT_LIMITS, ...options.limits };
  }

  private async words(text: string | undefined): Promise<Word[]> {
    if (text !== undefined && (typeof text !== "string" || text.length > 200)) throw new InvalidQuery("Keywords are too long");
    const words = text ? [...new Set(normalizeName(text).split(" ").filter((w) => w && SAFE.test(w)))] : [];
    if (words.length > MAX_WORDS) throw new InvalidQuery(`Use at most ${MAX_WORDS} words across the search box, keywords and custom categories`);
    const ws = await Promise.all(words.map(async (word) => ({ word, nodes: (await this.categoryWords(word)).filter((n) => SAFE.test(n)).slice(0, 50) })));
    return ws.length > 1 ? this.bySelectivity(ws) : ws;
  }

  /**
   * Several keywords: the one that matches the fewest businesses drives the scan, the others are
   * checked per row (measured 2026-12-16: "golden fit…" driven by the common "golden" read 45k rows).
   * Frequency comes from the keyword index itself, counted only up to SELECTIVITY_CAP entries per
   * word (≤ ~1,000 rows read each, one query): no extra index or storage. A word that names a
   * category also streams that category's businesses, so it counts as above the cap. Ties (both
   * common): the longer word, as before.
   */
  private async bySelectivity(ws: Word[]): Promise<Word[]> {
    const cap = SELECTIVITY_CAP;
    const parts = ws.map((_, i) => `(SELECT COUNT(*) FROM (SELECT 1 FROM search_local_words WHERE term >= ? AND term < ? LIMIT ${cap})) AS n${i}`);
    const row = await this.db
      .prepare(`SELECT ${parts.join(", ")}`)
      .bind(...ws.flatMap((w) => [w.word, `${w.word}\u{10FFFF}`]))
      .first<Record<string, number>>();
    const n = ws.map((w, i) => (w.nodes.length ? cap + 1 : Number(row?.[`n${i}`] ?? cap)));
    return ws
      .map((w, i) => ({ w, i, n: n[i] }))
      .sort((a, b) => a.n - b.n || b.w.word.length - a.w.word.length || a.i - b.i)
      .map((x) => x.w);
  }

  // ── Results ────────────────────────────────────────────────────────────────────────────────────

  /**
   * Custom categories (C-163): each phrase becomes the categories whose name or alias has every one
   * of its words (sub-categories included), added to the chosen ones (any of them matches). A phrase
   * that names no category is searched as keywords instead, so it still finds businesses by name.
   */
  async expand(q: LocalQuery): Promise<LocalQuery> {
    if (!q.categoryText?.length) return q;
    const found = new Set(q.categories?.in ?? []);
    const extra: string[] = [];
    for (const phrase of q.categoryText.slice(0, 5)) {
      const words = [...new Set(normalizeName(phrase).split(" ").filter((w) => w.length >= 2 && SAFE.test(w)))];
      let nodes: string[] | null = null;
      for (const w of words) {
        const m = new Set((await this.categoryWords(w)).filter((n) => SAFE.test(n)));
        nodes = nodes === null ? [...m] : (nodes as string[]).filter((n) => m.has(n));
      }
      if (nodes?.length) for (const n of nodes) found.add(n);
      else if (words.length) extra.push(words.join(" "));
    }
    const text = [q.text, ...extra].filter(Boolean).join(" ") || undefined;
    const inc = [...found].slice(0, MAX_VALUES);
    return { ...q, categoryText: undefined, text, categories: inc.length || q.categories?.out ? { ...(inc.length ? { in: inc } : {}), ...(q.categories?.out ? { out: q.categories.out } : {}) } : undefined };
  }

  async search(query: LocalQuery): Promise<LocalResult> {
    const q = await this.expand(query);
    const limit = Math.min(Math.max(Math.trunc(q.limit ?? 25), 1), MAX_LIMIT);
    const def = sortDef("local", q.sort);
    if (!def) throw new InvalidQuery("Unknown sort order");
    const f = filters(q, await this.words(q.text));
    // "Best match" without keywords has nothing to rank by: name order.
    if (def.kind === "bounded" && !(def.id === "relevance" && !f.words.length)) return this.sorted(q, f, def, limit);
    const cursor = q.cursor ? decodeCursor(q.cursor) : null;
    const d = driver(f);
    const res = residual(f);
    const pageSql = (from: string) =>
      `SELECT r.*, l.website, l.origin_source_id || ':' || l.origin_record_key AS sr FROM (SELECT s.* FROM ${from} WHERE ${res.sql} ORDER BY c.sort_key, c.doc LIMIT ?) r JOIN locations l ON l.id = r.location_id ORDER BY r.sort_key, r.doc`;
    const bounded = this.limits.keywordWindow;
    // The driver window streams in name order: SQLite stops reading as soon as the page is full.
    const scan = f.words.length > 1 ? Math.min(MULTI_WORD_WINDOW, this.limits.resultsWindow) : this.limits.resultsWindow;
    const w = windowSql(d, cursor, scan, bounded);
    const pageStmt = this.db.prepare(pageSql(`(${w.sql}) c CROSS JOIN search_local s ON s.doc = c.doc`)).bind(...w.args, ...res.args, limit + 1);
    let rows: (Row & { sr: string })[];
    let exhaustive = true;
    if (d.kind === "keyword") {
      const o = overflowSql(d.word, bounded);
      const [page, more] = await this.db.batch([pageStmt, this.db.prepare(o.sql).bind(...o.args)]);
      rows = ((page as { results?: unknown[] }).results ?? []) as (Row & { sr: string })[];
      // A bounded keyword window held more than it took: the results are a sample (labelled).
      exhaustive = !((more as { results?: unknown[] }).results ?? []).length;
    } else rows = (await pageStmt.all<Row & { sr: string }>()).results;
    let frontier: [string, number] | null = null;
    if (rows.length <= limit) {
      // Page not full: either the matches ended, or the window ran out. The last row of the window
      // (if it was reached) is where the scan stopped; the next page continues after it.
      const edge = windowSql(d, cursor, 1, bounded, scan - 1);
      const last = await this.db.prepare(edge.sql).bind(...edge.args).first<{ sort_key: string; doc: number }>();
      if (last) frontier = [last.sort_key, last.doc];
    }
    const full = rows.length > limit;
    const page = rows.slice(0, limit);
    const blocked = await this.withhold(page.map((r) => ({ id: r.location_id, sourceRecord: r.sr })));
    const last = page[page.length - 1];
    return {
      items: page.filter((r) => !blocked.has(r.location_id)).map(hit),
      nextCursor: full ? encodeCursor(last.sort_key, last.doc) : frontier ? encodeCursor(frontier[0], frontier[1]) : null,
      partial: !full && frontier !== null,
      exhaustive,
      withheld: blocked.size,
    };
  }

  // ── Bounded sorts (C-71) ───────────────────────────────────────────────────────────────────────
  // No index per sort: the driver's window is read once to prove the EXACT number of matches is at
  // most BOUNDED_SORT_MAX (and, for keywords, that the keyword window held them all), then once more
  // to sort the matches. Anything bigger is refused with SortUnavailable, never shown as a sorted
  // sample. Unknown values (no rating / no reviews) sort last; ties break on name, then doc.
  // Best match: exact name, then name starting with the keywords, then every keyword starting a word
  // of the name, then other matches (category or other words); within each, more reviews first.
  private async sorted(q: LocalQuery, f: Filters, def: SortDef, limit: number): Promise<LocalResult> {
    const cursor = decodeBounded(def.id, q.cursor);
    const d = driver(f);
    const res = residual(f);
    const W = this.limits.resultsWindow;
    const bounded = this.limits.keywordWindow;
    const w = windowSql(d, null, W, bounded);
    const countStmt = this.db
      .prepare(`SELECT COUNT(*) AS scanned, COALESCE(SUM(CASE WHEN ${res.sql} THEN 1 ELSE 0 END), 0) AS hits FROM (${w.sql}) c CROSS JOIN search_local s ON s.doc = c.doc`)
      .bind(...res.args, ...w.args);
    const stmts = [countStmt];
    if (d.kind === "keyword") {
      const o = overflowSql(d.word, bounded);
      stmts.push(this.db.prepare(o.sql).bind(...o.args));
    }
    const [c, more] = await this.db.batch(stmts);
    const count = ((c as { results?: { scanned: number; hits: number }[] }).results ?? [])[0];
    const sampled = !!more && !!((more as { results?: unknown[] }).results ?? []).length;
    if (!count || count.scanned >= W || count.hits > BOUNDED_SORT_MAX || sampled) throw new SortUnavailable(def.label, BOUNDED_SORT_MAX);

    let unknown: string;
    let value: string;
    let vArgs: unknown[] = [];
    if (def.id === "relevance") {
      const phrase = normalizeName(q.text ?? "");
      const words = f.words.map((x) => x.word);
      unknown = "0";
      value = `(CASE WHEN s.sort_key = ? THEN 0 WHEN substr(s.sort_key, 1, ?) = ? THEN 1 WHEN ${words.map(() => "instr(' ' || s.sort_key, ' ' || ?) > 0").join(" AND ")} THEN 2 ELSE 3 END) * 100000000 - COALESCE(s.reviews, 0)`;
      vArgs = [phrase, phrase.length, phrase, ...words];
    } else {
      const col = def.column!;
      unknown = `(s.${col} IS NULL)`;
      value = `${def.desc ? "-" : ""}COALESCE(s.${col}, 0)`;
    }
    const after = cursor ? ` AND (${unknown}, ${value}, s.sort_key, s.doc) > (?, ?, ?, ?)` : "";
    const { results } = await this.db
      .prepare(
        `SELECT s.*, l.website, l.origin_source_id || ':' || l.origin_record_key AS sr, ${unknown} AS _u, ${value} AS _v FROM (${w.sql}) c CROSS JOIN search_local s ON s.doc = c.doc JOIN locations l ON l.id = s.location_id WHERE ${res.sql}${after} ORDER BY _u, _v, s.sort_key, s.doc LIMIT ?`,
      )
      .bind(...vArgs, ...w.args, ...res.args, ...(cursor ? [...vArgs, ...cursor] : []), limit + 1)
      .all<Row & { sr: string; _u: number; _v: number }>();
    const page = results.slice(0, limit);
    const blocked = await this.withhold(page.map((r) => ({ id: r.location_id, sourceRecord: r.sr })));
    const last = page[page.length - 1];
    return {
      items: page.filter((r) => !blocked.has(r.location_id)).map(hit),
      nextCursor: results.length > limit && last ? encodeBounded(def.id, [Number(last._u), last._v, last.sort_key, last.doc]) : null,
      partial: false,
      exhaustive: true,
      withheld: blocked.size,
    };
  }

  private async withhold(rows: { id: string; sourceRecord: string }[]): Promise<Set<string>> {
    return rows.length ? this.guard(rows) : new Set();
  }

  // ── Counts ─────────────────────────────────────────────────────────────────────────────────────

  async counts(query: LocalQuery, facets: LocalFacet[]): Promise<LocalCounts> {
    const q = await this.expand(query);
    const f = filters(q, await this.words(q.text));
    const want = [...new Set(facets)].filter((x): x is LocalFacet => ["emirate", "place", "category", "flags"].includes(x));
    // An area lies in one emirate: "emirate X + area Y" equals "area Y" when Y is in X (precomputed);
    // otherwise those targets are counted within the budget (cheap: the area's own index).
    let inside: boolean | null = null;
    if (f.p?.length === 1 && f.e?.length === 1) {
      const got = await readCounts(this.db, [{ scope: `p:${f.p[0]}`, facet: "emirate" }]);
      if (got) inside = (got.get(`p:${f.p[0]}|emirate`) ?? []).some((r) => r.value === f.e![0]);
    }
    const simplify = (t: Filters): Filters => (inside && t.p?.length === 1 && t.e?.length === 1 ? { ...t, e: undefined } : t);
    // Each target (the total, each facet) under its own filters.
    const targets: { facet: CountFacet; f: Filters }[] = [{ facet: "total", f: simplify(f) }, ...want.map((x) => ({ facet: x as CountFacet, f: simplify(withoutFacet(f, x)) }))];
    const pre = targets.map((t) => {
      const s = scopeOf(t.f);
      return s !== null && scopeHas(s, t.facet) ? s : null;
    });
    const plans = targets.flatMap((t, i) => (pre[i] === null ? [{ i, t, d: driver(t.f) }] : []));
    // Exact driver sizes turn a sample into an estimate: read them with the precomputed counts.
    const sizes = [...new Set(plans.flatMap((p) => (p.d.kind === "sorted" ? [p.d.size] : [])))];
    const wanted = [...targets.flatMap((t, i) => (pre[i] !== null ? [{ scope: pre[i]!, facet: t.facet }] : [])), ...sizes.map((s) => ({ scope: s, facet: "total" as CountFacet }))];
    const windowSize = this.countWindow(plans.length);
    // One round trip: precomputed counts and every bounded count together.
    const [pc, bs] = await Promise.all([
      wanted.length ? readCounts(this.db, wanted) : Promise.resolve(null),
      plans.length ? this.db.batch(plans.flatMap((p) => this.boundedStatements(p.t.f, p.t.facet, p.d, windowSize))) : Promise.resolve([]),
    ]);
    // Precomputed counts are mid-refresh (or never computed): count every target within the budget.
    if (pre.some((p) => p !== null) && !pc) return this.countsBounded(targets);
    const out: LocalCounts = { total: { value: 0, kind: "exact" }, facets: {}, source: plans.length ? "bounded" : "precomputed" };
    targets.forEach((t, i) => {
      let r: FacetCounts;
      if (pre[i] !== null) {
        const rows = pc!.get(`${pre[i]}|${t.facet}`) ?? [];
        r = { kind: "exact", values: t.facet === "total" ? [{ value: null, count: rows[0]?.n ?? 0 }] : this.shape(t.facet, rows.map((x) => ({ value: x.value === "" ? null : x.value, count: x.n }))) };
      } else {
        const k = plans.findIndex((p) => p.i === i);
        r = this.readBounded(t.facet, plans[k].d, windowSize, ((bs[2 * k] as { results?: unknown[] }).results ?? []) as BoundedRow[], pc, ((bs[2 * k + 1] as { results?: unknown[] }).results ?? []).length > 0);
      }
      if (t.facet === "total") out.total = { value: r.values[0]?.count ?? 0, kind: r.kind };
      else out.facets[t.facet as LocalFacet] = r;
    });
    return out;
  }

  /** Window rows per target: each row costs ~2 reads (index + row), +1–2 for a category list (measured). */
  private countWindow(targets: number): number {
    return targets ? Math.max(100, Math.floor(this.limits.countsBudget / (3 * targets))) : 0;
  }

  private async countsBounded(targets: { facet: CountFacet; f: Filters }[]): Promise<LocalCounts> {
    const plans = targets.map((t) => ({ t, d: driver(t.f) }));
    const windowSize = this.countWindow(plans.length);
    const bs = await this.db.batch(plans.flatMap((p) => this.boundedStatements(p.t.f, p.t.facet, p.d, windowSize)));
    const out: LocalCounts = { total: { value: 0, kind: "exact" }, facets: {}, source: "bounded" };
    plans.forEach((p, k) => {
      const r = this.readBounded(p.t.facet, p.d, windowSize, ((bs[2 * k] as { results?: unknown[] }).results ?? []) as BoundedRow[], null, ((bs[2 * k + 1] as { results?: unknown[] }).results ?? []).length > 0);
      if (p.t.facet === "total") out.total = { value: r.values[0]?.count ?? 0, kind: r.kind };
      else out.facets[p.t.facet as LocalFacet] = r;
    });
    return out;
  }

  /**
   * One pass over the window: every window row is counted (rows that don't match fall in a "none"
   * bucket), so the same pass gives both the rows scanned and the matches per value.
   */
  private boundedStatements(f: Filters, facet: CountFacet, d: Driver, windowSize: number) {
    // A keyword's bounded windows (longer words, many categories) are checked with a one-row probe;
    // a full scan window is told by the scan count, for every driver.
    let probe = this.db.prepare("SELECT 1 AS more WHERE 0");
    if (d.kind === "keyword") {
      const o = overflowSql(d.word, this.limits.keywordWindow);
      probe = this.db.prepare(o.sql).bind(...o.args);
    }
    return [this.boundedStatement(f, facet, d, windowSize), probe];
  }

  private boundedStatement(f: Filters, facet: CountFacet, d: Driver, windowSize: number) {
    const res = residual(f);
    const win = windowSql(d, null, windowSize, this.limits.keywordWindow);
    const from = `FROM (${win.sql}) c CROSS JOIN search_local s ON s.doc = c.doc`;
    const m = `(${res.sql})`;
    let sql: string;
    let uses = 1;
    if (facet === "flags") {
      sql = `SELECT COUNT(*) AS scanned, SUM(${m}) AS matched, ${FLAGS.map((k) => `SUM(CASE WHEN ${m} THEN (s.flags & ${FLAG_BITS[k]}) <> 0 ELSE 0 END) AS f_${k}`).join(", ")} ${from}`;
      uses = 1 + FLAGS.length;
    } else if (facet === "total") sql = `SELECT COUNT(*) AS scanned, SUM(${m}) AS matched ${from}`;
    else if (facet === "category")
      // The category list is expanded only for matching rows; every row adds one marker for the scan count.
      sql = `SELECT g.value AS v, COUNT(*) AS n ${from}, json_each(CASE WHEN ${m} THEN json_insert(s.nodes, '$[#]', '${NONE}') ELSE '["${NONE}"]' END) g GROUP BY g.value`;
    else sql = `SELECT CASE WHEN ${m} THEN COALESCE(${facet === "emirate" ? "s.emirate_code" : "s.place_id"}, '') ELSE '${NONE}' END AS v, COUNT(*) AS n ${from} GROUP BY v`;
    // Parameters bind in the order they appear in the SQL text: the residual comes before the window
    // in every shape except the category one; it appears once per use.
    const residualArgs = Array.from({ length: uses }, () => res.args).flat();
    return this.db.prepare(sql).bind(...(facet === "category" ? [...win.args, ...residualArgs] : [...residualArgs, ...win.args]));
  }

  private readBounded(facet: CountFacet, d: Driver, windowSize: number, rows: BoundedRow[], sizes: CountRows | null, moreCandidates: boolean): FacetCounts {
    let scanned = 0;
    let matched = 0;
    const acc = new Map<string | null, number>();
    const flagSums = new Array<number>(FLAGS.length).fill(0);
    if (facet === "total" || facet === "flags") {
      const r = rows[0] as unknown as Record<string, number | null> | undefined;
      scanned = r?.scanned ?? 0;
      matched = r?.matched ?? 0;
      if (facet === "flags") FLAGS.forEach((k, i) => (flagSums[i] = r?.[`f_${k}`] ?? 0));
    } else {
      for (const r of rows) {
        const v = r.v === "" ? null : r.v;
        if (facet === "category") {
          if (r.v === NONE) scanned += r.n;
          else acc.set(v, (acc.get(v) ?? 0) + r.n);
        } else {
          scanned += r.n;
          if (r.v !== NONE) acc.set(v, (acc.get(v) ?? 0) + r.n);
        }
      }
    }
    // Read to the end → exact. Filled the window → scale by the driver's exact size over the rows
    // scanned (an estimate); without a known size, only a lower bound.
    let kind: CountKind = "exact";
    let factor = 1;
    if (scanned >= windowSize || (d.kind === "keyword" && moreCandidates)) {
      const size = d.kind === "sorted" ? sizes?.get(`${d.size}|total`)?.[0]?.n : undefined;
      if (size === undefined) kind = "at_least";
      else {
        kind = "estimate";
        factor = size / scanned;
      }
    }
    const round = (x: number) => Math.round(x * factor);
    if (facet === "total") return { kind, values: [{ value: null, count: round(matched) }] };
    if (facet === "flags") return { kind, values: FLAGS.map((k, i) => ({ value: k as string | null, count: round(flagSums[i]) })).filter((x) => x.count > 0) };
    return { kind, values: topValues([...acc].map(([value, count]) => ({ value, count: round(count) }))) };
  }

  private shape(facet: CountFacet, values: { value: string | null; count: number }[]) {
    if (facet === "flags") return FLAGS.map((k) => ({ value: k as string | null, count: values.find((v) => v.value === k)?.count ?? 0 })).filter((x) => x.count > 0);
    return topValues(values);
  }

  // ── Profile ────────────────────────────────────────────────────────────────────────────────────

  async profile(id: string): Promise<LocalProfile | null> {
    if (typeof id !== "string" || !/^loc_[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
    const r = await this.db
      .prepare(
        `SELECT s.*, l.address, l.lat, l.lng, l.website, l.description, l.hours, l.origin_source_id || ':' || l.origin_record_key AS sr
         FROM search_local s JOIN locations l ON l.id = s.location_id
         WHERE s.location_id = ? AND s.visible = 1 AND l.publish_status = 'published'`,
      )
      .bind(id)
      .first<Row & { address: string | null; lat: number | null; lng: number | null; website: string | null; description: string | null; hours: string | null; sr: string }>();
    if (!r || (await this.withhold([{ id, sourceRecord: r.sr }])).size) return null;
    return { ...hit(r), address: r.address, lat: r.lat, lng: r.lng, website: r.website, description: r.description, hours: r.hours ? decodeHours(r.hours) : null, categories: JSON.parse(r.nodes) };
  }
}
