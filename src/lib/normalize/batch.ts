// Normalise step of the Import Center (Phase 3.1b, ADR-0009 §3): staged records of a completed Local
// Business import → identity rows (organisations, contact points, links) + draft locations, in chunks.
//
// Per chunk, in this order (D1 is atomic within one database only):
//   1. suppression check for every record and contact value (one batched call; fails closed)
//   2. identity DB: one atomic batch, deterministic ids + ON CONFLICT DO NOTHING (retry-safe)
//   3. local DB: one atomic batch of draft locations and their children (retry-safe upserts)
//   4. match candidates (shared contact, domain, name): signals for review, never merges
//   5. checkpoint (local DB). A crash before it repeats the chunk; every step above is idempotent.
// Drafts are never searchable. Publishing is a separate step.

import { auditStatement } from "@/lib/audit/log";
import type { Db, DbStatement } from "@/lib/db/types";
import { deterministicId, sha256Hex } from "@/lib/identity/ids";
import { dedupCandidates, dedupKey, encryptValue, type ContactKeys, type ContactKind } from "@/lib/identity/crypto";
import type { JobMapping } from "@/lib/imports/mapping";
import { hmacHex } from "@/lib/privacy/keys";
import { checkSubjects, type PrivacyCtx, type Subject } from "@/lib/privacy/suppression";
import { storedClasses, suggestClass, type FieldClass } from "@/lib/reference/classify";
import { buildGeoIndex, similarity } from "@/lib/reference/geography";
import { buildCategoryIndex } from "@/lib/reference/taxonomy";
import { normalizeLocal, type ContactDraft, type LocationDraft } from "./local";
import { RULESET_VERSION } from "./rules";

/**
 * C-49 (founder, 2026-12-14): real personal data is not normalised into the identity database until
 * L3 is reviewed and the permitted scope is confirmed. Changing this needs the founder's approval
 * and a decision-register entry.
 */
export const REAL_DATA_PROCESSING_APPROVED = false;

/** Private R2 (FILES): earlier versions of field history are archived here, not kept in D1. */
export type HistoryStore = { put(key: string, value: string): Promise<unknown> };
export type NormalizeDeps = { core: Db; local: Db; identity: Db; contactKeys: ContactKeys; privacy: PrivacyCtx; history: HistoryStore; actor: string; now?: () => Date };

export type BatchCounts = {
  records: number;
  unchanged: number;
  created: number;
  linkedExisting: number;
  alreadyPublished: number;
  skippedNoName: number;
  suppressedRecords: number;
  suppressedContacts: number;
  contactPoints: number;
  newContactPoints: number;
  candidates: number;
  problems: Record<string, number>;
};
const EMPTY: BatchCounts = { records: 0, unchanged: 0, created: 0, linkedExisting: 0, alreadyPublished: 0, skippedNoName: 0, suppressedRecords: 0, suppressedContacts: 0, contactPoints: 0, newContactPoints: 0, candidates: 0, problems: {} };

export type BatchStatus = "running" | "normalized" | "failed" | "cancelled" | "published" | "withdrawn";
export type BatchRow = { batch_id: string; source_id: string; job_id: string; rule_version: number; status: BatchStatus; next_staged_id: number; counts: string; error: string | null; created_at: string; updated_at: string };

const iso = (deps: { now?: () => Date }) => (deps.now?.() ?? new Date()).toISOString();
const j = (v: unknown) => JSON.stringify(v);

