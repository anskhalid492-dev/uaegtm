// D1 implementation of LocalSearchService over the index of migration local/0006.
//
// Every query uses an index (EXPLAIN-checked in d1-local.test.ts). Counts are computed live for the
// exact filter combination. Every result page is re-checked against the suppression registry in one
// batched call, so a removal applies even before the index is updated.

import type { Db } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";
import { noCategoryWords, type CategoryMatcher } from "./category-words";
import { readCounts } from "./local-counts";
import { FLAG_BITS, FLAGS, type Flag } from "./local-index";
import { InvalidQuery, type FacetCounts, type LocalFacet, type LocalHit, type LocalProfile, type LocalQuery, type LocalResult, type LocalSearchService } from "./types";

/** Returns the ids that must not be shown. Production passes the privacy service (checkSubjects). */
export type PrivacyGuard = (rows: { id: string; sourceRecord: string }[]) => Promise<Set<string>>;

const MAX_LIMIT = 100;
const MAX_WORDS = 5;
const MAX_VALUES = 200;
const TOP = "\u{10FFFF}";
const j = (v: unknown) => JSON.stringify(v);

type Where = { sql: string[]; args: unknown[] };
type Row = { doc: number; nodes: string; location_id: string; name: string; sort_key: string; emirate_code: string | null; place_id: string | null; primary_node_id: string | null; flags: number; business_status: string };

export const flagList = (f: number): Flag[] => FLAGS.filter((k) => (f & FLAG_BITS[k]) !== 0);

