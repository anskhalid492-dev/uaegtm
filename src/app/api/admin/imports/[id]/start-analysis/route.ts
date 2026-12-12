import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json } from "@/lib/http";
import { startAnalysis } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

// Move an uploaded job into analysis (safe to repeat).
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/start-analysis">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const res = await startAnalysis(await getCoreDb(), id, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
