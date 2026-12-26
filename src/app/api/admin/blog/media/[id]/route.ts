// Blog images for admins (editor previews and the media library), whether or not the public Blog is open.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { serveMedia } from "@/lib/blog/serve-media";
import { getCoreDb } from "@/lib/db/core";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  return serveMedia(await getCoreDb(), (env as unknown as { FILES: R2Bucket }).FILES, id, null);
}
