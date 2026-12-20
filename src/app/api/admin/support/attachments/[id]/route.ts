// A support attachment for admins (including files on internal notes). Private R2, never public.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { attachmentHeaders } from "@/lib/support/notify";
import { adminAttachment } from "@/lib/support/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const att = await adminAttachment(await getCoreDb(), (await params).id);
  if (!att) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const obj = await (env as unknown as { FILES: R2Bucket }).FILES.get(att.r2_key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: attachmentHeaders(att.mime, att.file_name) });
}
