// Exact precomputed counts for the most common search screens (migration local/0007): no filter, one
// emirate, one category. One pass over the visible index computes every count; only counts that
// changed are written. They are marked usable (counts_version = version) only if nothing changed in
// the index while they were computed, so a precomputed count always equals the live count.

import type { Db } from "@/lib/db/types";
import { FLAG_BITS, FLAGS } from "./local-index";

const PAGE = 5000;
const WRITE_BATCH = 400;
export type CountFacet = "total" | "emirate" | "category" | "place" | "flags";
const key = (scope: string, facet: CountFacet, value: string) => `${scope}\u0001${facet}\u0001${value}`;

/** Recomputes the counts if the index changed since they were last computed. Returns what it did. */
export async function refreshCounts(db: Db, now = () => new Date()): Promise<{ status: "current" | "refreshed" | "changed_meanwhile"; rowsScanned: number; countsWritten: number }> {
  const state = await db.prepare("SELECT version, counts_version FROM search_local_state WHERE id = 1").first<{ version: number; counts_version: number }>();
  if (!state) throw new Error("search_local_state missing");
  if (state.version === state.counts_version) return { status: "current", rowsScanned: 0, countsWritten: 0 };
  const v = state.version;
  const counts = new Map<string, number>();
  const inc = (scope: string, facet: CountFacet, value: string) => {
    const k = key(scope, facet, value);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  };
  let rowsScanned = 0;
  for (let after = -1; ; ) {
    const { results } = await db
      .prepare("SELECT doc, emirate_code AS e, place_id AS p, nodes, flags FROM search_local WHERE doc > ? AND visible = 1 ORDER BY doc LIMIT ?")
      .bind(after, PAGE)
      .all<{ doc: number; e: string | null; p: string | null; nodes: string; flags: number }>();
    if (!results.length) break;
    after = results[results.length - 1].doc;
    rowsScanned += results.length;
    for (const r of results) {
      const nodes = JSON.parse(r.nodes) as string[];
      const e = r.e ?? "";
      const p = r.p ?? "";
      const flags = FLAGS.filter((f) => r.flags & FLAG_BITS[f]);
      // Each facet's counts ignore that facet's own filter, so a scope never counts its own dimension
      // (the service takes it from the unfiltered scope).
      for (const scope of ["", ...(r.e ? [`e:${r.e}`] : []), ...nodes.map((n) => `c:${n}`)]) {
        inc(scope, "total", "");
        if (!scope.startsWith("e:")) inc(scope, "emirate", e);
        if (!scope.startsWith("c:")) for (const n of nodes) inc(scope, "category", n);
        inc(scope, "place", p);
        for (const f of flags) inc(scope, "flags", f);
      }
    }
  }
  // Only changed counts are written (normally a small fraction after a publish).
  const existing = new Map<string, number>();
  for (let after: [string, string, string] = ["", "", ""], first = true; ; first = false) {
    const { results } = await db
      .prepare(`SELECT scope, facet, value, n FROM search_local_counts ${first ? "" : "WHERE (scope, facet, value) > (?, ?, ?)"} ORDER BY scope, facet, value LIMIT ?`)
      .bind(...(first ? [] : after), PAGE)
      .all<{ scope: string; facet: CountFacet; value: string; n: number }>();
    if (!results.length) break;
    for (const r of results) existing.set(key(r.scope, r.facet, r.value), r.n);
    const last = results[results.length - 1];
    after = [last.scope, last.facet, last.value];
  }
  const upserts = [...counts].filter(([k, n]) => existing.get(k) !== n);
  const deletes = [...existing.keys()].filter((k) => !counts.has(k));
  const split = (k: string) => k.split("\u0001");
  for (let i = 0; i < upserts.length; i += WRITE_BATCH)
    await db.prepare("INSERT OR REPLACE INTO search_local_counts (scope, facet, value, n) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?)").bind(JSON.stringify(upserts.slice(i, i + WRITE_BATCH).map(([k, n]) => [...split(k), n]))).run();
  for (let i = 0; i < deletes.length; i += WRITE_BATCH)
    await db.prepare("DELETE FROM search_local_counts WHERE (scope, facet, value) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?))").bind(JSON.stringify(deletes.slice(i, i + WRITE_BATCH).map(split))).run();
  // Usable only if no index write happened meanwhile.
  const r = await db.prepare("UPDATE search_local_state SET counts_version = ?, counts_at = ? WHERE id = 1 AND version = ?").bind(v, now().toISOString(), v).run();
  return { status: (r.meta.changes ?? 0) === 1 ? "refreshed" : "changed_meanwhile", rowsScanned, countsWritten: upserts.length + deletes.length };
}

/**
 * Reads precomputed counts for the scopes and facets asked, in one query, but only if they are current
 * (checked in the same query). Returns null when they are not: the caller computes live counts.
 */
export async function readCounts(db: Db, wanted: { scope: string; facet: CountFacet }[]): Promise<Map<string, { value: string; n: number }[]> | null> {
  const { results } = await db
    .prepare(
      `SELECT c.scope, c.facet, c.value, c.n FROM search_local_state st, json_each(?) w JOIN search_local_counts c ON c.scope = json_extract(w.value, '$[0]') AND c.facet = json_extract(w.value, '$[1]')
       WHERE st.id = 1 AND st.counts_version = st.version
       UNION ALL SELECT '#', 'state', '', counts_version = version FROM search_local_state WHERE id = 1`,
    )
    .bind(JSON.stringify(wanted.map((w) => [w.scope, w.facet])))
    .all<{ scope: string; facet: string; value: string; n: number }>();
  const ok = results.find((r) => r.scope === "#");
  if (!ok || ok.n !== 1) return null;
  const out = new Map<string, { value: string; n: number }[]>();
  for (const w of wanted) out.set(`${w.scope}|${w.facet}`, []);
  for (const r of results) if (r.scope !== "#") out.get(`${r.scope}|${r.facet}`)?.push({ value: r.value, n: r.n });
  return out;
}
