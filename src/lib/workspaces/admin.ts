// Admin views of customers and workspaces (C-41). Read-mostly; the only changes are suspend /
// reactivate, internal notes and beta invitations, all audit-logged. No impersonation.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db } from "@/lib/db/types";
import { normalizeEmail } from "@/lib/launch/controls";
import { eventStatement } from "./service";
import { fail, type Fail, type Role, type Workspace } from "./model";

type Admin = { email: string; ip?: string | null };
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const PAGE = 100;

// ---------- customers ----------

export type CustomerListRow = { id: string; name: string; email: string; emailVerified: number; createdAt: string; workspaces: number; lastActive: string | null; platformAccess: number };

export async function searchCustomers(core: Db, q: string): Promise<CustomerListRow[]> {
  const term = q.trim().slice(0, 100);
  const { results } = await core
    .prepare(
      `SELECT u.id, u.name, u.email, u.emailVerified, u.createdAt,
              (SELECT COUNT(*) FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = u.id AND w.status <> 'deleted') AS workspaces,
              (SELECT MAX(s.updatedAt) FROM session s WHERE s.userId = u.id) AS lastActive,
              EXISTS (SELECT 1 FROM customer_access a WHERE a.email = lower(u.email)) AS platformAccess
         FROM "user" u
        WHERE ?1 = '' OR u.email LIKE ?2 ESCAPE '\\' OR u.name LIKE ?2 ESCAPE '\\'
        ORDER BY u.createdAt DESC LIMIT ${PAGE}`,
    )
    .bind(term, like(term))
    .all<CustomerListRow>();
  return results;
}

export type CustomerProfile = {
  user: { id: string; name: string; email: string; emailVerified: number; createdAt: string };
  methods: string[];
  lastActive: string | null;
  activeSessions: number;
  platformAccess: { source: string; granted_at: string; granted_by: string | null } | null;
  workspaces: { id: string; name: string; status: Workspace["status"]; role: Role; joined_at: string }[];
  invitations: { id: string; kind: string; workspace_name: string | null; role: Role | null; status: string; created_at: string; expires_at: string }[];
  activity: EventRow[];
};

export async function getCustomer(core: Db, id: string): Promise<CustomerProfile | null> {
  const user = await core.prepare(`SELECT id, name, email, emailVerified, createdAt FROM "user" WHERE id = ?`).bind(id).first<CustomerProfile["user"]>();
  if (!user) return null;
  const email = normalizeEmail(user.email);
  const now = nowIso();
  const [methods, sessions, access, workspaces, invitations, activity] = await Promise.all([
    core.prepare("SELECT DISTINCT providerId FROM account WHERE userId = ?").bind(id).all<{ providerId: string }>(),
    core.prepare("SELECT COUNT(*) AS n, MAX(updatedAt) AS last FROM session WHERE userId = ? AND expiresAt > ?").bind(id, now).first<{ n: number; last: string | null }>(),
    core.prepare("SELECT source, granted_at, granted_by FROM customer_access WHERE email = ?").bind(email).first<CustomerProfile["platformAccess"]>(),
    core
      .prepare("SELECT w.id, w.name, w.status, m.role, m.joined_at FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ? ORDER BY w.name")
      .bind(id)
      .all<CustomerProfile["workspaces"][number]>(),
    core
      .prepare("SELECT i.id, i.kind, w.name AS workspace_name, i.role, i.status, i.created_at, i.expires_at FROM invitations i LEFT JOIN workspaces w ON w.id = i.workspace_id WHERE i.email = ? ORDER BY i.created_at DESC LIMIT 50")
      .bind(email)
      .all<CustomerProfile["invitations"][number]>(),
    eventsFor(core, { actorId: id }),
  ]);
  return {
    user,
    // Email links work for every verified address and leave no account row; linked providers do.
    methods: [...(user.emailVerified ? ["Email link"] : []), ...methods.results.filter((m) => m.providerId !== "credential").map((m) => (m.providerId === "google" ? "Google" : m.providerId))],
    lastActive: sessions?.last ?? null,
    activeSessions: sessions?.n ?? 0,
    platformAccess: access ?? null,
    workspaces: workspaces.results,
    invitations: invitations.results,
    activity,
  };
}

