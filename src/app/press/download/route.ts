// The current published press kit ZIP (C-144). 404 until a package has been built and published.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { countPackageDownload, currentPackage } from "@/lib/press/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; FILES?: R2Bucket };
  if (!e.DB || !e.FILES) return new Response(null, { status: 404 });
  const pkg = await currentPackage(e.DB);
  const obj = pkg?.r2Key ? await e.FILES.get(pkg.r2Key) : null;
  if (!pkg || !obj) return new Response(null, { status: 404 });
  await countPackageDownload(e.DB, pkg.id).catch(() => {});
  return new Response(obj.body, {
    headers: { "Content-Type": "application/zip", "Content-Length": String(obj.size), "Content-Disposition": `attachment; filename="UAEGTM-Press-Kit-v${pkg.version}.zip"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
