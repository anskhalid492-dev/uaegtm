import { requireAdminApi } from "@/lib/admin/guard";
import { json } from "@/lib/http";
import { decide } from "@/lib/usage/guard";
import { currentUsage } from "@/lib/usage/env";

export const dynamic = "force-dynamic";

// Month-to-date infrastructure usage for the whole account, with the remaining allowance (C-50).
export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const u = await currentUsage();
  if (!u.ok) return json({ error: u.reason }, 503);
  return json({ reading: u.reading, cycleKnown: u.cycleKnown, decision: decide(u.reading, { add: {} }) });
}
