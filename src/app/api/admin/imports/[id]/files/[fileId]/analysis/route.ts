import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { saveAnalysis } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

// Store a file's analysis summary (aggregates only; validated on the server).
export async function PUT(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files/[fileId]/analysis">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id, fileId } = await ctx.params;
  const res = await saveAnalysis(await getCoreDb(), id, fileId, await readJson(request, 1_500_000), { email: auth.email, ip: clientIp(request) });
  return res.ok ? json(res) : json({ error: res.error }, res.status);
}
