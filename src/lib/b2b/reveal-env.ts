// Builds the reveal dependencies from the Worker environment (server only). Fails closed: missing
// keys or a missing identity database throw, so nothing is shown or charged.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import type { RevealDeps } from "./reveals";
import { revealDepsFromEnv, type RevealEnv } from "./reveal-deps";

export { revealDepsFromEnv, type RevealEnv };

export async function revealDepsFor(core: Db): Promise<RevealDeps> {
  const { env } = await getCloudflareContext({ async: true });
  return revealDepsFromEnv(core, env as unknown as RevealEnv);
}

