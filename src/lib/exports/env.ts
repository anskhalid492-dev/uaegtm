// Builds the export dependencies from the Worker environment (server only). Fails closed like
// reveals: missing privacy keys or databases throw, so nothing is exported or charged.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { revealDepsFromEnv, type RevealEnv } from "@/lib/b2b/reveal-env";
import type { ExportDeps, SnapshotStore } from "@/lib/b2b/exports";
import { categoryWordsFor, privacyGuard, type SearchEnv } from "@/lib/search/env";
import { searchRefsFor } from "./search-refs";

type KvLike = { get(key: string): Promise<string | null>; put(key: string, value: string, o?: { expirationTtl?: number }): Promise<void> };
export type ExportEnv = RevealEnv & SearchEnv & { LOCAL_DB: Db; KV: KvLike };

// Frozen whole-result record sets (record ids only, never values), kept for half an hour.
const kvSnapshots = (kv: KvLike): SnapshotStore => ({
  put: (id, value, ttl) => kv.put(`export-snapshot:${id}`, value, { expirationTtl: Math.max(60, ttl) }),
  get: (id) => kv.get(`export-snapshot:${id}`),
});

export async function exportDepsFromEnv(core: Db, env: ExportEnv): Promise<ExportDeps> {
  const reveal = await revealDepsFromEnv(core, env);
  return {
    ...reveal,
    local: env.LOCAL_DB,
    snapshots: kvSnapshots(env.KV),
    searchRefs: async (kind, query, max) => searchRefsFor({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard: await privacyGuard(env), categoryWords: categoryWordsFor(env.DB) })(kind, query, max),
  };
}

export async function exportDepsFor(core: Db): Promise<ExportDeps> {
  const { env } = await getCloudflareContext({ async: true });
  return exportDepsFromEnv(core, env as unknown as ExportEnv);
}
