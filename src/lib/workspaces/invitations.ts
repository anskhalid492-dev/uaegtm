// Invitations (C-41): 'workspace' (join a workspace with a role) and 'platform' (private-beta
// access from UAEGTM admins). Single use, 7 days, rate-limited, and accepted only by a signed-in
// customer whose verified email is the invited address. Launch controls still apply to sign-in.

import { restrictionMessage } from "./restrictions";
import { getPolicy, inviteAllowed } from "./policies";
import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db } from "@/lib/db/types";
import { normalizeEmail } from "@/lib/launch/controls";
import { invitableRoles } from "./authz";
import { getLimits } from "./limits";
import { fail, type Actor, type Fail, type Role } from "./model";
import { authorize, eventStatement, getMembership } from "./service";

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export async function hashToken(token: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  return [...d].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function newToken(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

export type InvitationRow = {
  id: string;
  kind: "workspace" | "platform";
  workspace_id: string | null;
  email: string;
  role: Role | null;
  status: "pending" | "accepted" | "revoked" | "expired";
  invited_by: string;
  created_at: string;
  expires_at: string;
  last_sent_at: string;
  send_count: number;
};
const COLS = "id, kind, workspace_id, email, role, status, invited_by, created_at, expires_at, last_sent_at, send_count";

/** Marks pending invitations past their expiry as expired. */
export async function expireInvitations(core: Db, now = new Date()) {
  await core.prepare("UPDATE invitations SET status = 'expired' WHERE status = 'pending' AND expires_at <= ?").bind(now.toISOString()).run();
}

// ---------- workspace invitations ----------

export async function inviteToWorkspace(core: Db, actor: Actor, workspaceId: string, rawEmail: string, role: Role): Promise<{ ok: true; token: string; invitation: InvitationRow } | Fail> {
  const a = await authorize(core, actor, workspaceId, "members.invite");
  if (!a.ok) return a;
  if (a.context.workspace.restricted_at) return fail(403, restrictionMessage("invite"));
  const email = normalizeEmail(rawEmail);
  if (!EMAIL.test(email) || email.length > 254) return fail(400, "Enter a valid email address.");
  if (!invitableRoles(a.context.role).includes(role)) return fail(403, "Your role can't invite people with this role.");
  // Security policy (C-81): invitations only to the workspace's allowed email domains.
  const policy = await getPolicy(core, workspaceId);
  if (!inviteAllowed(policy, email)) return fail(403, `This workspace only allows invitations to ${policy.inviteDomains.map((d) => `@${d}`).join(", ")} addresses.`);
  await expireInvitations(core);
  const limits = await getLimits(core);
  const c = await core
    .prepare(`SELECT (SELECT COUNT(*) FROM invitations WHERE workspace_id = ?1 AND status = 'pending') AS pending,
                     (SELECT COUNT(*) FROM invitations WHERE workspace_id = ?1 AND created_at > ?2) AS hour,
                     (SELECT COUNT(*) FROM workspace_members WHERE workspace_id = ?1) AS members,
                     (SELECT COUNT(*) FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ?1 AND u.email = ?3) AS already`)
    .bind(workspaceId, new Date(Date.now() - 3600000).toISOString(), email)
    .first<{ pending: number; hour: number; members: number; already: number }>();
  if (c!.already) return fail(409, "This person is already a member.");
  if (c!.pending >= limits.pendingInvitationsPerWorkspace) return fail(429, "Too many pending invitations. Revoke some before inviting more.");
  if (c!.hour >= limits.invitationsPerHourPerWorkspace) return fail(429, "Too many invitations in the last hour. Try again later.");
  if (c!.members + c!.pending >= limits.membersPerWorkspace) return fail(429, "This workspace has reached its member limit.");

  const token = newToken();
  const id = newId();
  const at = nowIso();
  try {
    await core.batch([
      core
        .prepare("INSERT INTO invitations (id, kind, workspace_id, email, role, token_hash, invited_by, created_at, expires_at, last_sent_at) VALUES (?, 'workspace', ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, workspaceId, email, role, await hashToken(token), actor.userId, at, new Date(Date.now() + INVITATION_TTL_MS).toISOString(), at),
      eventStatement(core, workspaceId, actor.userId, "invitation.created", email, { role }, at),
    ]);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "This address already has a pending invitation. Resend it instead.");
    throw e;
  }
  const inv = await core.prepare(`SELECT ${COLS} FROM invitations WHERE id = ?`).bind(id).first<InvitationRow>();
  return { ok: true, token, invitation: inv! };
}

export async function listWorkspaceInvitations(core: Db, actor: Actor, workspaceId: string): Promise<{ ok: true; invitations: InvitationRow[] } | Fail> {
  const a = await authorize(core, actor, workspaceId, "members.view");
  if (!a.ok) return a;
  await expireInvitations(core);
  const { results } = await core.prepare(`SELECT ${COLS} FROM invitations WHERE workspace_id = ? AND status = 'pending' ORDER BY created_at DESC`).bind(workspaceId).all<InvitationRow>();
  return { ok: true, invitations: results };
}

/** New token (the old link stops working), new expiry; limited by a cool-down. */
export async function resendWorkspaceInvitation(core: Db, actor: Actor, workspaceId: string, invitationId: string): Promise<{ ok: true; token: string; invitation: InvitationRow } | Fail> {
  const a = await authorize(core, actor, workspaceId, "members.invite");
  if (!a.ok) return a;
  if (a.context.workspace.restricted_at) return fail(403, restrictionMessage("invite"));
  await expireInvitations(core);
  const inv = await core.prepare(`SELECT ${COLS} FROM invitations WHERE id = ? AND workspace_id = ? AND status = 'pending'`).bind(invitationId, workspaceId).first<InvitationRow>();
  if (!inv) return fail(404, "Invitation not found or no longer pending.");
  if (!invitableRoles(a.context.role).includes(inv.role!)) return fail(403, "Your role can't resend this invitation.");
  const limits = await getLimits(core);
  if (Date.now() - new Date(inv.last_sent_at).getTime() < limits.resendCooldownSeconds * 1000) return fail(429, "This invitation was just sent. Wait a minute before resending.");
  const token = newToken();
  const at = nowIso();
  await core.batch([
    core
      .prepare("UPDATE invitations SET token_hash = ?, expires_at = ?, last_sent_at = ?, send_count = send_count + 1 WHERE id = ? AND status = 'pending'")
      .bind(await hashToken(token), new Date(Date.now() + INVITATION_TTL_MS).toISOString(), at, invitationId),
    eventStatement(core, workspaceId, actor.userId, "invitation.resent", inv.email, undefined, at),
  ]);
  return { ok: true, token, invitation: { ...inv, last_sent_at: at } };
}

export async function revokeWorkspaceInvitation(core: Db, actor: Actor, workspaceId: string, invitationId: string): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, workspaceId, "members.invite");
  if (!a.ok) return a;
  const inv = await core.prepare("SELECT email, role FROM invitations WHERE id = ? AND workspace_id = ? AND status = 'pending'").bind(invitationId, workspaceId).first<{ email: string; role: Role }>();
  if (!inv) return fail(404, "Invitation not found or no longer pending.");
  if (!invitableRoles(a.context.role).includes(inv.role)) return fail(403, "Your role can't revoke this invitation.");
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE invitations SET status = 'revoked', revoked_at = ?, revoked_by = ? WHERE id = ? AND status = 'pending'").bind(at, actor.userId, invitationId),
    eventStatement(core, workspaceId, actor.userId, "invitation.revoked", inv.email, undefined, at),
  ]);
  return { ok: true };
}

