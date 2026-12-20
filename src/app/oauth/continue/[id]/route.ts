// After signing in, back to the MCP consent request that was interrupted (saved for 15 minutes).
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kv = ((await getCloudflareContext({ async: true })).env as unknown as { KV: KVNamespace }).KV;
  const search = /^[a-f0-9]{32}$/.test(id) ? await kv.get(`mcp:resume:${id}`) : null;
  if (!search) return Response.redirect(new URL("/app/settings/integrations", request.url).toString(), 302);
  await kv.delete(`mcp:resume:${id}`);
  return Response.redirect(new URL(`/oauth/authorize${search}`, request.url).toString(), 302);
}
