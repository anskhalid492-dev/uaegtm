// Cloudflare Workflow running the Normalise step of an import in chunks (ADR-0009 §3).
// Each chunk is a durable step; a chunk retried after a failure repeats harmlessly (deterministic
// ids, idempotent writes) and the checkpoint makes an interrupted run resume where it stopped.
// Bound as NORMALIZE_WORKFLOW on staging and previews only until Phase 3 reaches production.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { Db } from "../lib/db/types";
import { loadContactKeys } from "../lib/identity/crypto";
import { failNormalize, normalizeChunk } from "../lib/normalize/batch";
import type { JournalStore } from "../lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "../lib/privacy/keys";

type Env = { DB: Db; LOCAL_DB: Db; IDENTITY_DB?: Db; FILES: JournalStore } & PrivacyKeyEnv;
type Params = { batchId: string; actor: string };

const CHUNK_STEP = { retries: { limit: 5, delay: "10 seconds", backoff: "exponential" }, timeout: "10 minutes" } as const;

export class NormalizeWorkflow extends WorkflowEntrypoint<Env, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const env = this.env;
    const { batchId, actor } = event.payload;
    // Fail closed: no identity database, suppression keys or contact keys = nothing is written.
    const [privacyKeys, contactKeys] = await Promise.all([loadPrivacyKeys(env), loadContactKeys(env)]);
    const missing = !env.IDENTITY_DB ? "the identity database isn't bound here" : !privacyKeys.ok ? privacyKeys.reason : !contactKeys.ok ? contactKeys.reason : null;
    if (missing || !env.IDENTITY_DB || !privacyKeys.ok || !contactKeys.ok) {
      await step.do("fail", () => failNormalize(env.LOCAL_DB, batchId, `Not started: ${missing}. Nothing was written.`));
      return;
    }
    const deps = { core: env.DB, local: env.LOCAL_DB, identity: env.IDENTITY_DB, contactKeys: contactKeys.keys, privacy: { core: env.DB, keys: privacyKeys.keys, journal: env.FILES }, actor };
    try {
      for (let i = 0; ; i++) {
        // A cancelled batch stops at the next chunk (normalizeChunk returns done when not running).
        const r = await step.do(`chunk ${i}`, CHUNK_STEP, () => normalizeChunk(deps, batchId));
        if (r.done) break;
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "The step failed.";
      await step.do("fail", () => failNormalize(env.LOCAL_DB, batchId, message));
    }
  }
}
