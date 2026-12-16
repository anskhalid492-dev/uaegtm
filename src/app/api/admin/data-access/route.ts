import { requireAdminApi } from "@/lib/admin/guard";
import { saveAccess } from "@/lib/access/settings";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Reveal and export switches and limits (C-56 §7). Validated and audit-logged by saveAccess.
// Production stays locked by PRODUCTION_ACTIVATION_APPROVED whatever is saved here.
export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const r = await saveAccess(await getCoreDb(), await readJson(request), { email: auth.email, ip: clientIp(request) });
  if (!r.ok) return json({ error: r.error }, 400);
  return json({ ok: true });
}
