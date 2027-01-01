// Publication readiness and the Publish step (Phase 3.1). Publishing makes a normalised batch
// searchable for customers. Real data: every blocking check must pass; today L3 and C-09 are open, so
// it never does. Staging preview (as for B2B): a SYNTHETIC batch may be published on staging or
// development only, so admins can try the customer screens. Decided on the server from the raw
// APP_ENV (missing or unknown is never staging), recorded on the batch and audited; never in production.
//
// Publish writes the denormalised search rows (no contact values: presence flags only) page by page,
// with one batched suppression check per page, then flips the batch's drafts to published.
// Duplicates, withdrawn and suppressed records are never published. Repeating it is harmless.

import { auditStatement } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { checkSubjects, type PrivacyCtx } from "@/lib/privacy/suppression";
import type { BatchRow } from "./batch";
import { REAL_DATA_PROCESSING_APPROVED } from "./batch";
import { sourceRefForms } from "@/lib/sources/key";
import { previewEnvironment } from "./b2b-publish";
import { emailTypeFlag, flagsOf, removeStatements, termsOf, upsertStatements, versionBump } from "@/lib/search/local-index";

export type Check = { key: string; label: string; ok: boolean; detail: string };
/**
 * C-09: Google Maps / Business Profile content may not be published until its licence is cleared.
 * Cleared by the founder on 2026-12-20 (C-93). Real data still waits for the legal review (L3).
 */
export const GOOGLE_CONTENT_LICENCE_CLEARED = true;
const j = (v: unknown) => JSON.stringify(v);

