// A profile photo, for its owner and people who share a workspace with them. Private, never public.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { imageHeaders, MIME_OF } from "@/lib/account/images";
import { avatarKeyOf } from "@/lib/account/preferences";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const { userId } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(userId)) return new Response(null, { status: 404 });
  if (userId !== c.actor.userId) {
    const shared = await c.core
      .prepare("SELECT 1 AS ok FROM workspace_members a JOIN workspace_members b ON a.workspace_id = b.workspace_id JOIN workspaces w ON w.id = a.workspace_id WHERE a.user_id = ? AND b.user_id = ? AND w.status = 'active' LIMIT 1")
      .bind(c.actor.userId, userId)
      .first();
    if (!shared) return new Response(null, { status: 404 });
  }
  const key = await avatarKeyOf(c.core, userId);
  if (!key) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const obj = await (env as unknown as { FILES: R2Bucket }).FILES.get(key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: imageHeaders(MIME_OF[key.split(".").pop() ?? ""] ?? "application/octet-stream") });
}
