import { requireAdminApi } from "@/lib/admin/guard";
import { json } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { reportPrefix } from "@/lib/imports/pipeline";
import { getJob } from "@/lib/imports/repo";
import { listFileRows } from "@/lib/imports/uploads";

export const dynamic = "force-dynamic";

// The validation preview: first cleaned records and first rejected rows per file. Admin-only.
export async function GET(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/preview">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const { core, bucket } = await importEnv();
  if (!(await getJob(core, id))) return json({ error: "Import job not found." }, 404);
  const files = (await listFileRows(core, id)).filter((f) => f.status === "uploaded" && f.format === "csv");
  const out: Record<string, unknown> = {};
  for (const f of files) {
    const obj = await bucket.get(`${reportPrefix(id, "validate")}${f.id}/preview.json`);
    if (obj) out[f.id] = JSON.parse(new TextDecoder().decode(await obj.arrayBuffer()));
  }
  return json({ files: out });
}
