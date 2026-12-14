// Publication readiness and the Publish step (Phase 3.1). Publishing makes a normalised batch
// searchable for customers. Every blocking check must pass; today L3 and C-09 are open, and synthetic
// data is never publishable, so the step is refused for every dataset. The mechanics are built and
// tested so nothing has to be rewritten once the legal decisions are made.
//
// Publish writes the denormalised search rows (no contact values: presence flags only) page by page,
// with one batched suppression check per page, then flips the batch's drafts to published.
// Duplicates, withdrawn and suppressed records are never published. Repeating it is harmless.

import { auditStatement } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { checkSubjects, type PrivacyCtx } from "@/lib/privacy/suppression";
import type { BatchRow } from "./batch";
import { REAL_DATA_PROCESSING_APPROVED } from "./batch";

export type Check = { key: string; label: string; ok: boolean; detail: string };
/** C-09: Google Maps / Business Profile content may not be published until its licence is cleared. */
export const GOOGLE_CONTENT_LICENCE_CLEARED = false;
const j = (v: unknown) => JSON.stringify(v);

export async function publicationReadiness(deps: { core: Db; local: Db; identity: Db | null }, batchId: string): Promise<{ ok: boolean; checks: Check[] }> {
  const b = await deps.local.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>();
  if (!b) return { ok: false, checks: [{ key: "batch", label: "Normalised batch", ok: false, detail: "Not found" }] };
  const src = await deps.core.prepare("SELECT usage_permission, publish_allowed, data_kind FROM data_sources WHERE id = ?").bind(b.source_id).first<{ usage_permission: string; publish_allowed: number; data_kind: string }>();
  const [uncertain, review, runs] = await Promise.all([
    deps.local
      .prepare("SELECT COUNT(*) AS n FROM location_provenance p JOIN locations l ON l.id = p.location_id, json_each(p.fields) f WHERE l.batch_id = ? AND p.selected = 1 AND json_extract(f.value, '$.l') <> 'permitted'")
      .bind(batchId)
      .first<{ n: number }>(),
    deps.core.prepare("SELECT COUNT(*) AS n FROM review_items WHERE source_id = ? AND status = 'open' AND kind IN ('personal_field','restricted_field','damaged_value')").bind(b.source_id).first<{ n: number }>(),
    deps.local.prepare("SELECT kind, status, started_at FROM operation_runs r WHERE kind IN ('reconcile','privacy_sweep') AND started_at = (SELECT MAX(started_at) FROM operation_runs x WHERE x.kind = r.kind)").all<{ kind: string; status: string; started_at: string }>(),
  ]);
  const run = new Map(runs.results.map((r) => [r.kind, r]));
  const fresh = (k: string) => {
    const r = run.get(k);
    return !!r && r.started_at >= b.updated_at && r.status !== "failed" && r.status !== "running";
  };
  const checks: Check[] = [
    { key: "normalized", label: "Normalise step finished", ok: b.status === "normalized" || b.status === "published", detail: `Status: ${b.status}` },
    { key: "real", label: "Real dataset", ok: src?.data_kind === "real", detail: src?.data_kind === "synthetic" ? "Synthetic test data is never published to customers" : "Real data" },
    { key: "permission", label: "Usage permission approved and publishing allowed", ok: src?.usage_permission === "approved" && src.publish_allowed === 1, detail: `Permission: ${src?.usage_permission ?? "unknown"}, publishing ${src?.publish_allowed ? "allowed" : "not allowed"}` },
    { key: "l3", label: "Legal basis for personal data (L3)", ok: REAL_DATA_PROCESSING_APPROVED, detail: REAL_DATA_PROCESSING_APPROVED ? "Reviewed" : "Not reviewed: launch blocker" },
    { key: "c09", label: "Licence of shown values (C-09)", ok: GOOGLE_CONTENT_LICENCE_CLEARED || (uncertain?.n ?? 0) === 0, detail: (uncertain?.n ?? 0) ? `${uncertain!.n} shown values with an uncertain or restricted licence` : "All shown values permitted" },
    { key: "review", label: "Blocking review items closed", ok: (review?.n ?? 0) === 0, detail: `${review?.n ?? 0} open (personal, restricted or damaged columns)` },
    { key: "reconcile", label: "Databases reconciled since normalising", ok: fresh("reconcile") && run.get("reconcile")!.status === "ok", detail: run.get("reconcile") ? `Last run: ${run.get("reconcile")!.status}` : "Never run" },
    { key: "privacy", label: "Privacy sweep since normalising", ok: fresh("privacy_sweep"), detail: run.get("privacy_sweep") ? `Last run: ${run.get("privacy_sweep")!.status}` : "Never run" },
    { key: "identity", label: "Identity database available", ok: !!deps.identity, detail: deps.identity ? "Bound" : "Not bound in this environment" },
  ];
  return { ok: checks.every((c) => c.ok), checks };
}

