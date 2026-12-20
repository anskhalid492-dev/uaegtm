// Local business exports (C-91 A): basic business details only (name, category, emirate, area,
// website). No contact columns and no reveals, so nothing is charged. A business is exported only
// while it is published, visible in search and not suppressed; real-data records are refused before
// the legal review (C-49 / L3), like every other export.

import type { Db } from "@/lib/db/types";
import { checkSubjects, type PrivacyCtx } from "@/lib/privacy/suppression";
import { sourceRefForms } from "@/lib/sources/key";
import type { Owner } from "@/lib/b2b/reveals";
import { REAL_DATA_PROCESSING_APPROVED } from "@/lib/normalize/batch";

const j = (v: unknown) => JSON.stringify(v);
export type Cell = string | number | null;
type Deps = { core: Db; local?: Db; privacy: PrivacyCtx };

const ids = (refs: string[]) => refs.filter((r) => r.startsWith("local:loc_")).map((r) => r.slice("local:".length));

/** Which businesses are exportable now. Unknown or hidden ones come back unavailable. */
export async function businessOwners(deps: Deps, refs: string[]): Promise<Map<string, Owner>> {
  const out = new Map<string, Owner>(refs.map((r) => [r, { ref: r, available: false, real: true, subject: {} }]));
  if (!deps.local || !refs.length) return out;
  const { results } = await deps.local
    .prepare(
      `SELECT l.id, l.origin_source_id || ':' || l.origin_record_key AS sr, l.batch_id FROM locations l JOIN search_local s ON s.location_id = l.id
       WHERE l.id IN (SELECT value FROM json_each(?)) AND l.publish_status = 'published' AND s.visible = 1`,
    )
    .bind(j(ids(refs)))
    .all<{ id: string; sr: string; batch_id: string }>();
  if (!results.length) return out;
  // Real or synthetic, from the source of the batch that created the record.
  const batches = [...new Set(results.map((r) => r.batch_id))];
  const { results: bs } = await deps.local.prepare("SELECT batch_id, source_id FROM normalize_batches WHERE batch_id IN (SELECT value FROM json_each(?))").bind(j(batches)).all<{ batch_id: string; source_id: string }>();
  const { results: srcs } = bs.length ? await deps.core.prepare("SELECT id, data_kind FROM data_sources WHERE id IN (SELECT value FROM json_each(?))").bind(j(bs.map((b) => b.source_id))).all<{ id: string; data_kind: string }>() : { results: [] };
  const kindOf = new Map(srcs.map((s) => [s.id, s.data_kind]));
  const sourceOf = new Map(bs.map((b) => [b.batch_id, b.source_id]));
  // Suppression (ADR-0008): a removed business is never exported, even if search hasn't caught up yet.
  const forms = await sourceRefForms(deps.core, results.map((r) => r.sr));
  const blocked = await checkSubjects(deps.privacy, new Map(results.map((r, i) => [`local:${r.id}`, { sourceRecords: forms[i] }])));
  for (const r of results) {
    const ref = `local:${r.id}`;
    if (blocked.get(ref) === "all") continue;
    out.set(ref, { ref, available: true, real: kindOf.get(sourceOf.get(r.batch_id) ?? "") !== "synthetic", subject: {} });
  }
  return out;
}

/** Name order, ties broken by the export's seed (C-56 §9.5). */
export async function orderedBusinesses(local: Db, refs: string[], seed: number): Promise<string[]> {
  const { results } = await local.prepare("SELECT id, name FROM locations WHERE id IN (SELECT value FROM json_each(?))").bind(j(ids(refs))).all<{ id: string; name: string }>();
  const tie = (id: string) => {
    let h = 0x811c9dc5 ^ seed;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
    return h >>> 0;
  };
  return results.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || tie(a.id) - tie(b.id)).map((r) => r.id);
}

/**
 * One batch of business rows, in the export's order; businesses unavailable now are left out.
 * Category and area names come from the core reference tables (never hardcoded).
 */
export async function businessRows(deps: Deps, batch: string[], emirates: Map<string, string>): Promise<{ rows: Cell[][]; left: number }> {
  const own = await businessOwners(deps, batch.map((id) => `local:${id}`));
  const keep = batch.filter((id) => {
    const o = own.get(`local:${id}`);
    return o?.available && (!o.real || REAL_DATA_PROCESSING_APPROVED);
  });
  if (!keep.length || !deps.local) return { rows: [], left: batch.length };
  const { results } = await deps.local
    .prepare("SELECT l.id, l.name, l.emirate_code, l.place_id, l.website, s.primary_node_id FROM locations l JOIN search_local s ON s.location_id = l.id WHERE l.id IN (SELECT value FROM json_each(?))")
    .bind(j(keep))
    .all<{ id: string; name: string; emirate_code: string | null; place_id: string | null; website: string | null; primary_node_id: string | null }>();
  const places = [...new Set(results.map((r) => r.place_id).filter((x): x is string => !!x))];
  const nodes = [...new Set(results.map((r) => r.primary_node_id).filter((x): x is string => !!x))];
  const [{ results: ps }, { results: ns }] = await Promise.all([
    places.length ? deps.core.prepare("SELECT id, name_en FROM geo_places WHERE id IN (SELECT value FROM json_each(?))").bind(j(places)).all<{ id: string; name_en: string }>() : Promise.resolve({ results: [] as { id: string; name_en: string }[] }),
    nodes.length ? deps.core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE id IN (SELECT value FROM json_each(?))").bind(j(nodes)).all<{ id: string; name_en: string }>() : Promise.resolve({ results: [] as { id: string; name_en: string }[] }),
  ]);
  const place = new Map(ps.map((p) => [p.id, p.name_en]));
  const node = new Map(ns.map((n) => [n.id, n.name_en]));
  const byId = new Map(results.map((r) => [r.id, r]));
  const rows: Cell[][] = [];
  for (const id of batch) {
    const r = byId.get(id);
    if (!r) continue;
    rows.push([
      id,
      r.name,
      r.primary_node_id ? (node.get(r.primary_node_id) ?? null) : null,
      r.emirate_code ? (emirates.get(r.emirate_code) ?? r.emirate_code) : null,
      r.place_id ? (place.get(r.place_id) ?? null) : null,
      r.website,
    ]);
  }
  return { rows, left: batch.length - rows.length };
}
