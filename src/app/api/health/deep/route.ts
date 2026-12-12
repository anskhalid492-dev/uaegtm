import { getCloudflareContext } from "@opennextjs/cloudflare";
import { deepHealth, deepHealthAllowed, type HealthEnv } from "@/lib/health";

export const dynamic = "force-dynamic";

// Detailed binding checks (writes to KV/R2/Queue). In production this needs
// `Authorization: Bearer <HEALTH_CHECK_TOKEN>`; otherwise it answers 404.
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const healthEnv = env as unknown as HealthEnv;

  if (!deepHealthAllowed(healthEnv, request.headers.get("authorization"))) {
    return new Response("Not found", { status: 404 });
  }

  const result = await deepHealth(healthEnv);
  return Response.json(result, {
    status: result.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
