import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { addNote } from "@/lib/workspaces/admin";

export const dynamic = "force-dynamic";

// Internal note on a customer or workspace: { targetType, targetId, body }. Never shown to customers.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request)) as { targetType?: unknown; targetId?: unknown; body?: unknown } | undefined;
  const r = await addNote(await getCoreDb(), { email: auth.email, ip: clientIp(request) }, b?.targetType, b?.targetId, b?.body);
  return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
}
