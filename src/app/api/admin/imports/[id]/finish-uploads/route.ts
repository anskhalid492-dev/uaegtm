import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json } from "@/lib/http";
import { finishUploads } from "@/lib/imports/uploads";
import { startAnalysis } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

// Done adding files: lock the file list and start analysis.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/finish-uploads">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const db = await getCoreDb();
  const actor = { email: auth.email, ip: clientIp(request) };
  const res = await finishUploads(db, id, actor);
  if (!res.ok) return json({ error: res.error }, res.status);
  const started = await startAnalysis(db, id, actor);
  return started.ok ? json({ ok: true }) : json({ error: started.error }, started.status);
}
