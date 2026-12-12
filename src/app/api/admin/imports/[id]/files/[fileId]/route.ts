import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json } from "@/lib/http";
import { removeFile } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Cancel an upload or remove an uploaded file (draft jobs only).
export async function DELETE(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files/[fileId]">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id, fileId } = await ctx.params;
  const res = await removeFile(await getCoreDb(), await getFilesBucket(), id, fileId, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