function list(v: string[] | undefined, what: string): string[] | undefined {
  if (!v?.length) return undefined;
  if (v.length > MAX_VALUES || v.some((x) => typeof x !== "string" || x.length > 100)) throw new InvalidQuery(`Too many or invalid ${what} values`);
  return v;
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

/** WHERE clauses for the query; `skip` leaves out one facet's own filter (for its counts). */
function where(q: LocalQuery, words: { word: string; nodes: string[] }[], skip?: LocalFacet): Where {
  const w: Where = { sql: ["s.visible = 1"], args: [] };
  const add = (sql: string, ...args: unknown[]) => {
    w.sql.push(sql);
    w.args.push(...args);
  };
  const inOut = (col: string, v: LocalQuery["emirates"], what: string) => {
    const inc = list(v?.in, what);
    const exc = list(v?.out, what);
    if (inc) add(`${col} IN (SELECT value FROM json_each(?))`, j(inc));
    if (exc) add(`(${col} IS NULL OR ${col} NOT IN (SELECT value FROM json_each(?)))`, j(exc));
  };
  if (skip !== "emirate") inOut("s.emirate_code", q.emirates, "emirate");
  if (skip !== "place") inOut("s.place_id", q.places, "place");
  if (skip !== "category") {
    const inc = list(q.categories?.in, "category");
    const exc = list(q.categories?.out, "category");
    if (inc) add("s.doc IN (SELECT doc FROM search_local_categories WHERE node_id IN (SELECT value FROM json_each(?)))", j(inc));
    if (exc) add("s.doc NOT IN (SELECT doc FROM search_local_categories WHERE node_id IN (SELECT value FROM json_each(?)))", j(exc));
  }
  if (skip !== "flags") {
    const all = bits(q.flags?.all);
    const none = bits(q.flags?.none);
    if (all) add("(s.flags & ?) = ?", all, all);
    if (none) add("(s.flags & ?) = 0", none);
  }
  const status = list(q.status, "status");
  if (status) add("s.business_status IN (SELECT value FROM json_each(?))", j(status));
  // A keyword matches the start of a word in the name, or a category whose name starts with it.
  for (const { word, nodes } of words) {
    const name = "s.doc IN (SELECT doc FROM search_local_terms WHERE term >= ? AND term < ?)";
    if (nodes.length) add(`(${name} OR s.doc IN (SELECT doc FROM search_local_categories WHERE node_id IN (SELECT value FROM json_each(?))))`, word, word + TOP, j(nodes));
    else add(name, word, word + TOP);
  }
  return w;
}

/** The precomputed scope that exactly matches these filters, or null (keywords, exclusions, flags, places, status or several values need live counts). */
export function precomputedScope(q: LocalQuery, words: unknown[]): string | null {
  if (words.length || q.places?.in?.length || q.places?.out?.length || q.flags?.all?.length || q.flags?.none?.length || q.status?.length || q.emirates?.out?.length || q.categories?.out?.length) return null;
  const e = q.emirates?.in ?? [];
  const c = q.categories?.in ?? [];
  if (e.length + c.length === 0) return "";
  if (e.length === 1 && c.length === 0) return `e:${e[0]}`;
  if (c.length === 1 && e.length === 0) return `c:${c[0]}`;
  return null;
}

/** Same order and cut-off as the live facet queries: most common first, then by value; at most 200. */
function topValues(xs: { value: string | null; count: number }[]) {
  return xs.sort((a, b) => b.count - a.count || (a.value === b.value ? 0 : a.value === null ? -1 : b.value === null ? 1 : a.value < b.value ? -1 : 1)).slice(0, 200);
}

const hit = (r: Row): LocalHit => ({ id: r.location_id, name: r.name, emirateCode: r.emirate_code, placeId: r.place_id, primaryNodeId: r.primary_node_id, flags: flagList(r.flags), businessStatus: r.business_status });

export class D1LocalSearch implements LocalSearchService {
  constructor(
    private db: Db,
    private guard: PrivacyGuard,
    private categoryWords: CategoryMatcher = noCategoryWords,
    private options: { counts?: "auto" | "live" } = {},
  ) {}

  private async words(text: string | undefined) {
    const words = text ? [...new Set(normalizeName(text).split(" ").filter(Boolean))] : [];
    if (words.length > MAX_WORDS) throw new InvalidQuery(`At most ${MAX_WORDS} keywords`);
    return Promise.all(words.map(async (word) => ({ word, nodes: (await this.categoryWords(word)).slice(0, MAX_VALUES) })));
  }

  private async withhold(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const { results } = await this.db
      .prepare("SELECT id, origin_source_id || ':' || origin_record_key AS sr FROM locations WHERE id IN (SELECT value FROM json_each(?))")
      .bind(j(ids))
      .all<{ id: string; sr: string }>();
    return this.guard(results.map((r) => ({ id: r.id, sourceRecord: r.sr })));
  }

  async search(q: LocalQuery): Promise<LocalResult> {
    const limit = Math.min(Math.max(Math.trunc(q.limit ?? 25), 1), MAX_LIMIT);
    const words = await this.words(q.text);
    const cursor = q.cursor ? decodeCursor(q.cursor) : null;
    const facetNames = [...new Set(q.facets ?? [])];
    // One category and no keywords: page through that category's own list, which is kept in sort
    // order, instead of reading all of its members for every page.
    const oneCategory = !words.length && q.categories?.in?.length === 1 ? q.categories.in[0] : null;
    let list: Promise<{ results: Row[] }>;
    if (oneCategory) {
      const w = where({ ...q, categories: { out: q.categories?.out } }, words);
      if (cursor) {
        w.sql.push("(c.sort_key, c.doc) > (?, ?)");
        w.args.push(...cursor);
      }
      list = this.db
        .prepare(`SELECT s.* FROM search_local_categories c CROSS JOIN search_local s ON s.doc = c.doc WHERE c.node_id = ? AND ${w.sql.join(" AND ")} ORDER BY c.sort_key, c.doc LIMIT ?`)
        .bind(oneCategory, ...w.args, limit + 1)
        .all<Row>();
    } else {
      const w = where(q, words);
      if (cursor) {
        w.sql.push("(s.sort_key, s.doc) > (?, ?)");
        w.args.push(...cursor);
      }
      list = this.db.prepare(`SELECT s.* FROM search_local s WHERE ${w.sql.join(" AND ")} ORDER BY s.sort_key, s.doc LIMIT ?`).bind(...w.args, limit + 1).all<Row>();
    }
    const counting = q.total || facetNames.length ? this.counts(q, words, facetNames) : Promise.resolve({ total: undefined, facets: {}, source: undefined });
    const [{ results: rows }, counted] = await Promise.all([list, counting]);
    const more = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    const blocked = await this.withhold(pageRows.map((r) => r.location_id));
    const out: LocalResult = {
      items: pageRows.filter((r) => !blocked.has(r.location_id)).map(hit),
      nextCursor: more ? encodeCursor(pageRows[pageRows.length - 1].sort_key, pageRows[pageRows.length - 1].doc) : null,
      facets: counted.facets,
      withheld: blocked.size,
      counts: counted.source,
    };
    if (q.total) out.total = counted.total ?? 0;
    return out;
  }

  /**
   * Total and facet counts. Exact precomputed counts are used when the filters are none, one emirate
   * or one category, and only while they are current (readCounts checks it in the same query);
   * otherwise every count is computed live for the exact filter combination.
   */
  private async counts(q: LocalQuery, words: { word: string; nodes: string[] }[], facetNames: LocalFacet[]): Promise<{ total?: number; facets: LocalResult["facets"]; source?: "precomputed" | "live" }> {
    const scope = this.options.counts === "live" ? null : precomputedScope(q, words);
    if (scope !== null) {
      const own = scope.startsWith("e:") ? "emirate" : scope.startsWith("c:") ? "category" : null;
      const wanted = [{ scope, facet: "total" as const }, ...facetNames.map((f) => ({ scope: f === own ? "" : scope, facet: f }))];
      const got = await readCounts(this.db, wanted);
      if (got) {
        const facets: LocalResult["facets"] = {};
        for (const f of facetNames) {
          const rows = got.get(`${f === own ? "" : scope}|${f}`) ?? [];
          facets[f] =
            f === "flags"
              ? FLAGS.map((k) => ({ value: k as string | null, count: rows.find((r) => r.value === k)?.n ?? 0 })).filter((x) => x.count > 0)
              : topValues(rows.map((r) => ({ value: r.value === "" ? null : r.value, count: r.n })));
        }
        return { total: got.get(`${scope}|total`)?.[0]?.n ?? 0, facets, source: "precomputed" };
      }
    }
    const w = where(q, words);
    const [total, ...facetCounts] = await Promise.all([
      q.total ? this.db.prepare(`SELECT COUNT(*) AS n FROM search_local s WHERE ${w.sql.join(" AND ")}`).bind(...w.args).first<{ n: number }>() : Promise.resolve(null),
      ...facetNames.map((f) => this.facet(q, words, f)),
    ]);
    const facets: LocalResult["facets"] = {};
    facetNames.forEach((f, i) => (facets[f] = facetCounts[i]));
    return { total: total?.n, facets, source: "live" };
  }

  private async facet(q: LocalQuery, words: { word: string; nodes: string[] }[], f: LocalFacet): Promise<FacetCounts> {
    const w = where(q, words, f);
    const cond = w.sql.join(" AND ");
    if (f === "flags") {
      const cols = FLAGS.map((k) => `SUM((s.flags & ${FLAG_BITS[k]}) <> 0) AS "${k}"`).join(", ");
      const r = await this.db.prepare(`SELECT ${cols} FROM search_local s WHERE ${cond}`).bind(...w.args).first<Record<string, number | null>>();
      return FLAGS.map((k) => ({ value: k, count: r?.[k] ?? 0 })).filter((x) => x.count > 0);
    }
    const sql =
      f === "category"
        ? // Categories come from the list stored on each row (json_each), so the query is driven by the filters' index.
          // MATERIALIZED: the filters pick the rows on their own (through their index) before the lists are expanded.
          `WITH x AS MATERIALIZED (SELECT s.nodes FROM search_local s WHERE ${cond}) SELECT c.value AS v, COUNT(*) AS n FROM x, json_each(x.nodes) c GROUP BY c.value ORDER BY n DESC, v LIMIT 200`
        : `SELECT ${f === "emirate" ? "s.emirate_code" : "s.place_id"} AS v, COUNT(*) AS n FROM search_local s WHERE ${cond} GROUP BY v ORDER BY n DESC, v LIMIT 200`;
    const { results } = await this.db.prepare(sql).bind(...w.args).all<{ v: string | null; n: number }>();
    return results.map((r) => ({ value: r.v, count: r.n }));
  }

  async profile(id: string): Promise<LocalProfile | null> {
    if (typeof id !== "string" || !/^loc_[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
    const r = await this.db
      .prepare(
        `SELECT s.*, l.address, l.lat, l.lng, l.website, l.description, l.hours
         FROM search_local s JOIN locations l ON l.id = s.location_id
         WHERE s.location_id = ? AND s.visible = 1 AND l.publish_status = 'published'`,
      )
      .bind(id)
      .first<Row & { address: string | null; lat: number | null; lng: number | null; website: string | null; description: string | null; hours: string | null }>();
    if (!r || (await this.withhold([id])).size) return null;
    return { ...hit(r), address: r.address, lat: r.lat, lng: r.lng, website: r.website, description: r.description, hours: r.hours ? JSON.parse(r.hours) : null, categories: JSON.parse(r.nodes) };
  }
}
