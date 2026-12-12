import { requireAdminApi } from "@/lib/admin/guard";
import { validateSourceInput } from "@/lib/data-sources/model";
import { createSource } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Register a new data source.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const v = validateSourceInput(await readJson(request));
  if (!v.ok) return json({ errors: v.errors }, 400);

  const res = await createSource(await getCoreDb(), v.value, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ source: res.source }, 201) : json({ errors: res.errors }, res.status);
}
