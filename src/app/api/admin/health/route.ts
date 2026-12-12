import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { deepHealth, type HealthEnv } from "@/lib/health";

export const dynamic = "force-dynamic";

// Detailed binding checks (writes small probe values). Admins only.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { env } = await getCloudflareContext({ async: true });
  const result = await deepHealth(env as unknown as HealthEnv);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
