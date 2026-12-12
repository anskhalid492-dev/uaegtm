import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { completeUpload } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Finish a file once every part is stored. Body: { sha256 } computed by the browser.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files/[fileId]/complete">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id, fileId } = await ctx.params;
  const body = (await readJson(request)) as { sha256?: unknown } | undefined;
  const res = await completeUpload(await getCoreDb(), await getFilesBucket(), id, fileId, body?.sha256, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
