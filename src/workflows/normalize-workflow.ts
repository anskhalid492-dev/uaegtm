// Cloudflare Workflow running the Normalise step of an import in chunks (ADR-0009 §3).
// Each chunk is a durable step; a chunk retried after a failure repeats harmlessly (deterministic
// ids, idempotent writes) and the checkpoint makes an interrupted run resume where it stopped.
// Bound as NORMALIZE_WORKFLOW on staging and previews only until Phase 3 reaches production.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { Db } from "../lib/db/types";
import { loadContactKeys } from "../lib/identity/crypto";
import { refreshCounts } from "../lib/search/local-counts";
import { privacySweepBegin, privacySweepEnd, privacySweepFail, privacySweepStep, reconcileBegin, reconcileEnd, reconcileFail, reconcileStep, retention, type ReconcileCursor, type SweepCursor } from "../lib/identity/operations";
import { b2bPrivacySweep, b2bReconcile, b2bRetention } from "../lib/b2b/operations";
import { normalizeB2BChunk } from "../lib/normalize/b2b-batch";
import { finishB2BPublish, publishB2BChunk } from "../lib/normalize/b2b-publish";
import { failNormalize, normalizeChunk, type HistoryStore } from "../lib/normalize/batch";
import type { JournalStore } from "../lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "../lib/privacy/keys";
import { yieldToSearch, type PressureKv } from "../lib/search/pressure";
import { sourceReadBegin, sourceReadCleanup, sourceReadStep, type SourceReadCursor } from "../lib/normalize/source-read";
import type { PipelineBucket } from "../lib/imports/pipeline";
import { auditStatement } from "../lib/audit/log";

type Env = { DB: Db; LOCAL_DB: Db; B2B_DB: Db; IDENTITY_DB?: Db; FILES: JournalStore; KV?: PressureKv } & PrivacyKeyEnv;
// A normalisation run, or the identity checks (nightly and on demand): privacy sweep, retention, reconciliation.
// …or publishing a normalised B2B batch in chunks (readiness is checked by the route before it starts).
type Params =
  | { batchId: string; actor: string; product?: "local" | "b2b" }
  | { kind: "maintenance"; actor: string }
  | { kind: "publish_b2b"; batchId: string; actor: string; preview: boolean }
  | { kind: "local_counts"; actor: string }
  | { kind: "source_read"; actor: string; jobIds?: string[] };

/**
 * Records per step. Each chunk costs a fixed number of round trips whatever its size (bulk writes,
 * C-53 §4), so larger chunks are faster; 250 keeps a step well inside 30 s of CPU and 1 MiB of result,
 * and 1.5M records stay far below the 10,000-steps-per-instance limit (6,000 chunks + pauses).
 */
const CHUNK_SIZE = 250;
const CHUNK_STEP = { retries: { limit: 5, delay: "10 seconds", backoff: "exponential" }, timeout: "10 minutes" } as const;

/**
 * Recomputes the exact Local Business counts. A publish or withdrawal during the pass marks the result
 * unusable (search then falls back to a labelled estimate), so it tries again a few times.
 */
async function refreshLocalCounts(step: WorkflowStep, local: Db) {
  for (let i = 0; i < 3; i++) {
    const r = await step.do(`local counts ${i}`, CHUNK_STEP, () => refreshCounts(local).then((x) => x.status, () => "failed"));
    if (r !== "changed_meanwhile") return;
    await step.sleep(`local counts wait ${i}`, "1 minute");
  }
}