// ---------- workspaces ----------

export type WorkspaceListRow = { id: string; name: string; slug: string; status: Workspace["status"]; created_at: string; members: number; owner_email: string | null; pending: number };

export async function searchWorkspaces(core: Db, q: string, status: string): Promise<WorkspaceListRow[]> {
  const term = q.trim().slice(0, 100);
  const st = ["active", "suspended", "deleted"].includes(status) ? status : "";
  const { results } = await core
    .prepare(
      `SELECT w.id, w.name, w.slug, w.status, w.created_at,
              (SELECT COUNT(*) FROM workspace_members m WHERE m.workspace_id = w.id) AS members,
              (SELECT u.email FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = w.id AND m.role = 'owner' ORDER BY m.joined_at LIMIT 1) AS owner_email,
              (SELECT COUNT(*) FROM invitations i WHERE i.workspace_id = w.id AND i.status = 'pending' AND i.expires_at > ?3) AS pending
         FROM workspaces w
        WHERE (?1 = '' OR w.name LIKE ?2 ESCAPE '\\' OR w.slug LIKE ?2 ESCAPE '\\'
               OR EXISTS (SELECT 1 FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = w.id AND u.email LIKE ?2 ESCAPE '\\'))
          AND (?4 = '' OR w.status = ?4)
        ORDER BY w.created_at DESC LIMIT ${PAGE}`,
    )
    .bind(term, like(term), nowIso(), st)
    .all<WorkspaceListRow>();
  return results;
}

export type WorkspaceProfile = {
  workspace: Workspace & { status_changed_at: string | null; status_changed_by: string | null };
  members: { user_id: string; name: string; email: string; role: Role; joined_at: string }[];
  invitations: { id: string; email: string; role: Role | null; status: string; created_at: string; expires_at: string }[];
  activity: EventRow[];
};

export async function getWorkspaceAdmin(core: Db, id: string): Promise<WorkspaceProfile | null> {
  const workspace = await core
    .prepare("SELECT id, name, slug, website, industry, company_size, primary_use, status, status_reason, status_changed_at, status_changed_by, created_by, created_at FROM workspaces WHERE id = ?")
    .bind(id)
    .first<WorkspaceProfile["workspace"]>();
  if (!workspace) return null;
  const [members, invitations, activity] = await Promise.all([
    core
      .prepare(`SELECT m.user_id, u.name, u.email, m.role, m.joined_at FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.email`)
      .bind(id)
      .all<WorkspaceProfile["members"][number]>(),
    core.prepare("SELECT id, email, role, status, created_at, expires_at FROM invitations WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100").bind(id).all<WorkspaceProfile["invitations"][number]>(),
    eventsFor(core, { workspaceId: id }),
  ]);
  return { workspace, members: members.results, invitations: invitations.results, activity };
}

/** Suspend or reactivate. Enforced everywhere through authorize()/resolveContext(), not by hiding UI. */
export async function setWorkspaceStatus(core: Db, admin: Admin, id: string, next: "active" | "suspended", rawReason: unknown): Promise<{ ok: true } | Fail> {
  const reason = typeof rawReason === "string" ? rawReason.trim() : "";
  if (next === "suspended" && (reason.length < 3 || reason.length > 500)) return fail(400, "Give a reason (3 to 500 characters). It's internal and never shown to the customer.");
  const ws = await core.prepare("SELECT status FROM workspaces WHERE id = ?").bind(id).first<{ status: string }>();
  if (!ws) return fail(404, "Workspace not found.");
  if (ws.status === "deleted") return fail(409, "This workspace was deleted by its owner.");
  if (ws.status === next) return { ok: true };
  const at = nowIso();
  await core.batch([
    core
      .prepare("UPDATE workspaces SET status = ?, status_reason = ?, status_changed_at = ?, status_changed_by = ?, updated_at = ? WHERE id = ? AND status = ?")
      .bind(next, next === "suspended" ? reason : null, at, `admin:${admin.email}`, at, id, ws.status),
    eventStatement(core, id, null, next === "suspended" ? "workspace.suspended" : "workspace.reactivated", null, undefined, at),
    auditStatement(core, { actor: admin.email, action: next === "suspended" ? "workspace.suspended" : "workspace.reactivated", targetType: "workspace", targetId: id, ip: admin.ip, detail: next === "suspended" ? { reason } : {} }, at),
  ]);
  return { ok: true };
}

