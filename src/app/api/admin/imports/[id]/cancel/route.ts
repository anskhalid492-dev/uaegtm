import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json } from "@/lib/http";
import { cancelJob } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Cancel a whole import: aborts uploads and deletes its stored files.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/cancel">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const res = await cancelJob(await getCoreDb(), await getFilesBucket(), id, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
