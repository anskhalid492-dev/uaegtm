// Cloudflare Workflow for the Phase 3.2 benchmark (C-50). Bound as BENCH_WORKFLOW on staging only,
// with the two staging benchmark databases. Started only from Admin → System → Benchmark. Every part
// is a durable step (src/lib/bench/run.ts), and the run pauses itself whenever the account's usage
// can't be read or the next part wouldn't fit inside the included allowance with the 20% margin.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { Db } from "../lib/db/types";
import { runLoad, runPipeline, runRebuildWords, runRefreshCounts, type BenchDeps, type Step, type Store } from "../lib/bench/run";
import { loadContactKeys } from "../lib/identity/crypto";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "../lib/privacy/keys";
import { usageFromEnv, type UsageEnv } from "../lib/usage/from-env";

type Env = { APP_ENV?: string; DB: Db; BENCH_LOCAL_DB?: Db; BENCH_IDENTITY_DB?: Db; FILES: Store; BENCH_DATABASE_IDS?: { local?: string; identity?: string } } & PrivacyKeyEnv & UsageEnv;
type Params = { action: "load" | "pipeline" | "refresh_counts" | "rebuild_words"; actor: string };

const STEP = { retries: { limit: 3, delay: "15 seconds", backoff: "exponential" }, timeout: "15 minutes" } as const;

export class BenchmarkWorkflow extends WorkflowEntrypoint<Env, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const env = this.env;
    const { action, actor } = event.payload;
    // Staging only, and only with both benchmark databases bound.
    if (env.APP_ENV !== "staging" || !env.BENCH_LOCAL_DB || !env.BENCH_IDENTITY_DB || !env.BENCH_DATABASE_IDS?.local || !env.BENCH_DATABASE_IDS.identity) {
      console.error("benchmark refused", { appEnv: env.APP_ENV ?? null });
      return;
    }
    const deps: BenchDeps = {
      core: env.DB,
      local: env.BENCH_LOCAL_DB,
      identity: env.BENCH_IDENTITY_DB,
      store: env.FILES,
      usage: () => usageFromEnv(env),
      dbIds: { local: env.BENCH_DATABASE_IDS.local, identity: env.BENCH_DATABASE_IDS.identity },
      actor,
    };
    // step.do needs serialisable results; every result in run.ts is plain JSON.
    const run: Step = (name, fn) => step.do(name, STEP, fn as never) as never;
    if (action === "load") return runLoad(deps, run);
    if (action === "refresh_counts") return runRefreshCounts(deps, run);
    if (action === "rebuild_words") return runRebuildWords(deps, run);
    const [privacyKeys, contactKeys] = await Promise.all([loadPrivacyKeys(env), loadContactKeys(env)]);
    if (!privacyKeys.ok || !contactKeys.ok) {
      console.error("benchmark pipeline refused: keys unavailable");
      return;
    }
    return runPipeline({ ...deps, privacy: { core: env.DB, keys: privacyKeys.keys, journal: env.FILES }, contactKeys: contactKeys.keys }, run);
  }
}
