// Help images for admins (editor preview), whether or not the public Help Center is open.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { mediaKey } from "@/lib/help/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const m = await mediaKey(await getCoreDb(), (await params).id);
  if (!m) return new Response(null, { status: 404 });
  const obj = await (await getCloudflareContext({ async: true })).env.FILES.get(m.r2_key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: { "Content-Type": m.content_type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
}
