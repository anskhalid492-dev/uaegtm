// A workspace logo, for that workspace's members only. Private, never public.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { imageHeaders, MIME_OF } from "@/lib/account/images";
import { authorize } from "@/lib/workspaces/service";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const { workspaceId } = await params;
  const a = await authorize(c.core, c.actor, workspaceId, "workspace.view");
  if (!a.ok) return new Response(null, { status: 404 });
  const row = await c.core.prepare("SELECT logo_key FROM workspaces WHERE id = ?").bind(workspaceId).first<{ logo_key: string | null }>();
  if (!row?.logo_key) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const obj = await (env as unknown as { FILES: R2Bucket }).FILES.get(row.logo_key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: imageHeaders(MIME_OF[row.logo_key.split(".").pop() ?? ""] ?? "application/octet-stream") });
}
