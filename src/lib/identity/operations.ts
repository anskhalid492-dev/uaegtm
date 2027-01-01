// Background checks across the identity and Local Business databases (Phase 3.1, ADR-0009 §3).
// D1 has no cross-database transactions, so these jobs find and repair what a lost write, a restore
// or a later removal request leaves behind. All are paged, idempotent, and record a summary with
// counts and ids only (operation_runs). They run nightly and on demand from Admin → Data overview.
//
//   reconcile     product rows ↔ identity rows: missing / merged organisations, dangling links,
//                 per-batch counts. Missing organisations hide the record from search until fixed.
//   privacySweep  applies suppressions to data that already exists: erases suppressed contact
//                 values (decrypted in memory to compare, never stored) and withdraws suppressed
//                 source records. Fails closed if the suppression list can't be read.
//   retention     deletes drafts of failed/cancelled normalisations after RETENTION_DAYS, removes staged
//                 copies of published batches once a clean reconciliation ran after publishing, and erases contact
//                 values no longer linked to anything.

import type { Db } from "@/lib/db/types";
import { checkSubjects, type PrivacyCtx, type Subject } from "@/lib/privacy/suppression";
import { decryptValue, type ContactKeys, type ContactKind } from "./crypto";
import { hideStatement, removeStatements, versionBump } from "@/lib/search/local-index";
import { sourceRefForms } from "@/lib/sources/key";
import { deterministicId } from "./ids";

export const RETENTION_DAYS = 30;
const PAGE = 200;
const j = (v: unknown) => JSON.stringify(v);
type Kind = "reconcile" | "privacy_sweep" | "retention";
export type RunSummary = Record<string, number | string[]>;

export async function recordRun<T extends RunSummary>(local: Db, kind: Kind, actor: string, now: () => Date, work: () => Promise<{ summary: T; issues: boolean }>): Promise<T & { status: string }> {
  const id = crypto.randomUUID();
  await local.prepare("INSERT INTO operation_runs (id, kind, started_at, status, actor) VALUES (?, ?, ?, 'running', ?)").bind(id, kind, now().toISOString(), actor).run();
  try {
    const { summary, issues } = await work();
    const status = issues ? "issues" : "ok";
    await local.prepare("UPDATE operation_runs SET finished_at = ?, status = ?, summary = ? WHERE id = ?").bind(now().toISOString(), status, j(summary), id).run();
    return { ...summary, status };
  } catch (e) {
    await local.prepare("UPDATE operation_runs SET finished_at = ?, status = 'failed', summary = ? WHERE id = ?").bind(now().toISOString(), j({ error: e instanceof Error ? e.message.slice(0, 300) : "failed" }), id).run();
    throw e;
  }
}

export async function lastRuns(local: Db): Promise<{ kind: Kind; started_at: string; finished_at: string | null; status: string; summary: RunSummary; actor: string }[]> {
  const { results } = await local
    .prepare("SELECT r.kind, r.started_at, r.finished_at, r.status, r.summary, r.actor FROM operation_runs r WHERE r.started_at = (SELECT MAX(started_at) FROM operation_runs x WHERE x.kind = r.kind)")
    .all<{ kind: Kind; started_at: string; finished_at: string | null; status: string; summary: string; actor: string }>();
  return results.map((r) => ({ ...r, summary: JSON.parse(r.summary) as RunSummary }));
}

/** archive: private R2 (FILES) for decided review items that no longer need to be in D1. */
type Deps = { local: Db; identity: Db; now?: () => Date; archive?: { put(key: string, value: string): Promise<unknown> } };

type ReconcileSummary = { locations: number; missingOrganizations: number; repointedMerged: number; hiddenFromSearch: number; danglingContactLinks: number; danglingEntityLinks: number; batchMismatches: number; examples: string[] };
/** Where a reconciliation is: JSON, so it can travel between Workflow steps (C-161). */
export type ReconcileCursor = { runId: string; phase: "locations" | "contact_links" | "entity_links" | "batches"; after: string; s: ReconcileSummary };

