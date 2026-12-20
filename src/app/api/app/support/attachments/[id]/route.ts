// A support attachment, for people who may see its request (never on an admin-only note). Private R2.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { attachmentHeaders } from "@/lib/support/notify";
import { customerAttachment } from "@/lib/support/service";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const a = await customerAttachment(c.core, c.actor, (await params).id);
  if (!a) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const obj = await (env as unknown as { FILES: R2Bucket }).FILES.get(a.r2_key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: attachmentHeaders(a.mime, a.file_name) });
}