export async function publicationReadiness(deps: { core: Db; local: Db; identity: Db | null; appEnv?: string }, batchId: string): Promise<{ ok: boolean; preview: boolean; checks: Check[] }> {
  const b = await deps.local.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>();
  if (!b) return { ok: false, preview: false, checks: [{ key: "batch", label: "Normalised batch", ok: false, detail: "Not found" }] };
  const src = await deps.core.prepare("SELECT usage_permission, publish_allowed, data_kind FROM data_sources WHERE id = ?").bind(b.source_id).first<{ usage_permission: string; publish_allowed: number; data_kind: string }>();
  if (src?.data_kind === "synthetic") {
    const allowed = previewEnvironment(deps.appEnv);
    const checks: Check[] = [
      { key: "normalized", label: "Normalise step finished", ok: b.status === "normalized" || b.status === "published", detail: `Status: ${b.status}` },
      { key: "identity", label: "Identity database available", ok: !!deps.identity, detail: deps.identity ? "Bound" : "Not bound in this environment" },
      { key: "preview", label: "Staging preview (synthetic data)", ok: allowed, detail: allowed ? "Allowed here: visible only to people who can sign in to staging" : "Synthetic data is never published in production" },
    ];
    return { ok: checks.every((c) => c.ok), preview: true, checks };
  }
  const [uncertain, review, runs] = await Promise.all([
    deps.local
      .prepare("SELECT COALESCE(SUM(p.restricted), 0) AS n FROM location_provenance p JOIN locations l ON l.id = p.location_id WHERE l.batch_id = ? AND p.selected = 1")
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
    { key: "l3", label: "Founder approval for real data (C-148)", ok: REAL_DATA_PROCESSING_APPROVED, detail: REAL_DATA_PROCESSING_APPROVED ? "Approved by the founder" : "Not approved: launch blocker" },
    { key: "c09", label: "Licence of shown values (C-09)", ok: GOOGLE_CONTENT_LICENCE_CLEARED || (uncertain?.n ?? 0) === 0, detail: (uncertain?.n ?? 0) ? `${uncertain!.n} shown values with an uncertain or restricted licence` : "All shown values permitted" },
    { key: "review", label: "Blocking review items closed", ok: (review?.n ?? 0) === 0, detail: `${review?.n ?? 0} open (personal, restricted or damaged columns)` },
    { key: "reconcile", label: "Databases reconciled since normalising", ok: fresh("reconcile") && run.get("reconcile")!.status === "ok", detail: run.get("reconcile") ? `Last run: ${run.get("reconcile")!.status}` : "Never run" },
    { key: "privacy", label: "Privacy sweep since normalising", ok: fresh("privacy_sweep"), detail: run.get("privacy_sweep") ? `Last run: ${run.get("privacy_sweep")!.status}` : "Never run" },
    { key: "identity", label: "Identity database available", ok: !!deps.identity, detail: deps.identity ? "Bound" : "Not bound in this environment" },
  ];
  return { ok: checks.every((c) => c.ok), preview: false, checks };
}

/**
 * Publishes a batch. `readiness` must be the result of publicationReadiness for the same batch;
 * the route never passes anything else. Tests pass a forced value to exercise the mechanics.
 */
export async function publishBatch(deps: { core: Db; local: Db; identity: Db; privacy: PrivacyCtx; now?: () => Date }, batchId: string, actor: string, readiness: { ok: boolean; preview?: boolean }): Promise<{ ok: true; published: number; excluded: number } | { ok: false; error: string }> {
  if (!readiness.ok) return { ok: false, error: "Publishing is blocked: see the readiness checks." };
  const now = deps.now ?? (() => new Date());
  const b = await deps.local.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>();
  if (!b || !["normalized", "published"].includes(b.status)) return { ok: false, error: "Only a finished normalisation can be published." };
  let published = 0;
  let excluded = 0;
  for (let after = ""; ; ) {
    const { results: locs } = await deps.local
      .prepare(
        `SELECT l.id, l.name, l.name_normalized, l.rating, l.reviews_count, l.emirate_code, l.place_id, l.business_status, l.website, l.origin_source_id, l.origin_record_key, l.duplicate_of, l.publish_status,
                (SELECT node_id FROM location_categories c WHERE c.location_id = l.id AND c.is_primary = 1) AS primary_node,
                (SELECT json_group_array(node_id) FROM location_categories c WHERE c.location_id = l.id) AS nodes,
                (SELECT json_group_array(DISTINCT COALESCE(json_extract(value, '$[0]'), json_extract(value, '$.n'))) FROM json_each(COALESCE(l.socials, '[]'))) AS networks
         FROM locations l WHERE l.batch_id = ? AND l.id > ? ORDER BY l.id LIMIT 200`,
      )
      .bind(batchId, after)
      .all<{ id: string; name: string; name_normalized: string; rating: number | null; reviews_count: number | null; emirate_code: string | null; place_id: string | null; business_status: string; website: string | null; origin_source_id: string; origin_record_key: string; duplicate_of: string | null; publish_status: string; primary_node: string | null; nodes: string; networks: string }>();
    if (!locs.length) break;
    after = locs[locs.length - 1].id;
    // One batched suppression check per page (fails closed), plus contact presence from identity.
    const refs = await sourceRefForms(deps.core, locs.map((l) => `${l.origin_source_id}:${l.origin_record_key}`));
    const blocked = await checkSubjects(deps.privacy, new Map(locs.map((l, i) => [l.id, { sourceRecords: refs[i] }])));
    const { results: kinds } = await deps.identity
      .prepare("SELECT l.owner_ref, c.kind, MIN(CASE WHEN l.role = 'main' THEN c.email_domain END) AS email_domain FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref IN (SELECT value FROM json_each(?)) AND c.value_enc <> '' GROUP BY l.owner_ref, c.kind")
      .bind(j(locs.map((l) => `local:${l.id}`)))
      .all<{ owner_ref: string; kind: string; email_domain: string | null }>();
    const has = new Set(kinds.map((k) => `${k.owner_ref}|${k.kind}`));
    // Email type (C-164): from the main email's domain only.
    const emailType = new Map(kinds.filter((k) => k.kind === "email").map((k) => [k.owner_ref, emailTypeFlag(k.email_domain)]));
    const at = now().toISOString();
    const stmts = [];
    for (const l of locs) {
      if (l.duplicate_of || l.publish_status === "withdrawn" || blocked.get(l.id) === "all") {
        excluded++;
        stmts.push(...removeStatements(deps.local, j([l.id])));
        continue;
      }
      const ref = `local:${l.id}`;
      const nodes = JSON.parse(l.nodes) as string[];
      const present = [...(JSON.parse(l.networks) as (string | null)[]).filter((x): x is string => !!x), ...(["email", "phone", "whatsapp"] as const).filter((k) => has.has(`${ref}|${k}`)), ...(l.website ? ["website"] : []), ...(emailType.get(ref) ? [emailType.get(ref)!] : [])];
      stmts.push(
        ...(await upsertStatements(
          deps.local,
          { locationId: l.id, name: l.name, emirateCode: l.emirate_code, placeId: l.place_id, primaryNodeId: l.primary_node, nodeIds: nodes, flags: flagsOf(present), businessStatus: l.business_status ?? "unknown", terms: termsOf(l.name), rating: l.rating, reviews: l.reviews_count },
          at,
        )),
        deps.local.prepare("UPDATE locations SET publish_status = 'published', version = version + 1, updated_at = ? WHERE id = ? AND publish_status = 'draft'").bind(at, l.id),
      );
      published++;
    }
    if (stmts.length) await deps.local.batch([...stmts, versionBump(deps.local)]);
  }
  const at = now().toISOString();
  await deps.local.prepare("UPDATE normalize_batches SET status = 'published', preview = ?, updated_at = ? WHERE batch_id = ?").bind(readiness.preview ? 1 : 0, at, batchId).run();
  await auditStatement(deps.core, { actor, action: "datamgmt.batch_published", targetType: "normalize_batch", targetId: batchId, detail: { product: "local", published, excluded, preview: !!readiness.preview } }, at).run();
  return { ok: true, published, excluded };
}
