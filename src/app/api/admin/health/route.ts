import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { writeAudit } from "@/lib/audit/log";
import { getCoreDb } from "@/lib/db/core";
import { deepHealth, type HealthEnv } from "@/lib/health";
import { clientIp } from "@/lib/http";

export const dynamic = "force-dynamic";

// Detailed binding checks (writes small probe values). Admins only.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { env } = await getCloudflareContext({ async: true });
  const result = await deepHealth(env as unknown as HealthEnv);
  // W3.7 (S3): the run writes probe values, so it's recorded: who and when, plus which checks failed
  // (names only). A failure to record never hides the result.
  const failed = Object.entries(result.checks).filter(([, c]) => !c.ok).map(([k]) => k);
  await writeAudit(await getCoreDb(), { actor: auth.email, action: "system.health_checked", ip: clientIp(request), detail: { ok: result.ok, failed } }).catch(() => undefined);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
