// Cloudflare Workflow that runs an import job's validation or import in chunks.
// Each chunk is a durable step: retried on failure, never repeated once committed,
// and an interrupted run resumes from the last finished chunk.
// Exported from worker.ts; bound as IMPORT_WORKFLOW in wrangler.jsonc.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { Db } from "../lib/db/types";
import type { Product } from "../lib/data-sources/model";
import { processChunk, type PipelineBucket, type Run } from "../lib/imports/pipeline";
import { failRun, finishRun, isStopped, loadPlan } from "../lib/imports/runs";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "../lib/privacy/keys";
import type { JournalStore } from "../lib/privacy/journal";
import { yieldToSearch, type PressureKv } from "../lib/search/pressure";

type Env = { DB: Db; B2B_DB: Db; LOCAL_DB: Db; FILES: PipelineBucket & JournalStore; KV?: PressureKv } & PrivacyKeyEnv;
type Params = { jobId: string; run: Run };

export const intakeFor = (env: Env, product: Product): Db => (product === "b2b" ? env.B2B_DB : env.LOCAL_DB);

const CHUNK_STEP = { retries: { limit: 5, delay: "10 seconds", backoff: "exponential" }, timeout: "10 minutes" } as const;

export class ImportWorkflow extends WorkflowEntrypoint<Env, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const env = this.env;
    const { jobId, run } = event.payload;
    const plan = await step.do("plan", () => loadPlan(env.DB, jobId, run));
    const intake = intakeFor(env, plan.product);
    // Fail closed: without the privacy keys we can't check the suppression list, so nothing is imported.
    const keys = await loadPrivacyKeys(env);
    if (!keys.ok) {
      await step.do("fail", () => failRun(env.DB, plan, `Privacy keys unavailable: ${keys.reason}. Nothing was imported.`));
      return;
    }
    const privacy = { core: env.DB, keys: keys.keys, journal: env.FILES };
    try {
      for (const file of plan.files) {
        for (let i = 0; ; i++) {
          const r = await step.do(`chunk ${file.id} ${i}`, CHUNK_STEP, async () => {
            if (await isStopped(env.DB, jobId, run)) return { done: true, rows: 0, stopped: true };
            return { ...(await processChunk(plan, file, { core: env.DB, intake, bucket: env.FILES, privacy })), stopped: false };
          });
          if (r.stopped) return; // cancelled by an admin
          if (r.done) break;
          // Customer searches come first: pause while search reports database pressure.
          if (i % 5 === 4) await yieldToSearch(step, env.KV, `${file.id} ${i}`);
        }
      }
      await step.do("finish", CHUNK_STEP, () => finishRun(env.DB, intake, plan));
    } catch (e) {
      const message = e instanceof Error ? e.message : "The run failed.";
      await step.do("fail", () => failRun(env.DB, plan, message));
    }
  }
}
