import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { saveContactEmail } from "@/lib/settings/contact";

export const dynamic = "force-dynamic";

// General settings: the official contact address (support + privacy).
export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { contactEmail?: unknown } | null;
  const r = await saveContactEmail(await getCoreDb(), body?.contactEmail, { email: auth.email, ip: clientIp(request) });
  if (!r.ok) return json({ error: r.error }, 400);
  return json({ contactEmail: r.email });
}
