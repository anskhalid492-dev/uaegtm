// Public press files (C-144): published items only (or the image of a published result). ?download=1 sends it
// as an attachment and counts the download; ?thumb=1 serves a video's thumbnail. Everything else is 404.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { serveItem } from "@/lib/press/runtime";
import { publicFile } from "@/lib/press/service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9@-]{4,64}$/.test(id)) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; FILES?: R2Bucket; ASSETS?: Fetcher };
  if (!e.DB || !e.FILES) return new Response(null, { status: 404 });
  const i = await publicFile(e.DB, id);
  if (!i) return new Response(null, { status: 404 });
  const u = new URL(request.url).searchParams;
  return serveItem({ DB: e.DB, FILES: e.FILES, ASSETS: e.ASSETS }, i, { thumb: u.get("thumb") === "1", download: u.get("download") === "1", publicCache: true });
}
