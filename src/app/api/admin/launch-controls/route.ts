import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { isProduction } from "@/lib/app-env";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { getLaunchControls, saveLaunchControls, validateControls } from "@/lib/launch/controls";

export const dynamic = "force-dynamic";

// Save launch controls (C-39). Opening customer sign-in in production needs an explicit confirmation.
export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { controls?: unknown; confirmOpenProduction?: unknown } | null;
  const v = validateControls(body?.controls);
  if (typeof v === "string") return json({ error: v }, 400);
  const { env } = await getCloudflareContext({ async: true });
  const core = await getCoreDb();
  const before = await getLaunchControls(core, env as unknown as { APP_ENV?: string });
  if (isProduction(env as unknown as { APP_ENV?: string }) && v.customerSignIn && !before.customerSignIn && body?.confirmOpenProduction !== true) {
    return json({ error: "Opening customer sign-in in production needs confirmation." }, 409);
  }
  await saveLaunchControls(core, v, { email: auth.email, ip: clientIp(request) });
  return json({ controls: v });
}
