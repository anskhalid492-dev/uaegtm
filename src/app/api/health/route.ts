import { getCloudflareContext } from "@opennextjs/cloudflare";
import { shallowHealth, type HealthEnv } from "@/lib/health";

export const dynamic = "force-dynamic";

// Public, read-only liveness check. Detailed checks: admin panel → System health (POST /api/admin/health).
export async function GET() {
  const { env } = await getCloudflareContext({ async: true });
  const result = await shallowHealth(env as unknown as HealthEnv);
  return Response.json(result, {
    status: result.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
