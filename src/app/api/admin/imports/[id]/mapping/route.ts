import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { saveMapping } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

// Save the job's column mapping. Every column of every file needs an explicit action.
export async function PUT(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/mapping">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const res = await saveMapping(await getCoreDb(), id, await readJson(request, 2_000_000), { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error, errors: res.errors }, res.status);
}
