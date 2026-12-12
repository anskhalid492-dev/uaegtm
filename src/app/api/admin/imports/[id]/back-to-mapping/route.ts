import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json } from "@/lib/http";
import { backToMapping } from "@/lib/imports/runs";

export const dynamic = "force-dynamic";

// Return a validated job to the mapping step.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/back-to-mapping">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const res = await backToMapping(await getCoreDb(), id, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
