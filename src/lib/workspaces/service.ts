// Workspaces and membership (C-41, ADR-0006). Every function that touches a workspace takes the
// acting customer and re-checks membership, role and workspace status itself: a workspace id from
// the browser is only a hint.

import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { can, canChangeRole, canRemove, isFreshSession, type Permission } from "./authz";
import { getLimits } from "./limits";
import { fail, INDUSTRIES, COMPANY_SIZES, PRIMARY_USES, type Actor, type Fail, type PrimaryUse, type Role, type Workspace } from "./model";

export type Membership = { workspace: Workspace; role: Role };
export type Context = Membership & { actor: Actor };

export function eventStatement(core: Db, workspaceId: string, actorId: string | null, action: string, target: string | null, detail?: Record<string, unknown>, at = nowIso()): DbStatement {
  return core
    .prepare("INSERT INTO workspace_events (id, workspace_id, actor_id, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(newId(), workspaceId, actorId, action, target, detail ? JSON.stringify(detail) : null, at);
}

const isLastOwner = (e: unknown) => String((e as Error)?.message ?? e).includes("last_owner");

// ---------- input ----------

export type WorkspaceInput = { name: string; website: string | null; industry: string | null; companySize: string | null; primaryUse: PrimaryUse | null };

export function validateWorkspaceInput(raw: unknown, { requirePrimaryUse }: { requirePrimaryUse: boolean }): WorkspaceInput | Fail {
  const r = (raw ?? {}) as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80) return fail(400, "Enter a workspace name of 2 to 80 characters.");
  let website: string | null = typeof r.website === "string" && r.website.trim() ? r.website.trim() : null;
  if (website) {
    if (!/^https?:\/\//i.test(website)) website = `https://${website}`;
    try {
      const u = new URL(website);
      if (!/\./.test(u.hostname) || website.length > 200) throw new Error();
      website = `${u.protocol}//${u.hostname}${u.pathname === "/" ? "" : u.pathname}`;
    } catch {
      return fail(400, "Enter a website like company.ae, or leave it empty.");
    }
  }
  const industry = typeof r.industry === "string" && r.industry ? r.industry : null;
  if (industry && !(INDUSTRIES as readonly string[]).includes(industry)) return fail(400, "Choose an industry from the list.");
  const companySize = typeof r.companySize === "string" && r.companySize ? r.companySize : null;
  if (companySize && !(COMPANY_SIZES as readonly string[]).includes(companySize)) return fail(400, "Choose a company size from the list.");
  const primaryUse = typeof r.primaryUse === "string" && r.primaryUse in PRIMARY_USES ? (r.primaryUse as PrimaryUse) : null;
  if (requirePrimaryUse && !primaryUse) return fail(400, "Choose what you'll mainly use UAEGTM for.");
  return { name, website, industry, companySize, primaryUse };
}

function slugify(name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 40) || "workspace";
  return base.length >= 2 ? base : `${base}ws`;
}

// ---------- reading ----------

const WS_COLS = "w.id, w.name, w.slug, w.website, w.industry, w.company_size, w.primary_use, w.status, w.status_reason, w.created_by, w.created_at, (w.logo_key IS NOT NULL) AS has_logo";

/** Workspaces this person belongs to, active and suspended (deleted ones are gone). */
export async function listMemberships(core: Db, userId: string): Promise<Membership[]> {
  const { results } = await core
    .prepare(`SELECT ${WS_COLS}, m.role FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ? AND w.status <> 'deleted' ORDER BY w.name COLLATE NOCASE`)
    .bind(userId)
    .all<Workspace & { role: Role }>();
  return results.map(({ role, ...workspace }) => ({ workspace, role }));
}

export async function getMembership(core: Db, userId: string, workspaceId: string): Promise<Membership | null> {
  const r = await core
    .prepare(`SELECT ${WS_COLS}, m.role FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ? AND m.workspace_id = ? AND w.status <> 'deleted'`)
    .bind(userId, workspaceId)
    .first<Workspace & { role: Role }>();
  if (!r) return null;
  const { role, ...workspace } = r;
  return { workspace, role };
}

export type Resolved = { kind: "ok"; context: Context; all: Membership[] } | { kind: "none" } | { kind: "suspended"; workspace: Workspace; all: Membership[] };

/**
 * The active workspace for this request: the remembered one if the person is still a member and it
 * is active, else their first active workspace. Run on every request; nothing is cached.
 */
export async function resolveContext(core: Db, actor: Actor): Promise<Resolved> {
  const all = await listMemberships(core, actor.userId);
  if (!all.length) return { kind: "none" };
  const prof = await core.prepare("SELECT last_workspace_id FROM customer_profiles WHERE user_id = ?").bind(actor.userId).first<{ last_workspace_id: string | null }>();
  const remembered = all.find((m) => m.workspace.id === prof?.last_workspace_id);
  const active = all.filter((m) => m.workspace.status === "active");
  if (remembered?.workspace.status === "suspended") return { kind: "suspended", workspace: remembered.workspace, all };
  const pick = remembered?.workspace.status === "active" ? remembered : active[0];
  if (!pick) return { kind: "suspended", workspace: all[0].workspace, all };
  return { kind: "ok", context: { ...pick, actor }, all };
}

