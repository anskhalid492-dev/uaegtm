import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { grantAccess, revokeAccess } from "@/lib/launch/controls";

export const dynamic = "force-dynamic";

// Add an address to the customer access list: { email, note? }.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { email?: unknown; note?: unknown } | null;
  if (typeof body?.email !== "string") return json({ error: "Enter an email address." }, 400);
  const r = await grantAccess(await getCoreDb(), body.email, typeof body.note === "string" ? body.note : null, { email: auth.email, ip: clientIp(request) });
  return r.ok ? json({ ok: true }) : json({ error: r.error }, 400);
}

// Remove an address: { email }. Their sessions stop working at once if private beta is on.
export async function DELETE(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { email?: unknown } | null;
  if (typeof body?.email !== "string") return json({ error: "Missing email." }, 400);
  await revokeAccess(await getCoreDb(), body.email, { email: auth.email, ip: clientIp(request) });
  return json({ ok: true });
}
