import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { saveTemplate } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

// Save a column mapping as a reusable template (same name again = next version).
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request, 1_000_000)) as { sourceId?: unknown; name?: unknown; mapping?: unknown } | undefined;
  if (typeof body?.sourceId !== "string") return json({ error: "Missing data source." }, 400);
  const res = await saveTemplate(await getCoreDb(), { sourceId: body.sourceId, name: body.name, mapping: body.mapping }, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ template: res.template }, 201) : json({ error: res.error }, res.status);
}
