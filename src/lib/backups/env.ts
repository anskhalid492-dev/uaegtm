// Server-only: backup bindings for the current environment.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "../db/types";
import type { BackupParams } from "../../workflows/backup-workflow";
import type { BackupBucket } from "./backup";
import { backupConfig, type BackupEnvLike } from "./config";

export type BackupStarter = { create(o: { id: string; params: BackupParams }): Promise<unknown> };

export async function backupEnv() {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as BackupEnvLike & { DB: Db; FILES: BackupBucket; BACKUP_WORKFLOW?: BackupStarter };
  return { core: e.DB, bucket: e.FILES, workflow: e.BACKUP_WORKFLOW, config: backupConfig(e) };
}