/** Checks a permission in a workspace the actor claims to act in. */
export async function authorize(core: Db, actor: Actor, workspaceId: string, permission: Permission): Promise<{ ok: true; context: Context } | Fail> {
  const m = await getMembership(core, actor.userId, workspaceId);
  if (!m) return fail(404, "Workspace not found.");
  if (m.workspace.status !== "active") return fail(403, "This workspace is suspended.");
  if (!can(m.role, permission)) return fail(403, "Your role doesn't allow this.");
  return { ok: true, context: { ...m, actor } };
}

// ---------- profile and onboarding ----------

export async function ensureProfile(core: Db, userId: string) {
  const at = nowIso();
  await core.prepare("INSERT INTO customer_profiles (user_id, created_at, updated_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING").bind(userId, at, at).run();
}

export async function setFullName(core: Db, userId: string, raw: unknown): Promise<{ ok: true; name: string } | Fail> {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80) return fail(400, "Enter your full name.");
  await core.prepare(`UPDATE "user" SET name = ?, updatedAt = ? WHERE id = ?`).bind(name, nowIso(), userId).run();
  return { ok: true, name };
}

// ---------- create, switch, update, delete ----------

export async function createWorkspace(core: Db, actor: Actor, input: WorkspaceInput): Promise<{ ok: true; workspace: Workspace } | Fail> {
  const limits = await getLimits(core);
  const counts = await core
    .prepare(`SELECT (SELECT COUNT(*) FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ?1 AND w.status <> 'deleted') AS total,
                     (SELECT COUNT(*) FROM workspaces WHERE created_by = ?1 AND created_at > ?2) AS today`)
    .bind(actor.userId, new Date(Date.now() - 86400000).toISOString())
    .first<{ total: number; today: number }>();
  if ((counts?.total ?? 0) >= limits.workspacesPerPerson) return fail(429, "You've reached the maximum number of workspaces.");
  if ((counts?.today ?? 0) >= limits.workspacesCreatedPerDayPerPerson) return fail(429, "You've created several workspaces today. Try again tomorrow.");

  const id = newId();
  const at = nowIso();
  const base = slugify(input.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base.slice(0, 34)}${Math.random().toString(36).slice(2, 8)}`;
    try {
      await core.batch([
        core
          .prepare("INSERT INTO workspaces (id, name, slug, website, industry, company_size, primary_use, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(id, input.name, slug, input.website, input.industry, input.companySize, input.primaryUse, actor.userId, at, at),
        core.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)").bind(id, actor.userId, at),
        core.prepare("INSERT INTO customer_profiles (user_id, onboarded_at, last_workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET last_workspace_id = excluded.last_workspace_id, onboarded_at = coalesce(customer_profiles.onboarded_at, excluded.onboarded_at), updated_at = excluded.updated_at").bind(actor.userId, at, id, at, at),
        eventStatement(core, id, actor.userId, "workspace.created", null, undefined, at),
      ]);
      const ws = await getMembership(core, actor.userId, id);
      return { ok: true, workspace: ws!.workspace };
    } catch (e) {
      if (!String(e).includes("workspaces.slug")) throw e;
    }
  }
  return fail(409, "Couldn't create the workspace. Try again.");
}

export async function switchWorkspace(core: Db, actor: Actor, workspaceId: string): Promise<{ ok: true } | Fail> {
  const m = await getMembership(core, actor.userId, workspaceId);
  if (!m) return fail(404, "Workspace not found.");
  if (m.workspace.status !== "active") return fail(403, "This workspace is suspended.");
  const at = nowIso();
  await core
    .prepare("INSERT INTO customer_profiles (user_id, last_workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET last_workspace_id = excluded.last_workspace_id, updated_at = excluded.updated_at")
    .bind(actor.userId, workspaceId, at, at)
    .run();
  return { ok: true };
}

export async function updateWorkspace(core: Db, actor: Actor, workspaceId: string, input: WorkspaceInput): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, workspaceId, "workspace.update");
  if (!a.ok) return a;
  const at = nowIso();
  await core.batch([
    core
      .prepare("UPDATE workspaces SET name = ?, website = ?, industry = ?, company_size = ?, primary_use = coalesce(?, primary_use), updated_at = ? WHERE id = ? AND status = 'active'")
      .bind(input.name, input.website, input.industry, input.companySize, input.primaryUse, at, workspaceId),
    eventStatement(core, workspaceId, actor.userId, "workspace.updated", null, undefined, at),
  ]);
  return { ok: true };
}

/** Owner only, typed name and a recent sign-in. Soft delete: members lose access at once; pending invitations are revoked. */
export async function deleteWorkspace(core: Db, actor: Actor, workspaceId: string, confirmName: string, sessionCreatedAt: Date | string): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, workspaceId, "workspace.delete");
  if (!a.ok) return a;
  if (confirmName.trim() !== a.context.workspace.name) return fail(400, "Type the workspace name exactly to confirm.");
  if (!isFreshSession(sessionCreatedAt)) return fail(403, "For your security, sign in again before deleting a workspace.");
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE workspaces SET status = 'deleted', status_changed_at = ?, status_changed_by = ?, updated_at = ? WHERE id = ?").bind(at, actor.userId, at, workspaceId),
    core.prepare("UPDATE invitations SET status = 'revoked', revoked_at = ?, revoked_by = ? WHERE workspace_id = ? AND status = 'pending'").bind(at, actor.userId, workspaceId),
    eventStatement(core, workspaceId, actor.userId, "workspace.deleted", null, undefined, at),
  ]);
  return { ok: true };
}

// ---------- members ----------

export type MemberRow = { user_id: string; name: string; email: string; role: Role; joined_at: string };

export async function listMembers(core: Db, actor: Actor, workspaceId: string): Promise<{ ok: true; members: MemberRow[]; context: Context } | Fail> {
  const a = await authorize(core, actor, workspaceId, "members.view");
  if (!a.ok) return a;
  const { results } = await core
    .prepare(`SELECT m.user_id, u.name, u.email, m.role, m.joined_at FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.email`)
    .bind(workspaceId)
    .all<MemberRow>();
  return { ok: true, members: results, context: a.context };
}

export async function changeRole(core: Db, actor: Actor, workspaceId: string, userId: string, next: Role): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, workspaceId, "members.change_role");
  if (!a.ok) return a;
  const target = await getMembership(core, userId, workspaceId);
  if (!target) return fail(404, "Member not found.");
  if (userId === actor.userId) return fail(403, "You can't change your own role.");
  if (!canChangeRole(a.context.role, target.role, next)) return fail(403, "Your role can't make this change.");
  if (target.role === next) return { ok: true };
  const at = nowIso();
  try {
    await core.batch([
      core.prepare("UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ? AND role = ?").bind(next, workspaceId, userId, target.role),
      eventStatement(core, workspaceId, actor.userId, "member.role_changed", userId, { from: target.role, to: next }, at),
    ]);
  } catch (e) {
    if (isLastOwner(e)) return fail(409, "A workspace needs at least one owner.");
    throw e;
  }
  return { ok: true };
}

export async function removeMember(core: Db, actor: Actor, workspaceId: string, userId: string): Promise<{ ok: true } | Fail> {
  if (userId === actor.userId) return leaveWorkspace(core, actor, workspaceId);
  const a = await authorize(core, actor, workspaceId, "members.remove");
  if (!a.ok) return a;
  const target = await getMembership(core, userId, workspaceId);
  if (!target) return fail(404, "Member not found.");
  if (!canRemove(a.context.role, target.role)) return fail(403, "Your role can't remove this member.");
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND role = ?").bind(workspaceId, userId, target.role),
    eventStatement(core, workspaceId, actor.userId, "member.removed", userId, undefined, at),
  ]);
  return { ok: true };
}

export async function leaveWorkspace(core: Db, actor: Actor, workspaceId: string): Promise<{ ok: true } | Fail> {
  const m = await getMembership(core, actor.userId, workspaceId);
  if (!m) return fail(404, "Workspace not found.");
  const at = nowIso();
  try {
    await core.batch([
      core.prepare("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?").bind(workspaceId, actor.userId),
      eventStatement(core, workspaceId, actor.userId, "member.left", actor.userId, undefined, at),
    ]);
  } catch (e) {
    if (isLastOwner(e)) return fail(409, "You're the only owner. Transfer ownership before leaving.");
    throw e;
  }
  return { ok: true };
}

/** Owner hands ownership to an existing member and becomes an admin. Needs typed confirmation and a recent sign-in. */
export async function transferOwnership(core: Db, actor: Actor, workspaceId: string, toUserId: string, confirm: boolean, sessionCreatedAt: Date | string): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, workspaceId, "ownership.transfer");
  if (!a.ok) return a;
  if (!confirm) return fail(400, "Confirm the transfer.");
  if (!isFreshSession(sessionCreatedAt)) return fail(403, "For your security, sign in again before transferring ownership.");
  if (toUserId === actor.userId) return fail(400, "Choose another member.");
  const target = await getMembership(core, toUserId, workspaceId);
  if (!target) return fail(404, "Member not found.");
  const at = nowIso();
  // Promote first, then demote: the workspace always has an owner, and the trigger guards the rest.
  await core.batch([
    core.prepare("UPDATE workspace_members SET role = 'owner' WHERE workspace_id = ? AND user_id = ?").bind(workspaceId, toUserId),
    core.prepare("UPDATE workspace_members SET role = 'admin' WHERE workspace_id = ? AND user_id = ? AND role = 'owner'").bind(workspaceId, actor.userId),
    eventStatement(core, workspaceId, actor.userId, "ownership.transferred", toUserId, undefined, at),
  ]);
  return { ok: true };
}
