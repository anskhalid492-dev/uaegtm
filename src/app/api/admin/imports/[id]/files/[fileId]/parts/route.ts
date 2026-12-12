import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json } from "@/lib/http";
import { getFileRow, partCount, uploadedParts } from "@/lib/imports/uploads";

export const dynamic = "force-dynamic";

// Which parts are already stored (used to resume an interrupted upload).
export async function GET(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files/[fileId]/parts">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id, fileId } = await ctx.params;
  const db = await getCoreDb();
  const file = await getFileRow(db, id, fileId);
  if (!file || file.status !== "uploading" || !file.part_size) return json({ error: "This file isn't being uploaded." }, 409);
  return json({ uploaded: await uploadedParts(db, fileId), partSize: file.part_size, parts: partCount(file.size_bytes, file.part_size) });
}