// ---------- platform (private beta) invitations, sent by admins ----------

export async function invitePlatform(core: Db, admin: { email: string; ip?: string | null }, rawEmail: string): Promise<{ ok: true; token: string } | Fail> {
  const email = normalizeEmail(rawEmail);
  if (!EMAIL.test(email) || email.length > 254) return fail(400, "Enter a valid email address.");
  await expireInvitations(core);
  const token = newToken();
  const at = nowIso();
  try {
    await core.batch([
      core
        .prepare("INSERT INTO invitations (id, kind, email, token_hash, invited_by, created_at, expires_at, last_sent_at) VALUES (?, 'platform', ?, ?, ?, ?, ?, ?)")
        .bind(newId(), email, await hashToken(token), `admin:${admin.email}`, at, new Date(Date.now() + INVITATION_TTL_MS).toISOString(), at),
      auditStatement(core, { actor: admin.email, action: "invitation.platform_sent", targetType: "customer_access", targetId: email, ip: admin.ip, detail: {} }, at),
    ]);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "This address already has a pending beta invitation.");
    throw e;
  }
  return { ok: true, token };
}

// ---------- reading and accepting by token ----------

export type InvitationView = InvitationRow & { workspace_name: string | null; workspace_status: string | null; inviter_name: string | null };

const VIEW = `SELECT i.id, i.kind, i.workspace_id, i.email, i.role, i.status, i.invited_by, i.created_at, i.expires_at, i.last_sent_at, i.send_count,
              w.name AS workspace_name, w.status AS workspace_status, u.name AS inviter_name
         FROM invitations i LEFT JOIN workspaces w ON w.id = i.workspace_id LEFT JOIN "user" u ON u.id = i.invited_by`;

export async function findByToken(core: Db, token: string): Promise<InvitationView | null> {
  if (!token || token.length > 100) return null;
  await expireInvitations(core);
  return core.prepare(`${VIEW} WHERE i.token_hash = ?`).bind(await hashToken(token)).first<InvitationView>();
}

