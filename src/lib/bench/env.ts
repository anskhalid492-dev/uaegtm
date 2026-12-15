// Server-only: benchmark bindings for the current environment (staging only).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { usageFromEnv, type UsageEnv } from "@/lib/usage/from-env";
import type { BenchAdminCtx, BenchWorkflow } from "./admin";
import type { Store } from "./run";

export async function benchCtx(): Promise<BenchAdminCtx> {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as UsageEnv & { APP_ENV?: string; DB: Db; FILES: Store; BENCH_WORKFLOW?: BenchWorkflow; BENCH_LOCAL_DB?: Db; BENCH_IDENTITY_DB?: Db; BENCH_DATABASE_IDS?: { local?: string; identity?: string } };
  return {
    appEnv: e.APP_ENV,
    core: e.DB,
    store: e.FILES,
    workflow: e.BENCH_WORKFLOW,
    databasesBound: !!(e.BENCH_LOCAL_DB && e.BENCH_IDENTITY_DB && e.BENCH_DATABASE_IDS?.local && e.BENCH_DATABASE_IDS.identity),
    usage: () => usageFromEnv(e),
  };
}