export class NormalizeWorkflow extends WorkflowEntrypoint<Env, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const env = this.env;
    const p = event.payload;
    const actor = p.actor;
    // Exact Local Business search counts (local/0007): recomputed after a publish; touches no personal data.
    if ("kind" in p && p.kind === "local_counts") {
      await refreshLocalCounts(step, env.LOCAL_DB);
      return;
    }
    // Source read (C-164): the original files again, for every column, categories and email types.
    if ("kind" in p && p.kind === "source_read") {
      if (!env.IDENTITY_DB) return;
      const rd = { core: env.DB, local: env.LOCAL_DB, identity: env.IDENTITY_DB, bucket: env.FILES as unknown as PipelineBucket };
      const jobIds = p.jobIds;
      await step.do("source read cleanup", CHUNK_STEP, () => sourceReadCleanup(rd));
      let cur: SourceReadCursor = await step.do("source read begin", () => sourceReadBegin(env.DB, { jobIds }));
      for (let i = 0; ; i++) {
        const r = await step.do(`source read ${i}`, CHUNK_STEP, () => sourceReadStep(rd, cur));
        cur = r.cursor;
        if (r.done) break;
        if (i % 3 === 2) await yieldToSearch(step, env.KV, `source read ${i}`);
      }
      const summary = { jobs: cur.jobs.length, written: cur.written, stopped: cur.stopped ?? null, ...cur.stats };
      await step.do("source read audit", () => auditStatement(env.DB, { actor, action: "datamgmt.source_read", targetType: "local", targetId: "source_read", detail: summary }).run().then(() => true));
      await refreshLocalCounts(step, env.LOCAL_DB);
      return;
    }
    // Fail closed: no identity database, suppression keys or contact keys = nothing is written.
    const [privacyKeys, contactKeys] = await Promise.all([loadPrivacyKeys(env), loadContactKeys(env)]);
    const missing = !env.IDENTITY_DB ? "the identity database isn't bound here" : !privacyKeys.ok ? privacyKeys.reason : !contactKeys.ok ? contactKeys.reason : null;
    if (missing || !env.IDENTITY_DB || !privacyKeys.ok || !contactKeys.ok) {
      if ("batchId" in p && !("kind" in p)) await step.do("fail", () => failNormalize(p.product === "b2b" ? env.B2B_DB : env.LOCAL_DB, p.batchId, `Not started: ${missing}. Nothing was written.`));
      else console.error("identity checks not started", { reason: missing });
      return;
    }
    const deps = { core: env.DB, local: env.LOCAL_DB, identity: env.IDENTITY_DB, contactKeys: contactKeys.keys, privacy: { core: env.DB, keys: privacyKeys.keys, journal: env.FILES }, history: env.FILES as unknown as HistoryStore, actor };
    if ("kind" in p && p.kind === "publish_b2b") {
      const pub = { core: env.DB, b2b: env.B2B_DB, identity: env.IDENTITY_DB, privacy: deps.privacy };
      const totals = { people: 0, companies: 0, excluded: 0 };
      for (let i = 0, after = ""; ; i++) {
        const r = await step.do(`publish ${i}`, CHUNK_STEP, () => publishB2BChunk(pub, p.batchId, after));
        totals.people += r.people;
        totals.companies += r.companies;
        totals.excluded += r.excluded;
        if (r.done) break;
        after = r.after;
        if (i % 5 === 4) await yieldToSearch(step, env.KV, `publish ${i}`);
      }
      await step.do("publish finish", () => finishB2BPublish(pub, p.batchId, actor, p.preview, totals));
      return;
    }
    if (!("batchId" in p)) {
      // Each check records its own result (operation_runs); a failing check doesn't stop the others.
      const ops = { local: env.LOCAL_DB, identity: env.IDENTITY_DB };
      // The sweep runs slice by slice (each step well inside the step timeout), so it scales with the data.
      const sweepDeps = { ...ops, contactKeys: deps.contactKeys, privacy: deps.privacy };
      let sweep: SweepCursor = await step.do("privacy sweep begin", () => privacySweepBegin(env.LOCAL_DB, actor));
      try {
        for (let i = 0; ; i++) {
          const r = await step.do(`privacy sweep ${i}`, CHUNK_STEP, () => privacySweepStep(sweepDeps, sweep));
          sweep = r.cursor;
          if (r.done) break;
        }
        await step.do("privacy sweep end", () => privacySweepEnd(env.LOCAL_DB, sweep).then(() => true));
      } catch (e) {
        const runId = sweep.runId;
        const message = e instanceof Error ? e.message : "failed";
        await step.do("privacy sweep failed", () => privacySweepFail(env.LOCAL_DB, runId, message).then(() => true));
      }
      await step.do("retention", CHUNK_STEP, () => retention({ ...ops, archive: deps.history }, actor).then(() => true, () => false));
      // Reconcile also runs slice by slice (C-161), like the sweep.
      let rec: ReconcileCursor = await step.do("reconcile begin", () => reconcileBegin(env.LOCAL_DB, actor));
      try {
        for (let i = 0; ; i++) {
          const r = await step.do(`reconcile ${i}`, CHUNK_STEP, () => reconcileStep(ops, rec));
          rec = r.cursor;
          if (r.done) break;
        }
        await step.do("reconcile end", () => reconcileEnd(env.LOCAL_DB, rec).then(() => true));
      } catch (e) {
        const runId = rec.runId;
        const message = e instanceof Error ? e.message : "failed";
        await step.do("reconcile failed", () => reconcileFail(env.LOCAL_DB, runId, message).then(() => true));
      }
      await refreshLocalCounts(step, env.LOCAL_DB);
      // B2B (Phase 3.4, C-56): mandatory before any real B2B data is published.
      const b2bOps = { b2b: env.B2B_DB, identity: env.IDENTITY_DB };
      await step.do("b2b privacy sweep", CHUNK_STEP, () => b2bPrivacySweep({ ...b2bOps, privacy: deps.privacy }, actor).then(() => true, () => false));
      await step.do("b2b reconcile", CHUNK_STEP, () => b2bReconcile(b2bOps, actor).then(() => true, () => false));
      await step.do("b2b retention", CHUNK_STEP, () => b2bRetention(b2bOps, actor).then(() => true, () => false));
      return;
    }
    const batchId = p.batchId;
    const b2b = p.product === "b2b";
    const chunk = () => (b2b ? normalizeB2BChunk({ ...deps, b2b: env.B2B_DB }, batchId, CHUNK_SIZE) : normalizeChunk(deps, batchId, CHUNK_SIZE));
    try {
      for (let i = 0; ; i++) {
        // A cancelled batch stops at the next chunk (normalizeChunk returns done when not running).
        const r = await step.do(`chunk ${i}`, CHUNK_STEP, chunk);
        if (r.done) break;
        // Customer searches come first: pause while search reports database pressure.
        if (i % 5 === 4) await yieldToSearch(step, env.KV, String(i));
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "The step failed.";
      await step.do("fail", () => failNormalize(b2b ? env.B2B_DB : env.LOCAL_DB, batchId, message));
    }
  }
}
