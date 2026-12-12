import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { checkNewFile, startFileUpload } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Register a file and open a multipart upload for it.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const v = checkNewFile(await readJson(request));
  if (!v.ok) return json({ error: v.error }, 400);
  const res = await startFileUpload(await getCoreDb(), await getFilesBucket(), id, v.value, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json(res, 201) : json({ error: res.error }, res.status);
}
