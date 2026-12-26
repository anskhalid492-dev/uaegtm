// Blog images (C-141): admin-uploaded, magic-byte checked raster files in private R2, served by their random id
// while the Blog is open. ?v=<version> (pages always add it) is cached for a year; a replaced image gets a new
// version, so readers never see a stale one. Any other request is cached briefly.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { serveMedia } from "@/lib/blog/serve-media";
import { getSettings } from "@/lib/blog/service";
import type { Db } from "@/lib/db/types";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; FILES?: R2Bucket };
  if (!e.DB || !e.FILES || !(await getSettings(e.DB)).open) return new Response(null, { status: 404 });
  return serveMedia(e.DB, e.FILES, id, new URL(request.url).searchParams.get("v"));
}
