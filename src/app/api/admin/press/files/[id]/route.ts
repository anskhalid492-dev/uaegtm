// Admin preview of any press file (drafts included), never cached, never counted. ?thumb=1 for a video thumbnail.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import type { Db } from "@/lib/db/types";
import { serveItem } from "@/lib/press/runtime";
import { item } from "@/lib/press/service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB: Db; FILES: R2Bucket; ASSETS?: Fetcher };
  const i = await item(e.DB, id);
  if (!i) return new Response(null, { status: 404 });
  const u = new URL(request.url).searchParams;
  return serveItem(e, i, { thumb: u.get("thumb") === "1", download: u.get("download") === "1" });
}