// Identity links to Local Business records: an index range on the ref column (never LIKE, C-153).
const LINK_SCANS = { contact_links: ["owner_ref", "danglingContactLinks"], entity_links: ["entity_ref", "danglingEntityLinks"] } as const;
const LOCAL_FROM = "local:";
const LOCAL_TO = "local;"; // ";" sorts right after ":", so [from, to) holds exactly the "local:" refs.

/** Starts a reconciliation run (recorded as running until reconcileEnd or reconcileFail). */
export async function reconcileBegin(local: Db, actor: string, now: () => Date = () => new Date()): Promise<ReconcileCursor> {
  const runId = crypto.randomUUID();
  await local.prepare("INSERT INTO operation_runs (id, kind, started_at, status, actor) VALUES (?, 'reconcile', ?, 'running', ?)").bind(runId, now().toISOString(), actor).run();
  return { runId, phase: "locations", after: "", s: { locations: 0, missingOrganizations: 0, repointedMerged: 0, hiddenFromSearch: 0, danglingContactLinks: 0, danglingEntityLinks: 0, batchMismatches: 0, examples: [] } };
}

/**
 * One slice of a reconciliation: pages until the time budget is used (C-161: with ~100k businesses
 * the whole check came close to the Workflow step timeout). Every page is complete on its own and
 * its repairs are idempotent, so a repeated slice after a crash only re-checks.
 */
export async function reconcileStep(deps: Deps, cursor: ReconcileCursor, budgetMs = 240_000): Promise<{ cursor: ReconcileCursor; done: boolean }> {
  const now = deps.now ?? (() => new Date());
  const started = Date.now();
  const c: ReconcileCursor = { ...cursor, s: { ...cursor.s, examples: [...cursor.s.examples] } };
  const s = c.s;
  // At least one page per slice, so a reconciliation always moves forward.
  for (let first = true; first || Date.now() - started < budgetMs; first = false) {
    if (c.phase === "locations") {
      // Product → identity: every location's organisation must exist (merged ones are followed).
      const { results: locs } = await deps.local.prepare("SELECT id, organization_id FROM locations WHERE id > ? ORDER BY id LIMIT ?").bind(c.after, PAGE).all<{ id: string; organization_id: string | null }>();
      if (!locs.length) {
        c.phase = "contact_links";
        c.after = "";
        continue;
      }
      c.after = locs[locs.length - 1].id;
      s.locations += locs.length;
      const orgIds = [...new Set(locs.map((l) => l.organization_id).filter((x): x is string => !!x))];
      const { results: orgs } = await deps.identity.prepare("SELECT id, status, merged_into FROM organizations WHERE id IN (SELECT value FROM json_each(?))").bind(j(orgIds)).all<{ id: string; status: string; merged_into: string | null }>();
      const byId = new Map(orgs.map((o) => [o.id, o]));
      for (const l of locs) {
        if (!l.organization_id) continue;
        const o = byId.get(l.organization_id);
        if (!o) {
          s.missingOrganizations++;
          if (s.examples.length < 20) s.examples.push(`location ${l.id}: organisation ${l.organization_id} missing`);
          const [r] = await deps.local.batch([hideStatement(deps.local, l.id, now().toISOString()), versionBump(deps.local)]);
          s.hiddenFromSearch += r.meta?.changes ?? 0;
        } else if (o.status === "merged" && o.merged_into) {
          await deps.local.prepare("UPDATE locations SET organization_id = ?, version = version + 1 WHERE id = ? AND organization_id = ?").bind(o.merged_into, l.id, l.organization_id).run();
          s.repointedMerged++;
        }
      }
      continue;
    }
    if (c.phase === "contact_links" || c.phase === "entity_links") {
      // Identity → product: links to locations that no longer exist (e.g. after restoring the local DB).
      const table = c.phase;
      const [col, key] = LINK_SCANS[table];
      const { results: refs } = await deps.identity
        .prepare(`SELECT DISTINCT ${col} AS ref FROM ${table} WHERE ${col} > ? AND ${col} < ? ORDER BY ${col} LIMIT ?`)
        .bind(c.after > LOCAL_FROM ? c.after : LOCAL_FROM, LOCAL_TO, PAGE)
        .all<{ ref: string }>();
      if (!refs.length) {
        c.phase = table === "contact_links" ? "entity_links" : "batches";
        c.after = "";
        continue;
      }
      c.after = refs[refs.length - 1].ref;
      const { results: found } = await deps.local.prepare("SELECT id FROM locations WHERE id IN (SELECT value FROM json_each(?))").bind(j(refs.map((r) => r.ref.slice(LOCAL_FROM.length)))).all<{ id: string }>();
      const have = new Set(found.map((f) => `${LOCAL_FROM}${f.id}`));
      for (const r of refs)
        if (!have.has(r.ref)) {
          s[key]++;
          if (s.examples.length < 20) s.examples.push(`${table}: ${r.ref} has no location`);
        }
      continue;
    }
    // Per batch: what each database says it received (one pass; batches are few).
    const { results: batches } = await deps.local.prepare("SELECT batch_id, (SELECT COUNT(*) FROM locations l WHERE l.batch_id = b.batch_id) AS n FROM normalize_batches b WHERE status IN ('normalized','published')").all<{ batch_id: string; n: number }>();
    if (batches.length) {
      const { results: ib } = await deps.identity.prepare("SELECT batch_id, records FROM identity_batches WHERE batch_id IN (SELECT value FROM json_each(?))").bind(j(batches.map((b) => b.batch_id))).all<{ batch_id: string; records: number }>();
      const rec = new Map(ib.map((x) => [x.batch_id, x.records]));
      for (const b of batches)
        if (rec.get(b.batch_id) !== b.n) {
          s.batchMismatches++;
          if (s.examples.length < 20) s.examples.push(`batch ${b.batch_id}: local ${b.n}, identity ${rec.get(b.batch_id) ?? "missing"}`);
        }
    }
    return { cursor: c, done: true };
  }
  return { cursor: c, done: false };
}

