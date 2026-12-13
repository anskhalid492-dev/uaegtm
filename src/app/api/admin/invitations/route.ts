import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { revokePlatformInvitation } from "@/lib/workspaces/admin";
import { invitePlatform } from "@/lib/workspaces/invitations";
import { sendInvitationEmail } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

// Send a private-beta invitation email: { email }. Accepting it adds the address to the access list.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request)) as { email?: unknown } | undefined;
  if (typeof b?.email !== "string") return json({ error: "Enter an email address." }, 400);
  const r = await invitePlatform(await getCoreDb(), { email: auth.email, ip: clientIp(request) }, b.email);
  if (!r.ok) return json({ error: r.error }, r.status);
  try {
    await sendInvitationEmail({ email: b.email.trim().toLowerCase(), role: null }, r.token, null, null);
  } catch {
    return json({ error: "The invitation was created but the email couldn't be sent. Revoke it and try again." }, 502);
  }
  return json({ ok: true });
}

// Revoke a pending beta invitation: { id }.
export async function DELETE(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request)) as { id?: unknown } | undefined;
  if (typeof b?.id !== "string") return json({ error: "Missing invitation." }, 400);
  const r = await revokePlatformInvitation(await getCoreDb(), { email: auth.email, ip: clientIp(request) }, b.id);
  return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
}
