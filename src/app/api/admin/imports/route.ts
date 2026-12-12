import { requireAdminApi } from "@/lib/admin/guard";
import { getSource } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { IMPORTABLE_PRODUCTS } from "@/lib/imports/catalog";
import { createJob } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

// Start an import for a registered data source.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { sourceId?: unknown } | undefined;
  if (typeof body?.sourceId !== "string") return json({ error: "Choose a data source." }, 400);

  const db = await getCoreDb();
  const source = await getSource(db, body.sourceId);
  if (!source) return json({ error: "Data source not found." }, 404);
  if (!IMPORTABLE_PRODUCTS.includes(source.product)) return json({ error: "Creator imports start in Phase 5." }, 400);

  const res = await createJob(db, source.id, { email: auth.email, ip: clientIp(request) });
  if (!res.ok) return json({ error: res.reason === "source_archived" ? "This source is archived. Unarchive it to import." : "Data source not found." }, 409);
  return json({ job: res.job }, 201);
}
