import { requireAdminApi } from "@/lib/admin/guard";
import { runAdminCreditAction } from "@/lib/credits/admin-actions";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Every admin credit change (C-43): grants, deductions, refunds, expiry, holds, flags, prices,
// allocation rules and trials. Each needs a reason and is audit-logged with the change.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  const r = await runAdminCreditAction(await getCoreDb(), { email: auth.email, ip: clientIp(request) }, body);
  return r.ok ? json(r) : json({ error: r.message, code: r.code }, r.status);
}
