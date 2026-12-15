// Server-only: reads account usage with the analytics token from Worker secrets (never in code,
// logs or responses). Without a known billing day it reads the last 31 days, which can only
// overcount, so decisions stay on the safe side.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { usageFromEnv, type UsageEnv, type UsageResult } from "./from-env";

export async function currentUsage(): Promise<UsageResult> {
  const { env } = await getCloudflareContext({ async: true });
  return usageFromEnv(env as unknown as UsageEnv);
}

