// D1 implementation of LocalSearchService over the index of migration local/0006.
//
// Every query uses an index (EXPLAIN-checked in d1-local.test.ts). Counts are computed live for the
// exact filter combination. Every result page is re-checked against the suppression registry in one
// batched call, so a removal applies even before the index is updated.

import type { Db } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";
import { noCategoryWords, type CategoryMatcher } from "./category-words";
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
type Row = { doc: number; location_id: string; name: string; sort_key: string; emirate_code: string | null; place_id: string | null; primary_node_id: string | null; flags: number; business_status: string };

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

const hit = (r: Row): LocalHit => ({ id: r.location_id, name: r.name, emirateCode: r.emirate_code, placeId: r.place_id, primaryNodeId: r.primary_node_id, flags: flagList(r.flags), businessStatus: r.business_status });

export class D1LocalSearch implements LocalSearchService {
  constructor(
    private db: Db,
    private guard: PrivacyGuard,
    private categoryWords: CategoryMatcher = noCategoryWords,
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
    const w = where(q, words);
    const page = { sql: [...w.sql], args: [...w.args] };
    if (q.cursor) {
      const [k, d] = decodeCursor(q.cursor);
      page.sql.push("(s.sort_key, s.doc) > (?, ?)");
      page.args.push(k, d);
    }
    const tasks: Promise<unknown>[] = [
      this.db
        .prepare(`SELECT s.* FROM search_local s WHERE ${page.sql.join(" AND ")} ORDER BY s.sort_key, s.doc LIMIT ?`)
        .bind(...page.args, limit + 1)
        .all<Row>(),
    ];
    if (q.total) tasks.push(this.db.prepare(`SELECT COUNT(*) AS n FROM search_local s WHERE ${w.sql.join(" AND ")}`).bind(...w.args).first<{ n: number }>());
    const facetNames = [...new Set(q.facets ?? [])];
    for (const f of facetNames) tasks.push(this.facet(q, words, f));
    const [rowsRes, ...rest] = await Promise.all(tasks);
    const rows = (rowsRes as { results: Row[] }).results;
    const more = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    const blocked = await this.withhold(pageRows.map((r) => r.location_id));
    const out: LocalResult = {
      items: pageRows.filter((r) => !blocked.has(r.location_id)).map(hit),
      nextCursor: more ? encodeCursor(pageRows[pageRows.length - 1].sort_key, pageRows[pageRows.length - 1].doc) : null,
      facets: {},
      withheld: blocked.size,
    };
    if (q.total) out.total = (rest.shift() as { n: number } | null)?.n ?? 0;
    facetNames.forEach((f, i) => (out.facets[f] = rest[i] as FacetCounts));
    return out;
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
        ? `SELECT c.node_id AS v, COUNT(*) AS n FROM search_local_categories c JOIN search_local s ON s.doc = c.doc WHERE ${cond} GROUP BY c.node_id ORDER BY n DESC LIMIT 200`
        : `SELECT ${f === "emirate" ? "s.emirate_code" : "s.place_id"} AS v, COUNT(*) AS n FROM search_local s WHERE ${cond} GROUP BY v ORDER BY n DESC LIMIT 200`;
    const { results } = await this.db.prepare(sql).bind(...w.args).all<{ v: string | null; n: number }>();
    return results.map((r) => ({ value: r.v, count: r.n }));
  }

  async profile(id: string): Promise<LocalProfile | null> {
    if (typeof id !== "string" || !/^loc_[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
    const r = await this.db
      .prepare(
        `SELECT s.*, l.address, l.lat, l.lng, l.website, l.description, l.hours,
                (SELECT json_group_array(node_id) FROM search_local_categories c WHERE c.doc = s.doc) AS nodes
         FROM search_local s JOIN locations l ON l.id = s.location_id
         WHERE s.location_id = ? AND s.visible = 1 AND l.publish_status = 'published'`,
      )
      .bind(id)
      .first<Row & { address: string | null; lat: number | null; lng: number | null; website: string | null; description: string | null; hours: string | null; nodes: string }>();
    if (!r || (await this.withhold([id])).size) return null;
    return { ...hit(r), address: r.address, lat: r.lat, lng: r.lng, website: r.website, description: r.description, hours: r.hours ? JSON.parse(r.hours) : null, categories: JSON.parse(r.nodes) };
  }
}
