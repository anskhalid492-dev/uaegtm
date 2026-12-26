// Admin download of any built press kit package (to check it before publishing). Not counted.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import type { Db } from "@/lib/db/types";
import { packages } from "@/lib/press/service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB: Db; FILES: R2Bucket };
  const p = (await packages(e.DB)).find((x) => x.id === id);
  const obj = p?.r2Key ? await e.FILES.get(p.r2Key) : null;
  if (!p || !obj) return new Response(null, { status: 404 });
  return new Response(obj.body, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="UAEGTM-Press-Kit-v${p.version}.zip"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