/**
 * Publishes a batch. `readiness` must be the result of publicationReadiness for the same batch;
 * the route never passes anything else. Tests pass a forced value to exercise the mechanics.
 */
export async function publishBatch(deps: { core: Db; local: Db; identity: Db; privacy: PrivacyCtx; now?: () => Date }, batchId: string, actor: string, readiness: { ok: boolean }): Promise<{ ok: true; published: number; excluded: number } | { ok: false; error: string }> {
  if (!readiness.ok) return { ok: false, error: "Publishing is blocked: see the readiness checks." };
  const now = deps.now ?? (() => new Date());
  const b = await deps.local.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>();
  if (!b || !["normalized", "published"].includes(b.status)) return { ok: false, error: "Only a finished normalisation can be published." };
  let published = 0;
  let excluded = 0;
  for (let after = ""; ; ) {
    const { results: locs } = await deps.local
      .prepare(
        `SELECT l.id, l.name, l.name_normalized, l.emirate_code, l.place_id, l.business_status, l.website, l.origin_source_id, l.origin_record_key, l.duplicate_of, l.publish_status,
                (SELECT node_id FROM location_categories c WHERE c.location_id = l.id AND c.is_primary = 1) AS primary_node,
                (SELECT json_group_array(node_id) FROM location_categories c WHERE c.location_id = l.id) AS nodes,
                (SELECT json_group_array(DISTINCT json_extract(value, '$.n')) FROM json_each(COALESCE(l.socials, '[]'))) AS networks
         FROM locations l WHERE l.batch_id = ? AND l.id > ? ORDER BY l.id LIMIT 200`,
      )
      .bind(batchId, after)
      .all<{ id: string; name: string; name_normalized: string; emirate_code: string | null; place_id: string | null; business_status: string; website: string | null; origin_source_id: string; origin_record_key: string; duplicate_of: string | null; publish_status: string; primary_node: string | null; nodes: string; networks: string }>();
    if (!locs.length) break;
    after = locs[locs.length - 1].id;
    // One batched suppression check per page (fails closed), plus contact presence from identity.
    const blocked = await checkSubjects(deps.privacy, new Map(locs.map((l) => [l.id, { sourceRecords: [`${l.origin_source_id}:${l.origin_record_key}`] }])));
    const { results: kinds } = await deps.identity
      .prepare("SELECT l.owner_ref, c.kind FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref IN (SELECT value FROM json_each(?)) AND c.value_enc <> '' GROUP BY l.owner_ref, c.kind")
      .bind(j(locs.map((l) => `local:${l.id}`)))
      .all<{ owner_ref: string; kind: string }>();
    const has = new Set(kinds.map((k) => `${k.owner_ref}|${k.kind}`));
    const at = now().toISOString();
    const stmts = [];
    for (const l of locs) {
      if (l.duplicate_of || l.publish_status === "withdrawn" || blocked.get(l.id) === "all") {
        excluded++;
        stmts.push(deps.local.prepare("DELETE FROM search_locations WHERE location_id = ?").bind(l.id));
        continue;
      }
      const ref = `local:${l.id}`;
      stmts.push(
        deps.local
          .prepare(
            `INSERT INTO search_locations (location_id, name, name_normalized, emirate_code, place_id, primary_node_id, node_ids, has_website, has_email, has_phone, has_whatsapp, social_networks, business_status, suppressed, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
             ON CONFLICT (location_id) DO UPDATE SET name = excluded.name, name_normalized = excluded.name_normalized, emirate_code = excluded.emirate_code, place_id = excluded.place_id, primary_node_id = excluded.primary_node_id,
               node_ids = excluded.node_ids, has_website = excluded.has_website, has_email = excluded.has_email, has_phone = excluded.has_phone, has_whatsapp = excluded.has_whatsapp, social_networks = excluded.social_networks,
               business_status = excluded.business_status, suppressed = 0, updated_at = excluded.updated_at`,
          )
          .bind(l.id, l.name, l.name_normalized, l.emirate_code, l.place_id, l.primary_node, l.nodes, l.website ? 1 : 0, has.has(`${ref}|email`) ? 1 : 0, has.has(`${ref}|phone`) ? 1 : 0, has.has(`${ref}|whatsapp`) ? 1 : 0, l.networks, l.business_status, at),
        deps.local.prepare("UPDATE locations SET publish_status = 'published', version = version + 1, updated_at = ? WHERE id = ? AND publish_status = 'draft'").bind(at, l.id),
      );
      published++;
    }
    if (stmts.length) await deps.local.batch(stmts);
  }
  const at = now().toISOString();
  await deps.local.prepare("UPDATE normalize_batches SET status = 'published', updated_at = ? WHERE batch_id = ?").bind(at, batchId).run();
  await auditStatement(deps.core, { actor, action: "datamgmt.batch_published", targetType: "normalize_batch", targetId: batchId, detail: { published, excluded } }, at).run();
  return { ok: true, published, excluded };
}
