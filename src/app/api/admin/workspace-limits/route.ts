import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { saveLimits, validateLimits } from "@/lib/workspaces/limits";

export const dynamic = "force-dynamic";

// Technical limits for workspaces and invitations. Audit-logged.
export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const v = validateLimits(await readJson(request));
  if (typeof v === "string") return json({ error: v }, 400);
  await saveLimits(await getCoreDb(), v, { email: auth.email, ip: clientIp(request) });
  return json({ ok: true });
}
