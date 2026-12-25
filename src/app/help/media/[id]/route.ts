// Help Center images: admin-uploaded, magic-byte checked raster files in private R2 (help/<id>), served
// by their random id while the Help Center is open. Long-cached: an id's bytes never change (a replaced
// image gets a new id).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { getSettings, isOpen, mediaKey } from "@/lib/help/service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; FILES?: R2Bucket };
  if (!e.DB || !e.FILES || !isOpen(await getSettings(e.DB))) return new Response(null, { status: 404 });
  const m = await mediaKey(e.DB, id);
  if (!m) return new Response(null, { status: 404 });
  const obj = await e.FILES.get(m.r2_key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, {
    headers: { "Content-Type": m.content_type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
