// Whether reveals and exports may run in this environment right now, for pages deciding which
// controls to show. Showing is a convenience only: every action re-checks on the server.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { gate, getAccess } from "./settings";

export async function dataAccessFor(
  core: Db,
): Promise<{ reveals: boolean; exports: boolean }> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const appEnv = (env as unknown as { APP_ENV?: string }).APP_ENV;
    const s = await getAccess(core);
    return {
      reveals: gate("reveals", s, appEnv).ok,
      exports: gate("exports", s, appEnv).ok,
    };
  } catch {
    return { reveals: false, exports: false };
  }
}