/** Starts (or resumes) normalising a completed Local Business import with the current rule set. */
export async function startNormalize(deps: { core: Db; local: Db; now?: () => Date }, jobId: string, actor: string): Promise<{ ok: true; batchId: string; status: BatchStatus } | { ok: false; error: string }> {
  const job = await deps.core
    .prepare("SELECT j.id, j.status, j.source_id, s.product, s.data_kind FROM import_jobs j JOIN data_sources s ON s.id = j.source_id WHERE j.id = ?")
    .bind(jobId)
    .first<{ id: string; status: string; source_id: string; product: string; data_kind: string }>();
  if (!job) return { ok: false, error: "Import not found." };
  // C-49 / L3: storing contact values in the identity database is real personal data processing.
  if (job.data_kind !== "synthetic" && !REAL_DATA_PROCESSING_APPROVED)
    return { ok: false, error: "This is a real dataset. Contact-level processing of real data waits for the legal review (L3); only synthetic test data can be normalised for now." };
  if (job.product !== "local") return { ok: false, error: "Only Local Business imports can be normalised so far (B2B comes in Phase 3.7)." };
  if (job.status !== "completed") return { ok: false, error: "Only a completed import can be normalised." };
  const batchId = await deterministicId("nb", jobId, String(RULESET_VERSION));
  const at = iso(deps);
  const existing = await deps.local.prepare("SELECT status FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<{ status: BatchStatus }>();
  if (existing && !["failed", "cancelled"].includes(existing.status)) return { ok: true, batchId, status: existing.status };
  // A failed or cancelled batch resumes from its checkpoint; nothing written before is lost or repeated.
  await deps.local
    .prepare(
      `INSERT INTO normalize_batches (batch_id, source_id, job_id, rule_version, status, counts, created_at, updated_at) VALUES (?, ?, ?, ?, 'running', ?, ?, ?)
       ON CONFLICT (batch_id) DO UPDATE SET status = 'running', error = NULL, updated_at = excluded.updated_at WHERE normalize_batches.status IN ('failed','cancelled')`,
    )
    .bind(batchId, job.source_id, jobId, RULESET_VERSION, j(EMPTY), at, at)
    .run();
  await auditStatement(deps.core, { actor, action: "datamgmt.normalize_started", targetType: "import_job", targetId: jobId, detail: { batchId, ruleVersion: RULESET_VERSION, resumed: !!existing } }, at).run();
  return { ok: true, batchId, status: "running" };
}

export async function cancelNormalize(local: Db, batchId: string, now = new Date()): Promise<boolean> {
  const r = await local.prepare("UPDATE normalize_batches SET status = 'cancelled', updated_at = ? WHERE batch_id = ? AND status = 'running'").bind(now.toISOString(), batchId).run();
  return (r.meta?.changes ?? 0) > 0;
}

export async function failNormalize(local: Db, batchId: string, error: string, now = new Date()): Promise<void> {
  await local.prepare("UPDATE normalize_batches SET status = 'failed', error = ?, updated_at = ? WHERE batch_id = ? AND status = 'running'").bind(error.slice(0, 500), now.toISOString(), batchId).run();
}

type Staged = { id: number; record_key: string; fields: string; extra: string | null; updated_at: string; file_id: string; row_number: number };
type Existing = { id: string; organization_id: string | null; name_normalized: string; publish_status: string; place_id: string | null; lat: number | null; lng: number | null; domain: string | null; record_hash?: string | null };
type Plan = {
  staged: Staged;
  d: LocationDraft;
  mode: "own" | "linked";
  locId: string;
  orgId: string;
  contacts: (ContactDraft & { cpId: string })[];
  linkReason?: string;
  /** The location existed before this run (its children are replaced, its history archived). */
  existed: boolean;
  recordHash: string;
};

/** Processes the next chunk. Returns done = true once every staged record of the import is normalised. */
export async function normalizeChunk(deps: NormalizeDeps, batchId: string, limit = 50): Promise<{ done: boolean; processed: number }> {
  const at = iso(deps);
  const batch = await deps.local.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>();
  if (!batch) throw new Error("Normalisation batch not found");
  if (batch.status !== "running") return { done: true, processed: 0 };
  const { results: rows } = await deps.local
    .prepare("SELECT id, record_key, fields, extra, updated_at, file_id, row_number FROM staged_records WHERE job_id = ? AND id > ? ORDER BY id LIMIT ?")
    .bind(batch.job_id, batch.next_staged_id, limit)
    .all<Staged>();
  if (!rows.length) {
    await finishNormalize(deps, batch, at);
    return { done: true, processed: 0 };
  }
  const src = batch.source_id;
  const ctx = await loadContext(deps.core, src, batch.job_id);
  const counts: BatchCounts = { ...EMPTY, problems: {} };

  // 1. Normalise and check suppression (one call for the whole chunk; throws = fail closed).
  const drafts = rows.map((s) => ({ s, d: normalizeLocal(JSON.parse(s.fields), s.extra ? JSON.parse(s.extra) : null, ctx.normalize) }));
  const subjects = new Map<string, Subject>();
  for (const { s, d } of drafts) {
    subjects.set(`r:${s.id}`, { sourceRecords: [`${src}:${s.record_key}`] });
    for (const c of d.contacts) subjects.set(`i:${c.kind}:${c.value}`, { identifiers: [{ kind: c.kind === "email" ? "email" : "phone", value: c.value }] });
  }
  const blocked = await checkSubjects(deps.privacy, subjects);

  // Existing locations this chunk may refer to: own ids (already published?) and shared external ids.
  const ownIds = await Promise.all(drafts.map(({ s }) => deterministicId("loc", src, s.record_key)));
  const ownExisting = await selectLocations(deps.local, "id", ownIds);
  const extKeys = drafts.flatMap(({ d }) => d.externalIds.map((e) => [e.system, e.value]));
  const { results: extRows } = extKeys.length
    ? await deps.local
        .prepare(
          `SELECT e.system, e.value, l.id, l.organization_id, l.name_normalized, l.publish_status, l.place_id, l.lat, l.lng, l.domain FROM external_ids e JOIN locations l ON l.id = e.location_id
           WHERE (e.system, e.value) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?))`,
        )
        .bind(j(extKeys))
        .all<Existing & { system: string; value: string }>()
    : { results: [] };
  const byExt = new Map(extRows.map((r) => [`${r.system}:${r.value}`, r as Existing]));

  const plans: Plan[] = [];
  const conflicts: { a: string; b: string; signals: string[] }[] = [];
  for (const [i, { s, d }] of drafts.entries()) {
    counts.records++;
    for (const p of d.problems) counts.problems[`${p.field}: ${p.code}`] = (counts.problems[`${p.field}: ${p.code}`] ?? 0) + 1;
    const rb = blocked.get(`r:${s.id}`);
    if (rb === "all") {
      counts.suppressedRecords++;
      continue;
    }
    if (!d.name) {
      counts.skippedNoName++;
      continue;
    }
    const ownId = ownIds[i];
    if (ownExisting.get(ownId)?.publish_status === "published") {
      counts.alreadyPublished++; // refreshing published records is a later, reviewed step
      continue;
    }
    // Same exact external identifier (e.g. Google Place ID) on another location = the same place,
    // unless the names disagree: then it's a conflict for review, never a link.
    let mode: Plan["mode"] = "own";
    let target: Existing | undefined;
    for (const e of d.externalIds) {
      const hit = byExt.get(`${e.system}:${e.value}`);
      if (!hit || hit.id === ownId) continue;
      if (similarity(d.nameNormalized, hit.name_normalized) >= 0.5) {
        mode = "linked";
        target = hit;
      } else conflicts.push({ a: `local:${ownId}`, b: `local:${hit.id}`, signals: [`same_${e.system}`, "different_name"] });
      break;
    }
    const locId = target?.id ?? ownId;
    const orgId = target?.organization_id ?? (await deterministicId("org", src, s.record_key));
    const kept = d.contacts.filter((c) => {
      const fieldBlocked = rb instanceof Set && (rb.has(c.kind) || (c.kind !== "email" && rb.has("phone")));
      const valueBlocked = blocked.get(`i:${c.kind}:${c.value}`) === "all";
      if (fieldBlocked || valueBlocked) counts.suppressedContacts++;
      return !fieldBlocked && !valueBlocked;
    });
    // Content fingerprint (keyed, so it can't be used to test guesses): unchanged records are skipped
    // entirely, with no write in either database.
    const recordHash = await hmacHex(deps.contactKeys.dedup.keys.get(deps.contactKeys.dedup.current)!, j({ v: d.ruleVersion, d: { ...d, origins: undefined, problems: undefined }, c: kept.map((c) => [c.kind, c.value]) }));
    if (mode === "own" && ownExisting.get(ownId)?.record_hash === recordHash) {
      counts.unchanged++;
      continue;
    }
    // cpId is filled in once the contact points exist (step 2).
    plans.push({ staged: s, d, mode, locId, orgId, contacts: kept.map((c) => ({ ...c, cpId: "" })), linkReason: target ? "Same external identifier and a similar name" : undefined, existed: mode === "linked" || ownExisting.has(ownId), recordHash });
    if (mode === "own") for (const e of d.externalIds) byExt.set(`${e.system}:${e.value}`, { id: ownId, organization_id: orgId, name_normalized: d.nameNormalized, publish_status: "draft", place_id: d.placeId, lat: d.lat, lng: d.lng, domain: d.domain });
  }

  // 2. Identity DB (one atomic batch).
  const allContacts = plans.flatMap((p) => p.contacts);
  const candidatesByValue = new Map<string, string[]>();
  for (const c of allContacts) {
    const k = `${c.kind}:${c.value}`;
    if (!candidatesByValue.has(k)) candidatesByValue.set(k, await dedupCandidates(deps.contactKeys, c.kind as ContactKind, c.value));
  }
  const allKeys = [...candidatesByValue.values()].flat();
  const { results: found } = allKeys.length
    ? await deps.identity.prepare("SELECT id, dedup_key, value_enc FROM contact_points WHERE dedup_key IN (SELECT value FROM json_each(?))").bind(j(allKeys)).all<{ id: string; dedup_key: string; value_enc: string }>()
    : { results: [] };
  const idByKey = new Map(found.map((r) => [r.dedup_key, r.id]));
  const erased = new Set(found.filter((r) => r.value_enc === "").map((r) => r.id));
  const idStmts: DbStatement[] = [];
  const cpIdByValue = new Map<string, string>();
  for (const c of allContacts) {
    const k = `${c.kind}:${c.value}`;
    if (cpIdByValue.has(k)) continue;
    const existing = candidatesByValue.get(k)!.map((h) => idByKey.get(h)).find(Boolean);
    if (existing) {
      cpIdByValue.set(k, existing);
      // Erased earlier (retention, or a suppression since lifted) and permitted again: this chunk's
      // suppression check passed, so the value is stored again.
      if (erased.has(existing)) {
        const enc = await encryptValue(deps.contactKeys, c.kind as ContactKind, c.value);
        idStmts.push(deps.identity.prepare("UPDATE contact_points SET value_enc = ?, enc_key_version = ?, updated_at = ? WHERE id = ? AND value_enc = ''").bind(enc.enc, enc.version, at, existing));
      }
      continue;
    }
    const dk = await dedupKey(deps.contactKeys, c.kind as ContactKind, c.value);
    const enc = await encryptValue(deps.contactKeys, c.kind as ContactKind, c.value);
    const cpId = await deterministicId("cp", dk.key);
    cpIdByValue.set(k, cpId);
    counts.newContactPoints++;
    idStmts.push(
      deps.identity
        .prepare(
          `INSERT INTO contact_points (id, kind, dedup_key, dedup_key_version, value_enc, enc_key_version, line_type, country, email_domain, format_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'valid', ?, ?) ON CONFLICT (dedup_key) DO NOTHING`,
        )
        .bind(cpId, c.kind, dk.key, dk.version, enc.enc, enc.version, c.kind === "email" ? null : c.lineType, c.kind === "email" ? null : c.country, c.kind === "email" ? c.emailDomain : null, at, at),
    );
  }
  counts.contactPoints = cpIdByValue.size;
  for (const p of plans) {
    for (const c of p.contacts) c.cpId = cpIdByValue.get(`${c.kind}:${c.value}`)!;
    if (p.mode === "own")
      idStmts.push(
        deps.identity
          .prepare(
            `INSERT INTO organizations (id, name_en, name_normalized, domain, origin_source_id, origin_record_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT (origin_source_id, origin_record_key) DO UPDATE SET name_en = excluded.name_en, name_normalized = excluded.name_normalized, domain = excluded.domain, version = version + 1, updated_at = excluded.updated_at WHERE organizations.status = 'active'`,
          )
          .bind(p.orgId, p.d.name.slice(0, 300), p.d.nameNormalized || p.d.name.toLowerCase(), p.d.domain, src, p.staged.record_key, at, at),
      );
    const ownerRef = `local:${p.locId}`;
    for (const c of p.contacts)
      idStmts.push(
        deps.identity
          .prepare("INSERT INTO contact_links (contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, created_at) VALUES (?, 'location', ?, 'main', ?, ?, ?) ON CONFLICT DO NOTHING")
          .bind(c.cpId, ownerRef, src, p.staged.record_key, at),
      );
    idStmts.push(
      deps.identity
        .prepare("INSERT INTO entity_links (id, entity_type, entity_ref, source_id, source_record_key, method, confidence, reason, decided_by, decided_at) VALUES (?, 'location', ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
        .bind(await deterministicId("el", "location", src, p.staged.record_key), ownerRef, src, p.staged.record_key, p.mode === "own" ? "created" : "external_id", p.mode === "own" ? 1 : 0.95, p.linkReason ?? "New record from this source", deps.actor, at),
    );
  }
  if (idStmts.length) await deps.identity.batch(idStmts);

  // 3. Local DB (one atomic batch): drafts and children; linked records add provenance only.
  const { results: corr } = plans.length
    ? await deps.local.prepare("SELECT location_id, field FROM location_corrections WHERE location_id IN (SELECT value FROM json_each(?))").bind(j(plans.map((p) => p.locId))).all<{ location_id: string; field: string }>()
    : { results: [] };
  ctx.corrections = new Map();
  for (const c of corr) ctx.corrections.set(c.location_id, [...(ctx.corrections.get(c.location_id) ?? []), c.field]);
  const localStmts: DbStatement[] = [];
  await archiveHistory(deps, plans, src, batch.batch_id, rows[0].id, at);
  for (const p of plans) localStmts.push(...(await locationStatements(deps.local, p, src, batch, ctx, at, p.recordHash)));
  if (localStmts.length) await deps.local.batch(localStmts);
  counts.created = plans.filter((p) => p.mode === "own").length;
  counts.linkedExisting = plans.filter((p) => p.mode === "linked").length;

  // 4. Match candidates: signals for a person to review. Never merges anything.
  counts.candidates = await writeCandidates(deps, plans, conflicts, at);

  // 5. Checkpoint, with the chunk's counts (repeats are impossible once this commits).
  const merged = mergeCounts(JSON.parse(batch.counts) as BatchCounts, counts);
  await deps.local
    .prepare("UPDATE normalize_batches SET next_staged_id = ?, counts = ?, updated_at = ? WHERE batch_id = ? AND next_staged_id = ? AND status = 'running'")
    .bind(rows[rows.length - 1].id, j(merged), at, batchId, batch.next_staged_id)
    .run();
  return { done: false, processed: rows.length };
}

/**
 * Before a changed record's field history is replaced, the previous version goes to private R2
 * (one NDJSON object per chunk), so source history is kept without growing the database.
 */
async function archiveHistory(deps: NormalizeDeps, plans: Plan[], src: string, batchId: string, firstStagedId: number, at: string): Promise<void> {
  const keys = plans.filter((p) => p.existed).map((p) => [p.locId, src, p.staged.id]);
  if (!keys.length) return;
  const { results } = await deps.local
    .prepare(
      `SELECT * FROM location_provenance WHERE (location_id, source_id, staged_record_id) IN
         (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?))`,
    )
    .bind(j(keys))
    .all<Record<string, unknown>>();
  if (!results.length) return;
  await deps.history.put(`history/local/${src}/${batchId}/${firstStagedId}-${at.replace(/[:.]/g, "")}.ndjson`, results.map((r) => j({ archivedAt: at, ...r })).join("\n") + "\n");
}

function mergeCounts(a: BatchCounts, b: BatchCounts): BatchCounts {
  const out = { ...EMPTY, ...a, problems: { ...a.problems } };
  for (const k of Object.keys(EMPTY) as (keyof BatchCounts)[]) if (k !== "problems") (out[k] as number) = ((a[k] as number) ?? 0) + (b[k] as number);
  for (const [k, v] of Object.entries(b.problems)) out.problems[k] = (out.problems[k] ?? 0) + v;
  return out;
}

async function selectLocations(local: Db, column: "id", ids: string[]): Promise<Map<string, Existing>> {
  if (!ids.length) return new Map();
  const { results } = await local
    .prepare(`SELECT id, organization_id, name_normalized, publish_status, place_id, lat, lng, domain, record_hash FROM locations WHERE ${column} IN (SELECT value FROM json_each(?))`)
    .bind(j(ids))
    .all<Existing>();
  return new Map(results.map((r) => [r.id, r]));
}

type Ctx = Awaited<ReturnType<typeof loadContext>>;
async function loadContext(core: Db, sourceId: string, jobId: string) {
  const [geo, categories, stored, source, job] = await Promise.all([
    buildGeoIndex(core),
    buildCategoryIndex(core),
    storedClasses(core, sourceId),
    core.prepare("SELECT usage_permission FROM data_sources WHERE id = ?").bind(sourceId).first<{ usage_permission: string }>(),
    core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(jobId).first<{ mapping: string | null }>(),
  ]);
  const headerOf = new Map<string, string>();
  const mapping = job?.mapping ? (JSON.parse(job.mapping) as JobMapping) : null;
  for (const f of Object.values(mapping?.files ?? {})) for (const c of f.columns) if (c.action === "map" && !headerOf.has(c.target)) headerOf.set(c.target, c.header);
  const classOf = (header: string | null, target: string | null): FieldClass => (header && stored.get(header)) || suggestClass(header ?? "", target, source?.usage_permission ?? "pending");
  return { normalize: { geo, categories }, headerOf, classOf, corrections: new Map<string, string[]>() };
}

/** The value behind a provenance field name, for change detection (hashed, never stored twice). */
function valueOf(d: LocationDraft, field: string): unknown {
  if (field === "primary_category") return d.categories.find((c) => c.isPrimary)?.nodeId ?? null;
  if (field === "coordinates") return [d.lat, d.lng];
  if (field.startsWith("social.")) return d.socials.filter((s) => s.network === field.slice(7)).map((s) => s.url);
  if (field.startsWith("external_id.")) return d.externalIds.find((e) => e.system === field.slice(12))?.value ?? null;
  if (field.startsWith("attribute.")) return d.attributes.find((a) => a.key === field.slice(10))?.value ?? null;
  const key: Record<string, keyof LocationDraft> = { name: "name", emirate_code: "emirateCode", place_id: "placeId", website: "website", domain: "domain", hours: "hours", business_status: "businessStatus", address: "address" };
  return key[field] ? d[key[field]] : null;
}

async function locationStatements(local: Db, p: Plan, src: string, batch: BatchRow, ctx: Ctx, at: string, recordHash: string): Promise<DbStatement[]> {
  const { d, locId, staged } = p;
  const out: DbStatement[] = [];
  const own = p.mode === "own";
  if (own) {
    const hours = d.hours.length ? j(d.hours.map((h) => ({ d: h.weekday, o: h.opens, c: h.closes, h24: h.is24h ? 1 : 0, x: h.closed ? 1 : 0 }))) : null;
    const socials = d.socials.length ? j(d.socials.map((s) => ({ n: s.network, u: s.url, h: s.handle }))) : null;
    out.push(
      local
        .prepare(
          `INSERT INTO locations (id, organization_id, origin_source_id, origin_record_key, name, name_normalized, emirate_code, place_id, address, street, lat, lng, business_status, description, website, domain, hours, socials, record_hash, batch_id, rule_version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (origin_source_id, origin_record_key) DO UPDATE SET organization_id = excluded.organization_id, name = excluded.name, name_normalized = excluded.name_normalized, emirate_code = excluded.emirate_code, place_id = excluded.place_id,
             address = excluded.address, street = excluded.street, lat = excluded.lat, lng = excluded.lng, business_status = excluded.business_status, description = excluded.description, website = excluded.website, domain = excluded.domain,
             hours = excluded.hours, socials = excluded.socials, record_hash = excluded.record_hash, batch_id = excluded.batch_id, rule_version = excluded.rule_version, version = locations.version + 1, updated_at = excluded.updated_at
           WHERE locations.publish_status = 'draft'`,
        )
        .bind(locId, p.orgId, src, staged.record_key, d.name, d.nameNormalized || d.name.toLowerCase(), d.emirateCode, d.placeId, d.address, d.street, d.lat, d.lng, d.businessStatus, d.description, d.website, d.domain, hours, socials, recordHash, batch.batch_id, d.ruleVersion, at, at),
    );
    // Admin corrections win over source values (they survive every re-normalisation).
    if (ctx.corrections.has(locId))
      out.push(
        local
          .prepare(
            `UPDATE locations SET
               name = COALESCE((SELECT value FROM location_corrections WHERE location_id = ?1 AND field = 'name'), name),
               business_status = COALESCE((SELECT value FROM location_corrections WHERE location_id = ?1 AND field = 'business_status'), business_status),
               place_id = CASE WHEN EXISTS (SELECT 1 FROM location_corrections WHERE location_id = ?1 AND field = 'place_id') THEN (SELECT value FROM location_corrections WHERE location_id = ?1 AND field = 'place_id') ELSE place_id END,
               website = CASE WHEN EXISTS (SELECT 1 FROM location_corrections WHERE location_id = ?1 AND field = 'website') THEN (SELECT value FROM location_corrections WHERE location_id = ?1 AND field = 'website') ELSE website END
             WHERE id = ?1`,
          )
          .bind(locId),
      );
    // Children of a changed draft are replaced; new records have none, so nothing is deleted.
    if (p.existed) {
      out.push(local.prepare("DELETE FROM location_categories WHERE location_id = ?").bind(locId));
      out.push(local.prepare("DELETE FROM external_ids WHERE location_id = ?").bind(locId));
      out.push(local.prepare("DELETE FROM location_attributes WHERE location_id = ? AND source_id = ?").bind(locId, src));
    }
    for (const c of d.categories) out.push(local.prepare("INSERT INTO location_categories (location_id, node_id, is_primary, source_term) VALUES (?, ?, ?, ?)").bind(locId, c.nodeId, c.isPrimary ? 1 : 0, c.sourceTerm));
    // An identifier already held by another location stays there (that pair is a review item).
    for (const e of d.externalIds) out.push(local.prepare("INSERT INTO external_ids (system, value, location_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(e.system, e.value, locId));
    for (const a of d.attributes) out.push(local.prepare("INSERT INTO location_attributes (location_id, key, value, value_type, source_id) VALUES (?, ?, ?, ?, ?)").bind(locId, a.key, a.value, a.type, src));
  }
  // Field history: one row per business per source record. A linked record's values are kept as
  // alternatives (selected = 0): the existing value is never overwritten by the newest one.
  const fields: Record<string, { c: string | null; h: string; l: string; p: string; v: string }> = {};
  const add = (field: string, from: string | null, target: string | null, hash: string, verification: "unverified" | "format_valid") => {
    const header = target ? (ctx.headerOf.get(target) ?? null) : from;
    const cls = ctx.classOf(header, target);
    fields[field] = { c: header, h: hash, l: cls.licence, p: cls.privacy, v: verification };
  };
  for (const o of d.origins) {
    const isTarget = /^business\./.test(o.from);
    add(o.field, isTarget ? null : o.from, isTarget ? o.from : null, (await sha256Hex(j(valueOf(d, o.field)))).slice(0, 16), "unverified");
  }
  // Contact values: the contact point id stands in for the value (no readable or guessable hash).
  for (const c of p.contacts) add(`contact:${c.cpId}`, null, c.fields[0], c.cpId, "format_valid");
  out.push(
    local
      .prepare(
        `INSERT INTO location_provenance (location_id, source_id, staged_record_id, job_id, file_id, row_number, rule_version, observed_at, record_hash, selected, fields, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (location_id, source_id, staged_record_id) DO UPDATE SET job_id = excluded.job_id, file_id = excluded.file_id, row_number = excluded.row_number, rule_version = excluded.rule_version,
           observed_at = excluded.observed_at, record_hash = excluded.record_hash, selected = excluded.selected, fields = excluded.fields, updated_at = excluded.updated_at`,
      )
      .bind(locId, src, staged.id, batch.job_id, staged.file_id, staged.row_number, d.ruleVersion, staged.updated_at, recordHash, own ? 1 : 0, j(fields), at),
  );
  return out;
}

async function writeCandidates(deps: NormalizeDeps, plans: Plan[], conflicts: { a: string; b: string; signals: string[] }[], at: string): Promise<number> {
  const mine = new Map(plans.map((p) => [`local:${p.locId}`, p]));
  const pairs = new Map<string, { a: string; b: string; signals: Set<string> }>();
  const add = (x: string, y: string, signal: string) => {
    if (x === y) return;
    const [a, b] = x < y ? [x, y] : [y, x];
    const k = `${a}|${b}`;
    if (!pairs.has(k)) pairs.set(k, { a, b, signals: new Set() });
    pairs.get(k)!.signals.add(signal);
  };
  // Shared contact points (across every product that links them).
  const cpIds = [...new Set(plans.flatMap((p) => p.contacts.map((c) => c.cpId)))];
  if (cpIds.length) {
    const { results } = await deps.identity
      .prepare("SELECT l.contact_point_id, l.owner_ref, c.kind FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.contact_point_id IN (SELECT value FROM json_each(?)) AND l.owner_type = 'location'")
      .bind(j(cpIds))
      .all<{ contact_point_id: string; owner_ref: string; kind: string }>();
    const owners = new Map<string, { refs: string[]; kind: string }>();
    for (const r of results) {
      if (!owners.has(r.contact_point_id)) owners.set(r.contact_point_id, { refs: [], kind: r.kind });
      owners.get(r.contact_point_id)!.refs.push(r.owner_ref);
    }
    for (const { refs, kind } of owners.values()) for (const x of refs) if (mine.has(x)) for (const y of refs) add(x, y, `shared_${kind}`);
  }
  // Same domain or same normalised name (capped, so big chains don't create thousands of pairs).
  const own = plans.filter((p) => p.mode === "own");
  for (const [col, values, signal] of [
    ["domain", own.map((p) => p.d.domain).filter((v): v is string => !!v), "shared_domain"],
    ["name_normalized", own.map((p) => p.d.nameNormalized).filter(Boolean), "same_name"],
  ] as const) {
    if (!values.length) continue;
    const { results } = await deps.local.prepare(`SELECT id, ${col} AS v FROM locations WHERE ${col} IN (SELECT value FROM json_each(?)) AND publish_status <> 'withdrawn' LIMIT 5000`).bind(j([...new Set(values)])).all<{ id: string; v: string }>();
    const by = new Map<string, string[]>();
    for (const r of results) by.set(r.v, [...(by.get(r.v) ?? []), `local:${r.id}`]);
    for (const p of own) {
      const v = col === "domain" ? p.d.domain : p.d.nameNormalized;
      for (const y of (v && by.get(v)?.slice(0, 11)) || []) add(`local:${p.locId}`, y, signal);
    }
  }
  for (const c of conflicts) for (const s of c.signals) add(c.a, c.b, s);
  if (!pairs.size) return 0;

  // Describe each pair with place and distance (never with the shared value itself).
  const refs = [...new Set([...pairs.values()].flatMap((p) => [p.a, p.b]))].map((r) => r.slice(6));
  const locs = await selectLocations(deps.local, "id", refs);
  const stmts: DbStatement[] = [];
  for (const { a, b, signals } of pairs.values()) {
    const la = locs.get(a.slice(6));
    const lb = locs.get(b.slice(6));
    if (!la || !lb) continue;
    const nameSim = similarity(la.name_normalized, lb.name_normalized);
    const metres = la.lat !== null && lb.lat !== null && la.lng !== null && lb.lng !== null ? distance(la.lat, la.lng, lb.lat, lb.lng) : null;
    const samePlace = (la.place_id && la.place_id === lb.place_id) || (metres !== null && metres <= 150);
    const sig = [...signals, `name_similarity:${nameSim.toFixed(2)}`, ...(metres !== null ? [`distance_m:${Math.round(metres)}`] : []), ...(samePlace ? ["same_place"] : [])];
    const conflict = signals.has("different_name") || ([...signals].some((s) => s.startsWith("shared_")) && nameSim < 0.5);
    const kind = conflict ? "conflicting_identity" : nameSim >= 0.85 && samePlace ? "possible_duplicate" : "possible_branch";
    const confidence = Math.min(0.95, (signals.has("same_name") ? 0.35 : 0) + (signals.has("shared_phone") || signals.has("shared_whatsapp") ? 0.25 : 0) + (signals.has("shared_email") ? 0.25 : 0) + (signals.has("shared_domain") ? 0.2 : 0) + (samePlace ? 0.2 : 0) + nameSim * 0.2);
    stmts.push(
      deps.identity
        .prepare("INSERT INTO match_candidates (id, kind, entity_type, a_ref, b_ref, signals, confidence, created_at) VALUES (?, ?, 'location', ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
        .bind(await deterministicId("mc", kind, a, b), kind, a, b, j(sig), Number(confidence.toFixed(2)), at),
    );
  }
  if (stmts.length) await deps.identity.batch(stmts);
  return stmts.length;
}

function distance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Marks the batch normalised and stores matching counts in both databases (used by reconciliation). */
async function finishNormalize(deps: NormalizeDeps, batch: BatchRow, at: string): Promise<void> {
  const loc = await deps.local.prepare("SELECT COUNT(*) AS n FROM locations WHERE batch_id = ?").bind(batch.batch_id).first<{ n: number }>();
  const cps = await deps.identity
    .prepare("SELECT COUNT(DISTINCT contact_point_id) AS n FROM contact_links WHERE source_id = ? AND owner_type = 'location'")
    .bind(batch.source_id)
    .first<{ n: number }>();
  await deps.identity
    .prepare(
      `INSERT INTO identity_batches (batch_id, source_id, job_id, records, organizations, contact_points, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (batch_id) DO UPDATE SET records = excluded.records, organizations = excluded.organizations, contact_points = excluded.contact_points, updated_at = excluded.updated_at`,
    )
    .bind(batch.batch_id, batch.source_id, batch.job_id, loc?.n ?? 0, loc?.n ?? 0, cps?.n ?? 0, at)
    .run();
  const r = await deps.local.prepare("UPDATE normalize_batches SET status = 'normalized', updated_at = ? WHERE batch_id = ? AND status = 'running'").bind(at, batch.batch_id).run();
  if ((r.meta?.changes ?? 0) > 0) await auditStatement(deps.core, { actor: deps.actor, action: "datamgmt.normalize_completed", targetType: "import_job", targetId: batch.job_id, detail: { batchId: batch.batch_id, counts: JSON.parse(batch.counts) } }, at).run();
}
