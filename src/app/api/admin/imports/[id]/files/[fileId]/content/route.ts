import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json, noStore } from "@/lib/http";
import { getFileRow } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Streams a stored file back to a signed-in admin (used to re-run analysis).
// Admin-only and never cached; there is no public URL for import files.
export async function GET(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files/[fileId]/content">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id, fileId } = await ctx.params;
  const file = await getFileRow(await getCoreDb(), id, fileId);
  if (!file || file.status !== "uploaded") return json({ error: "File not found." }, 404);
  const obj = await (await getFilesBucket()).get(file.r2_key);
  if (!obj) return json({ error: "The stored file is missing." }, 404);
  return new Response(obj.body, {
    headers: {
      ...noStore,
      "Content-Type": file.format === "csv" ? "text/csv; charset=utf-8" : "application/octet-stream",
      "Content-Length": String(obj.size),
      "Content-Disposition": `attachment; filename="file.${file.format}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
