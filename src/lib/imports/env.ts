// Server-only: the bindings the import runs need, for the current environment.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "../db/types";
import type { Product } from "../data-sources/model";
import type { PipelineBucket } from "./pipeline";
import type { WorkflowStarter } from "./runs";

type NormalizeStarter = { create(o: { id: string; params: { batchId: string; actor: string; product?: "local" | "b2b" } | { kind: "maintenance"; actor: string } | { kind: "publish_b2b"; batchId: string; actor: string; preview: boolean } | { kind: "local_counts"; actor: string } | { kind: "source_read"; actor: string; jobIds?: string[] } }): Promise<unknown> };
type ImportEnv = { DB: Db; B2B_DB: Db; LOCAL_DB: Db; FILES: PipelineBucket; IMPORT_WORKFLOW?: WorkflowStarter; IDENTITY_DB?: Db; NORMALIZE_WORKFLOW?: NormalizeStarter };

export async function importEnv() {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as ImportEnv;
  return {
    core: e.DB,
    bucket: e.FILES,
    workflow: e.IMPORT_WORKFLOW,
    // Phase 3.1: bound in every environment since C-151 (production 2026-12-28).
    identity: e.IDENTITY_DB ?? null,
    normalizeWorkflow: e.NORMALIZE_WORKFLOW ?? null,
    intakeFor: (product: Product): Db => (product === "b2b" ? e.B2B_DB : e.LOCAL_DB),
  };
}