async function findById(core: Db, id: string): Promise<InvitationView | null> {
  await expireInvitations(core);
  return core.prepare(`${VIEW} WHERE i.id = ?`).bind(id).first<InvitationView>();
}

/**
 * Single use: only one request can move the invitation out of 'pending'. By link (`token`) or, for a
 * signed-in customer whose verified email matches, from the onboarding list (`id`).
 */
export async function acceptInvitation(core: Db, actor: Actor, ref: { token: string } | { id: string }): Promise<{ ok: true; workspaceId: string | null } | Fail> {
  const inv = "token" in ref ? await findByToken(core, ref.token) : await findById(core, ref.id);
  if (!inv || inv.status === "revoked") return fail(404, "This invitation isn't valid. Ask for a new one.");
  if (inv.status === "accepted") return fail(409, "This invitation has already been used.");
  if (inv.status === "expired") return fail(409, "This invitation has expired. Ask for a new one.");
  if (!actor.emailVerified || normalizeEmail(actor.email) !== inv.email) return fail(403, `This invitation is for ${inv.email}. Sign in with that address to accept it.`);
  const at = nowIso();
  if (inv.kind === "platform") {
    const [upd] = await core.batch([
      core.prepare("UPDATE invitations SET status = 'accepted', accepted_at = ?, accepted_by = ? WHERE id = ? AND status = 'pending' AND expires_at > ?").bind(at, actor.userId, inv.id, at),
    ]);
    if (!upd.meta.changes) return fail(409, "This invitation has already been used.");
    await core
      .prepare("INSERT INTO customer_access (email, source, invitation_id, granted_at, granted_by) VALUES (?, 'invitation', ?, ?, ?) ON CONFLICT (email) DO NOTHING")
      .bind(inv.email, inv.id, at, inv.invited_by)
      .run();
    return { ok: true, workspaceId: null };
  }
  if (inv.workspace_status !== "active") return fail(403, "This workspace isn't available.");
  // A domain policy added after the invitation was sent still applies.
  if (!inviteAllowed(await getPolicy(core, inv.workspace_id!), inv.email)) return fail(403, "This workspace now only accepts people from its approved email domains. Ask for a new invitation.");
  if (await getMembership(core, actor.userId, inv.workspace_id!)) {
    await core.prepare("UPDATE invitations SET status = 'accepted', accepted_at = ?, accepted_by = ? WHERE id = ? AND status = 'pending'").bind(at, actor.userId, inv.id).run();
    return { ok: true, workspaceId: inv.workspace_id };
  }
  // The membership insert only happens if THIS request consumed the invitation (its exact accepted_at),
  // all in one transaction; the membership primary key stops duplicates in any case.
  const res = await core.batch([
    core.prepare("UPDATE invitations SET status = 'accepted', accepted_at = ?, accepted_by = ? WHERE id = ? AND status = 'pending' AND expires_at > ?").bind(at, actor.userId, inv.id, at),
    core
      .prepare(
        "INSERT INTO workspace_members (workspace_id, user_id, role, joined_at, invited_by) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM invitations WHERE id = ? AND accepted_by = ? AND accepted_at = ?) ON CONFLICT DO NOTHING",
      )
      .bind(inv.workspace_id, actor.userId, inv.role, at, inv.invited_by, inv.id, actor.userId, at),
    core
      .prepare("INSERT INTO customer_profiles (user_id, onboarded_at, last_workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET last_workspace_id = excluded.last_workspace_id, onboarded_at = coalesce(customer_profiles.onboarded_at, excluded.onboarded_at), updated_at = excluded.updated_at")
      .bind(actor.userId, at, inv.workspace_id, at, at),
    eventStatement(core, inv.workspace_id!, actor.userId, "invitation.accepted", inv.email, { role: inv.role }, at),
  ]);
  if (!res[0].meta.changes) return fail(409, "This invitation has already been used.");
  return { ok: true, workspaceId: inv.workspace_id };
}

/** Pending workspace invitations for this signed-in person (shown at onboarding). */
export async function pendingForEmail(core: Db, email: string): Promise<(InvitationRow & { workspace_name: string })[]> {
  await expireInvitations(core);
  const { results } = await core
    .prepare(`SELECT i.id, i.kind, i.workspace_id, i.email, i.role, i.status, i.invited_by, i.created_at, i.expires_at, i.last_sent_at, i.send_count, w.name AS workspace_name
                FROM invitations i JOIN workspaces w ON w.id = i.workspace_id WHERE i.email = ? AND i.kind = 'workspace' AND i.status = 'pending' AND w.status = 'active' ORDER BY i.created_at DESC`)
    .bind(normalizeEmail(email))
    .all<InvitationRow & { workspace_name: string }>();
  return results;
}