// ---------- notes ----------

export type NoteRow = { id: string; body: string; author: string; created_at: string };

export async function listNotes(core: Db, type: "customer" | "workspace", id: string): Promise<NoteRow[]> {
  const { results } = await core.prepare("SELECT id, body, author, created_at FROM admin_notes WHERE target_type = ? AND target_id = ? ORDER BY created_at DESC").bind(type, id).all<NoteRow>();
  return results;
}

export async function addNote(core: Db, admin: Admin, type: unknown, id: unknown, rawBody: unknown): Promise<{ ok: true } | Fail> {
  if (type !== "customer" && type !== "workspace") return fail(400, "Invalid note target.");
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return fail(400, "Invalid note target.");
  const body = typeof rawBody === "string" ? rawBody.trim() : "";
  if (body.length < 1 || body.length > 2000) return fail(400, "Write a note of up to 2,000 characters.");
  const exists = type === "customer" ? await core.prepare(`SELECT 1 AS x FROM "user" WHERE id = ?`).bind(id).first() : await core.prepare("SELECT 1 AS x FROM workspaces WHERE id = ?").bind(id).first();
  if (!exists) return fail(404, "Not found.");
  const at = nowIso();
  const noteId = newId();
  await core.batch([
    core.prepare("INSERT INTO admin_notes (id, target_type, target_id, body, author, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(noteId, type, id, body, admin.email, at),
    // The audit log records that a note was added, not what it says.
    auditStatement(core, { actor: admin.email, action: "admin_note.added", targetType: type, targetId: id, ip: admin.ip, detail: { noteId } }, at),
  ]);
  return { ok: true };
}

// ---------- activity ----------

export type EventRow = { id: string; workspace_id: string; workspace_name: string; actor_email: string | null; action: string; target: string | null; created_at: string };

async function eventsFor(core: Db, by: { workspaceId?: string; actorId?: string }): Promise<EventRow[]> {
  const { results } = await core
    .prepare(
      `SELECT e.id, e.workspace_id, w.name AS workspace_name, u.email AS actor_email, e.action, e.target, e.created_at
         FROM workspace_events e JOIN workspaces w ON w.id = e.workspace_id LEFT JOIN "user" u ON u.id = e.actor_id
        WHERE ${by.workspaceId ? "e.workspace_id = ?" : "e.actor_id = ?"} ORDER BY e.created_at DESC LIMIT 100`,
    )
    .bind(by.workspaceId ?? by.actorId)
    .all<EventRow>();
  return results;
}

// ---------- beta (platform) invitations ----------

export async function listPlatformInvitations(core: Db) {
  const { results } = await core
    .prepare("SELECT id, email, status, invited_by, created_at, expires_at, accepted_at FROM invitations WHERE kind = 'platform' ORDER BY created_at DESC LIMIT 200")
    .all<{ id: string; email: string; status: string; invited_by: string; created_at: string; expires_at: string; accepted_at: string | null }>();
  return results;
}

export async function revokePlatformInvitation(core: Db, admin: Admin, id: string): Promise<{ ok: true } | Fail> {
  const inv = await core.prepare("SELECT email FROM invitations WHERE id = ? AND kind = 'platform' AND status = 'pending'").bind(id).first<{ email: string }>();
  if (!inv) return fail(404, "Invitation not found or no longer pending.");
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE invitations SET status = 'revoked', revoked_at = ?, revoked_by = ? WHERE id = ? AND status = 'pending'").bind(at, `admin:${admin.email}`, id),
    auditStatement(core, { actor: admin.email, action: "invitation.platform_revoked", targetType: "customer_access", targetId: inv.email, ip: admin.ip }, at),
  ]);
  return { ok: true };
}
