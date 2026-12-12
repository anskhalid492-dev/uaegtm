// Server-only: the core D1 database (binding DB) for the current environment.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "./types";

export async function getCoreDb(): Promise<Db> {
  const { env } = await getCloudflareContext({ async: true });
  return (env as unknown as { DB: Db }).DB;
}