export async function reconcileEnd(local: Db, cursor: ReconcileCursor, now: () => Date = () => new Date()) {
  const s = cursor.s;
  const status = s.missingOrganizations + s.danglingContactLinks + s.danglingEntityLinks + s.batchMismatches > 0 ? "issues" : "ok";
  await local.prepare("UPDATE operation_runs SET finished_at = ?, status = ?, summary = ? WHERE id = ? AND status = 'running'").bind(now().toISOString(), status, j(s), cursor.runId).run();
  return { ...s, status };
}

export async function reconcileFail(local: Db, runId: string, error: string, now: () => Date = () => new Date()) {
  await local.prepare("UPDATE operation_runs SET finished_at = ?, status = 'failed', summary = ? WHERE id = ? AND status = 'running'").bind(now().toISOString(), j({ error: error.slice(0, 300) }), runId).run();
}

/** The whole reconciliation in one call (tests, small databases). The Workflow runs it slice by slice. */
export async function reconcile(deps: Deps, actor: string) {
  const now = deps.now ?? (() => new Date());
  let cursor = await reconcileBegin(deps.local, actor, now);
  try {
    for (;;) {
      const r = await reconcileStep(deps, cursor);
      cursor = r.cursor;
      if (r.done) break;
    }
  } catch (e) {
    await reconcileFail(deps.local, cursor.runId, e instanceof Error ? e.message : "failed", now);
    throw e;
  }
  return reconcileEnd(deps.local, cursor, now);
}

async function eraseContactPoints(identity: Db, ids: string[], reason: "suppressed" | "retention" | "admin", at: string): Promise<number> {
  if (!ids.length) return 0;
  const res = await identity.batch(
    ids.flatMap((id) => [
      identity.prepare("UPDATE contact_points SET value_enc = '', updated_at = ? WHERE id = ? AND value_enc <> ''").bind(at, id),
      identity.prepare("INSERT INTO contact_point_erasures (contact_point_id, erased_at, reason) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(id, at, reason),
    ]),
  );
  return res.filter((_, i) => i % 2 === 0).reduce((n, r) => n + (r.meta?.changes ?? 0), 0);
}

type SweepSummary = { contactPointsChecked: number; contactPointsErased: number; locationsChecked: number; locationsWithdrawn: number; linksRemoved: number };
/** Where a privacy sweep is: JSON, so it can travel between Workflow steps. */
export type SweepCursor = { runId: string; phase: "points" | "locations"; after: string; s: SweepSummary };
type SweepDeps = Deps & { contactKeys: ContactKeys; privacy: PrivacyCtx };

/** Starts a privacy sweep run (recorded as running until privacySweepEnd or privacySweepFail). */
export async function privacySweepBegin(local: Db, actor: string, now: () => Date = () => new Date()): Promise<SweepCursor> {
  const runId = crypto.randomUUID();
  await local.prepare("INSERT INTO operation_runs (id, kind, started_at, status, actor) VALUES (?, 'privacy_sweep', ?, 'running', ?)").bind(runId, now().toISOString(), actor).run();
  return { runId, phase: "points", after: "", s: { contactPointsChecked: 0, contactPointsErased: 0, locationsChecked: 0, locationsWithdrawn: 0, linksRemoved: 0 } };
}

/**
 * One slice of a privacy sweep: pages until the time budget is used (C-157 follow-up: the whole
 * sweep no longer fits one Workflow step). Each page is complete on its own, so a repeated slice
 * after a crash only re-checks values; erasing and withdrawing are idempotent.
 */
export async function privacySweepStep(deps: SweepDeps, cursor: SweepCursor, budgetMs = 240_000): Promise<{ cursor: SweepCursor; done: boolean }> {
  const now = deps.now ?? (() => new Date());
  const started = Date.now();
  const c: SweepCursor = { ...cursor, s: { ...cursor.s } };
  // At least one page per slice, so a sweep always moves forward.
  for (let first = true; first || Date.now() - started < budgetMs; first = false) {
    if (c.phase === "points") {
      // 1. Contact values. A suppression is keyed by a hash of the value, so each value is decrypted in
      //    memory to ask the suppression service (batched per page). checkSubjects fails closed.
      const { results } = await deps.identity
        .prepare("SELECT id, kind, value_enc, enc_key_version FROM contact_points WHERE id > ? AND value_enc <> '' ORDER BY id LIMIT ?")
        .bind(c.after, PAGE)
        .all<{ id: string; kind: ContactKind; value_enc: string; enc_key_version: number }>();
      if (!results.length) {
        c.phase = "locations";
        c.after = "";
        continue;
      }
      c.after = results[results.length - 1].id;
      const subjects = new Map<string, Subject>();
      for (const r of results) subjects.set(r.id, { identifiers: [{ kind: r.kind === "email" ? "email" : "phone", value: await decryptValue(deps.contactKeys, r.kind, r.value_enc, r.enc_key_version) }] });
      c.s.contactPointsChecked += results.length;
      const blocked = await checkSubjects(deps.privacy, subjects);
      c.s.contactPointsErased += await eraseContactPoints(deps.identity, [...blocked].filter(([, b]) => b === "all").map(([id]) => id), "suppressed", now().toISOString());
      continue;
    }
    // 2. Whole source records: withdrawn, hidden from search, and unlinked from their contact points.
    const { results } = await deps.local
      .prepare("SELECT id, origin_source_id, origin_record_key FROM locations WHERE id > ? AND publish_status <> 'withdrawn' ORDER BY id LIMIT ?")
      .bind(c.after, PAGE)
      .all<{ id: string; origin_source_id: string; origin_record_key: string }>();
    if (!results.length) return { cursor: c, done: true };
    c.after = results[results.length - 1].id;
    c.s.locationsChecked += results.length;
    // Rows store the compact source key; the suppression registry holds full source ids.
    const refs = await sourceRefForms(deps.privacy.core, results.map((l) => `${l.origin_source_id}:${l.origin_record_key}`));
    const blocked = await checkSubjects(deps.privacy, new Map(results.map((l, i) => [l.id, { sourceRecords: refs[i] }])));
    const ids = [...blocked].filter(([, b]) => b === "all").map(([id]) => id);
    if (!ids.length) continue;
    const at = now().toISOString();
    await deps.local.batch([...ids.flatMap((id) => [deps.local.prepare("UPDATE locations SET publish_status = 'withdrawn', version = version + 1, updated_at = ? WHERE id = ?").bind(at, id), hideStatement(deps.local, id, at)]), versionBump(deps.local)]);
    const r = await deps.identity.prepare("DELETE FROM contact_links WHERE owner_ref IN (SELECT value FROM json_each(?))").bind(j(ids.map((i) => `local:${i}`))).run();
    c.s.locationsWithdrawn += ids.length;
    c.s.linksRemoved += r.meta?.changes ?? 0;
  }
  return { cursor: c, done: false };
}

export async function privacySweepEnd(local: Db, cursor: SweepCursor, now: () => Date = () => new Date()) {
  await local.prepare("UPDATE operation_runs SET finished_at = ?, status = 'ok', summary = ? WHERE id = ? AND status = 'running'").bind(now().toISOString(), j(cursor.s), cursor.runId).run();
  return { ...cursor.s, status: "ok" };
}

export async function privacySweepFail(local: Db, runId: string, error: string, now: () => Date = () => new Date()) {
  await local.prepare("UPDATE operation_runs SET finished_at = ?, status = 'failed', summary = ? WHERE id = ? AND status = 'running'").bind(now().toISOString(), j({ error: error.slice(0, 300) }), runId).run();
}

/** The whole sweep in one call (tests, small databases). The Workflow runs it slice by slice. */
export async function privacySweep(deps: SweepDeps, actor: string) {
  const now = deps.now ?? (() => new Date());
  let cursor = await privacySweepBegin(deps.local, actor, now);
  try {
    for (;;) {
      const r = await privacySweepStep(deps, cursor);
      cursor = r.cursor;
      if (r.done) break;
    }
  } catch (e) {
    await privacySweepFail(deps.local, cursor.runId, e instanceof Error ? e.message : "failed", now);
    throw e;
  }
  return privacySweepEnd(deps.local, cursor, now);
}

export async function retention(deps: Deps, actor: string) {
  const now = deps.now ?? (() => new Date());
  return recordRun(deps.local, "retention", actor, now, async () => {
    const s = { draftsDeleted: 0, unlinkedContactValuesErased: 0, stagedCopiesRemoved: 0, closedPairsArchived: 0 };
    const cutoff = new Date(now().getTime() - RETENTION_DAYS * 86400_000).toISOString();
    // Drafts left by failed or cancelled normalisations: never published, safe to remove.
    for (;;) {
      const { results } = await deps.local
        .prepare("SELECT l.id FROM locations l JOIN normalize_batches b ON b.batch_id = l.batch_id WHERE l.publish_status = 'draft' AND b.status IN ('failed','cancelled') AND b.updated_at < ? LIMIT ?")
        .bind(cutoff, PAGE)
        .all<{ id: string }>();
      if (!results.length) break;
      const ids = j(results.map((r) => r.id));
      const at = now().toISOString();
      // Review groups the drafts belong to: group ids are derived from the shared value (name,
      // domain, contact point), so membership rows are found by primary key, without an index.
      const { results: keys } = await deps.local.prepare("SELECT id, name_normalized, domain FROM locations WHERE id IN (SELECT value FROM json_each(?))").bind(ids).all<{ id: string; name_normalized: string; domain: string | null }>();
      const { results: cps } = await deps.identity
        .prepare("SELECT l.owner_ref, l.contact_point_id, c.kind FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref IN (SELECT 'local:' || value FROM json_each(?))")
        .bind(ids)
        .all<{ owner_ref: string; contact_point_id: string; kind: string }>();
      const memberships = await Promise.all([
        ...keys.flatMap((k) => [
          deterministicId("mg", "location", "same_name", k.name_normalized).then((g) => [g, `local:${k.id}`]),
          ...(k.domain ? [deterministicId("mg", "location", "shared_domain", k.domain).then((g) => [g, `local:${k.id}`])] : []),
        ]),
        ...cps.map((c) => deterministicId("mg", "location", `shared_${c.kind}`, c.contact_point_id).then((g) => [g, c.owner_ref])),
      ]);
      await deps.identity.batch([
        deps.identity.prepare("DELETE FROM contact_links WHERE owner_ref IN (SELECT 'local:' || value FROM json_each(?))").bind(ids),
        deps.identity.prepare("UPDATE entity_links SET unlinked_at = ?, unlinked_by = 'retention', unlink_reason = 'Draft from a failed or cancelled normalisation' WHERE entity_ref IN (SELECT 'local:' || value FROM json_each(?)) AND unlinked_at IS NULL").bind(at, ids),
        // The drafts leave their review groups (counts follow).
        deps.identity
          .prepare("DELETE FROM match_group_members WHERE (group_id, ref) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?))")
          .bind(j(memberships)),
        deps.identity
          .prepare("UPDATE match_groups SET members = (SELECT COUNT(*) FROM match_group_members m WHERE m.group_id = match_groups.id), updated_at = ? WHERE id IN (SELECT DISTINCT json_extract(value, '$[0]') FROM json_each(?))")
          .bind(at, j(memberships)),
      ]);
      await deps.local.batch([
        ...removeStatements(deps.local, ids),
        ...["location_categories", "external_ids", "location_attributes", "location_signals", "location_provenance", "location_corrections", "location_source_rows"].map((t) => deps.local.prepare(`DELETE FROM ${t} WHERE location_id IN (SELECT value FROM json_each(?))`).bind(ids)),
        deps.local.prepare("DELETE FROM locations WHERE id IN (SELECT value FROM json_each(?)) AND publish_status = 'draft'").bind(ids),
        versionBump(deps.local),
      ]);
      s.draftsDeleted += results.length;
    }
    // Staged copies of published records: removed as soon as a clean reconciliation ran after the
    // batch was published (storage plan A, C-51: no 30-day wait; they were 4.1 KB per business). The
    // original file stays unchanged in private R2 and field history keeps file and row, so the source
    // row can always be traced and re-imported. A re-import of the same file stages them again.
    const verified = await deps.local.prepare("SELECT MAX(started_at) AS at FROM operation_runs WHERE kind = 'reconcile' AND status = 'ok'").first<{ at: string | null }>();
    if (verified?.at)
      for (;;) {
        const { results } = await deps.local
          .prepare(
            `SELECT s.id FROM staged_records s JOIN normalize_batches b ON b.job_id = s.job_id
             WHERE b.status = 'published' AND b.updated_at < ? LIMIT ?`,
          )
          .bind(verified.at, PAGE)
          .all<{ id: number }>();
        if (!results.length) break;
        const r = await deps.local.prepare("DELETE FROM staged_records WHERE id IN (SELECT value FROM json_each(?))").bind(j(results.map((x) => x.id))).run();
        s.stagedCopiesRemoved += r.meta?.changes ?? 0;
      }
    // Pairs decided "not related" more than RETENTION_DAYS ago change nothing any more: they move to
    // private R2 (one NDJSON object per page) and leave D1. Branch and duplicate decisions stay, so
    // they can be undone. Nothing is deleted before the archive copy is written.
    if (deps.archive)
      for (;;) {
        const { results } = await deps.identity
          .prepare("SELECT * FROM match_candidates WHERE status = 'rejected' AND decided_at < ? ORDER BY decided_at, id LIMIT ?")
          .bind(cutoff, PAGE)
          .all<Record<string, unknown> & { id: string }>();
        if (!results.length) break;
        await deps.archive.put(`history/identity/match-candidates/${now().toISOString().replace(/[:.]/g, "")}-${results[0].id}.ndjson`, results.map((r) => j(r)).join("\n") + "\n");
        const r = await deps.identity.prepare("DELETE FROM match_candidates WHERE id IN (SELECT value FROM json_each(?)) AND status = 'rejected'").bind(j(results.map((x) => x.id))).run();
        s.closedPairsArchived += r.meta?.changes ?? 0;
      }
    // Contact values that nothing links to any more are erased (the row and its history stay).
    for (;;) {
      const { results } = await deps.identity
        .prepare("SELECT c.id FROM contact_points c WHERE c.value_enc <> '' AND c.updated_at < ? AND NOT EXISTS (SELECT 1 FROM contact_links l WHERE l.contact_point_id = c.id) LIMIT ?")
        .bind(cutoff, PAGE)
        .all<{ id: string }>();
      if (!results.length) break;
      s.unlinkedContactValuesErased += await eraseContactPoints(deps.identity, results.map((r) => r.id), "retention", now().toISOString());
    }
    return { summary: s, issues: false };
  });
}
