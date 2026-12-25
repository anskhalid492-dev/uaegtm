// Admin → Workspaces management (founder approval, 2026-12-20; core/0032). Platform admins only (every
// caller checks getAdminAccess / requireAdminApi first). Every change needs a meaningful reason and is
// written, in one atomic batch, together with an admin audit entry and a workspace activity event.
// Each batch starts with an admin_change_guard row that re-checks what the admin saw, so a concurrent
// change makes the whole batch fail instead of half-applying. The database's last-owner triggers
// (core/0008) stay the final word on ownership. No impersonation; no credit balance is ever edited here.

import { historyStatement } from "@/lib/credits/spending-limits";
import { auditStatement, type AuditAction } from "@/lib/audit/log";
import { dubaiMonth } from "@/lib/credits/ledger";
import { CONTROL_REASON_MIN } from "@/lib/credits/model";
import { nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { fail, type Fail, type Role } from "./model";
import { eventStatement } from "./service";

export type Admin = { email: string; ip?: string | null };
type R = { ok: true } | Fail;

const MAX_REASON = 500;
export function cleanReason(raw: unknown): string | Fail {
  const r = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (r.length < CONTROL_REASON_MIN || r.length > MAX_REASON) return fail(400, `Give a reason (${CONTROL_REASON_MIN} to ${MAX_REASON} characters).`);
  return r;
}

const guard = (core: Db, sql: string, ...binds: unknown[]): DbStatement => core.prepare(`INSERT INTO admin_change_guard (ok) SELECT (${sql})`).bind(...binds);
const STALE = fail(409, "This workspace changed while you were looking. Reload and try again.");

async function commit(core: Db, stmts: DbStatement[]): Promise<R> {
  try {
    await core.batch(stmts);
    return { ok: true };
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (m.includes("admin_change_stale")) return STALE;
    if (m.includes("last_owner")) return fail(409, "A workspace needs at least one owner.");
    throw e;
  }
}

const audit = (core: Db, a: Admin, action: AuditAction, ws: string, detail: Record<string, unknown>, at: string) =>
  auditStatement(core, { actor: a.email, action, targetType: "workspace", targetId: ws, ip: a.ip, detail }, at);
/** Workspace activity for an admin change: no customer actor, and only "UAEGTM" is shown to customers. */
const event = (core: Db, ws: string, action: string, target: string | null, detail: Record<string, unknown>, at: string) => eventStatement(core, ws, null, action, target, { ...detail, by: "uaegtm" }, at);

async function liveWorkspace(core: Db, id: string) {
  const w = await core.prepare("SELECT id, status, restricted_at FROM workspaces WHERE id = ?").bind(id).first<{ id: string; status: string; restricted_at: string | null }>();
  if (!w) return fail(404, "Workspace not found.");
  if (w.status === "deleted") return fail(409, "This workspace was deleted by its owner.");
  return w;
}

// ---------- restriction ----------

/** Restrict or lift a restriction. Never touches status, credits, lists, exports or billing. */
export async function setRestriction(core: Db, a: Admin, id: string, on: boolean, rawReason: unknown): Promise<R> {
  const reason = cleanReason(rawReason);
  if (typeof reason !== "string") return reason;
  const w = await liveWorkspace(core, id);
  if ("ok" in w) return w;
  if (on && w.restricted_at) return fail(409, "This workspace is already restricted.");
  if (!on && !w.restricted_at) return fail(409, "This workspace isn't restricted.");
  const at = nowIso();
  return commit(core, [
    guard(core, on ? "SELECT restricted_at IS NULL AND status <> 'deleted' FROM workspaces WHERE id = ?" : "SELECT restricted_at IS NOT NULL FROM workspaces WHERE id = ?", id),
    on
      ? core.prepare("UPDATE workspaces SET restricted_at = ?, restricted_reason = ?, restricted_by = ?, updated_at = ? WHERE id = ?").bind(at, reason, `admin:${a.email}`, at, id)
      : core.prepare("UPDATE workspaces SET restricted_at = NULL, restricted_reason = NULL, restricted_by = NULL, updated_at = ? WHERE id = ?").bind(at, id),
    event(core, id, on ? "workspace.restricted" : "workspace.restriction_lifted", null, {}, at),
    audit(core, a, on ? "workspace.restricted" : "workspace.restriction_lifted", id, { reason }, at),
  ]);
}

// ---------- members ----------

type MemberRow = { role: Role };
const member = (core: Db, ws: string, userId: string) => core.prepare("SELECT role FROM workspace_members WHERE workspace_id = ? AND user_id = ?").bind(ws, userId).first<MemberRow>();

/** Admin or member only; owners change only by ownership transfer. */
export async function adminChangeRole(core: Db, a: Admin, ws: string, userId: string, next: unknown, rawReason: unknown): Promise<R> {
  const reason = cleanReason(rawReason);
  if (typeof reason !== "string") return reason;
  if (next !== "admin" && next !== "member") return fail(400, "Choose Admin or Member. Ownership moves only by transfer.");
  const w = await liveWorkspace(core, ws);
  if ("ok" in w) return w;
  const m = await member(core, ws, userId);
  if (!m) return fail(404, "That person isn't a member of this workspace.");
  if (m.role === "owner") return fail(409, "This person is an owner. Transfer ownership to someone else first.");
  if (m.role === next) return { ok: true };
  const at = nowIso();
  return commit(core, [
    guard(core, "SELECT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND role = ?)", ws, userId, m.role),
    core.prepare("UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ? AND role = ?").bind(next, ws, userId, m.role),
    event(core, ws, "member.role_changed", userId, { from: m.role, to: next }, at),
    audit(core, a, "workspace.member_role_changed", ws, { userId, from: m.role, to: next, reason }, at),
  ]);
}

/** Removes a member. The last owner can't be removed (database trigger). Their past activity stays. */
export async function adminRemoveMember(core: Db, a: Admin, ws: string, userId: string, rawReason: unknown): Promise<R> {
  const reason = cleanReason(rawReason);
  if (typeof reason !== "string") return reason;
  const w = await liveWorkspace(core, ws);
  if ("ok" in w) return w;
  const m = await member(core, ws, userId);
  if (!m) return fail(404, "That person isn't a member of this workspace.");
  const at = nowIso();
  return commit(core, [
    guard(core, "SELECT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND role = ?)", ws, userId, m.role),
    core.prepare("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND role = ?").bind(ws, userId, m.role),
    event(core, ws, "member.removed", userId, { role: m.role }, at),
    audit(core, a, "workspace.member_removed", ws, { userId, role: m.role, reason }, at),
  ]);
}

/** Revokes a pending invitation of this workspace (never another workspace's). */
export async function adminRevokeInvitation(core: Db, a: Admin, ws: string, invitationId: string, rawReason: unknown): Promise<R> {
  const reason = cleanReason(rawReason);
  if (typeof reason !== "string") return reason;
  const w = await liveWorkspace(core, ws);
  if ("ok" in w) return w;
  const inv = await core.prepare("SELECT id FROM invitations WHERE id = ? AND workspace_id = ? AND kind = 'workspace' AND status = 'pending'").bind(invitationId, ws).first();
  if (!inv) return fail(404, "Invitation not found or no longer pending.");
  const at = nowIso();
  return commit(core, [
    guard(core, "SELECT EXISTS (SELECT 1 FROM invitations WHERE id = ? AND workspace_id = ? AND status = 'pending')", invitationId, ws),
    core.prepare("UPDATE invitations SET status = 'revoked', revoked_at = ?, revoked_by = ? WHERE id = ? AND workspace_id = ? AND status = 'pending'").bind(at, `admin:${a.email}`, invitationId, ws),
    event(core, ws, "invitation.revoked", invitationId, {}, at),
    audit(core, a, "workspace.invitation_revoked", ws, { invitationId, reason }, at),
  ]);
}

/**
 * Moves ownership from the current owner to an existing member; the previous owner becomes an admin.
 * Promote first, then demote, in one batch: the workspace always has an owner, and if the new owner
 * left or the old one changed meanwhile, the guard (and the last-owner trigger) fail the whole batch.
 */
export async function adminTransferOwnership(core: Db, a: Admin, ws: string, fromUserId: string, toUserId: string, rawReason: unknown): Promise<R> {
  const reason = cleanReason(rawReason);
  if (typeof reason !== "string") return reason;
  if (fromUserId === toUserId) return fail(400, "Choose a different member.");
  const w = await liveWorkspace(core, ws);
  if ("ok" in w) return w;
  const [from, to] = await Promise.all([member(core, ws, fromUserId), member(core, ws, toUserId)]);
  if (from?.role !== "owner") return fail(409, "That person isn't an owner of this workspace.");
  if (!to) return fail(404, "The new owner must already be a member of this workspace.");
  if (to.role === "owner") return fail(409, "That person is already an owner.");
  const at = nowIso();
  return commit(core, [
    guard(
      core,
      "SELECT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ?1 AND user_id = ?2 AND role = 'owner') AND EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ?1 AND user_id = ?3 AND role = ?4)",
      ws,
      fromUserId,
      toUserId,
      to.role,
    ),
    core.prepare("UPDATE workspace_members SET role = 'owner' WHERE workspace_id = ? AND user_id = ? AND role = ?").bind(ws, toUserId, to.role),
    core.prepare("UPDATE workspace_members SET role = 'admin' WHERE workspace_id = ? AND user_id = ? AND role = 'owner'").bind(ws, fromUserId),
    event(core, ws, "ownership.transferred", toUserId, { from: fromUserId }, at),
    audit(core, a, "workspace.ownership_transferred", ws, { fromUserId, toUserId, reason }, at),
  ]);
}

// ---------- workspace monthly spending cap ----------

export type WorkspaceCap = { limit: number | null; month: string; used: number; remaining: number | null; updatedAt: string | null; updatedBy: string | null };

/** This UAE calendar month's usage (credits charged + currently reserved by customers) and the cap. */
export async function getWorkspaceCap(core: Db, ws: string, now = new Date()): Promise<WorkspaceCap> {
  const month = dubaiMonth(now);
  const r = await core
    .prepare(
      `SELECT l.monthly_limit, l.updated_at, l.updated_by, (SELECT used FROM credit_workspace_usage WHERE workspace_id = ?1 AND month = ?2) AS used
         FROM (SELECT ?1 AS id) x LEFT JOIN credit_workspace_limits l ON l.workspace_id = x.id`,
    )
    .bind(ws, month)
    .first<{ monthly_limit: number | null; updated_at: string | null; updated_by: string | null; used: number | null }>();
  const limit = r?.monthly_limit ?? null;
  const used = r?.used ?? 0;
  return { limit, month, used, remaining: limit === null ? null : Math.max(0, limit - used), updatedAt: r?.updated_at ?? null, updatedBy: r?.updated_by ?? null };
}

/** Sets (or clears, with null) the cap. Applies to new charges at once; never touches balances. */
export async function setWorkspaceCap(core: Db, a: Admin, ws: string, rawLimit: unknown, rawReason: unknown): Promise<R> {
  const reason = cleanReason(rawReason);
  if (typeof reason !== "string") return reason;
  const limit = rawLimit === null || rawLimit === "" ? null : Number(rawLimit);
  if (limit !== null && (!Number.isInteger(limit) || limit < 0 || limit > 100_000_000)) return fail(400, "Enter a whole number of credits (0 or more), or leave it empty for no cap.");
  const w = await liveWorkspace(core, ws);
  if ("ok" in w) return w;
  const prev = await core.prepare("SELECT monthly_limit FROM credit_workspace_limits WHERE workspace_id = ?").bind(ws).first<{ monthly_limit: number | null }>();
  const at = nowIso();
  return commit(core, [
    historyStatement(core, ws, "workspace_admin", null, "SELECT monthly_limit FROM credit_workspace_limits WHERE workspace_id = ?", [ws], limit, `admin:${a.email}`, reason, at),
    core
      .prepare("INSERT INTO credit_workspace_limits (workspace_id, monthly_limit, updated_by, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (workspace_id) DO UPDATE SET monthly_limit = excluded.monthly_limit, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
      .bind(ws, limit, `admin:${a.email}`, at),
    event(core, ws, "credits.workspace_limit_changed", null, { from: prev?.monthly_limit ?? null, to: limit }, at),
    audit(core, a, "credits.workspace_limit_changed", ws, { from: prev?.monthly_limit ?? null, to: limit, reason }, at),
  ]);
}

// ---------- directory ----------

export type DirectoryFilter = {
  q?: string;
  status?: "" | "active" | "suspended" | "restricted" | "deleted";
  trial?: "" | "yes" | "no";
  paid?: "" | "yes" | "no";
  minCredits?: number | null;
  maxCredits?: number | null;
  createdFrom?: string | null; // YYYY-MM-DD, UAE date
  createdTo?: string | null;
};

export type DirectoryRow = {
  id: string;
  name: string;
  status: "active" | "suspended" | "deleted";
  restricted_at: string | null;
  created_at: string;
  owner_email: string | null;
  members: number;
  available: number;
  used: number;
  monthly_limit: number | null;
  spending_blocked: number;
  on_trial: number;
  has_paid: number;
  last_activity: string | null;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A UAE calendar date's start (or the next day's start) as a UTC instant. */
const uaeDayStart = (d: string, plusDays = 0) => new Date(Date.parse(`${d}T00:00:00+04:00`) + plusDays * 86_400_000).toISOString();

export function cleanDirectoryFilter(sp: Record<string, string | undefined>): Required<DirectoryFilter> {
  const num = (v: string | undefined) => (v !== undefined && /^\d{1,9}$/.test(v) ? Number(v) : null);
  const pick = <T extends string>(v: string | undefined, ok: readonly T[]): T | "" => (ok as readonly string[]).includes(v ?? "") ? (v as T) : "";
  return {
    q: (sp.q ?? "").slice(0, 100),
    status: pick(sp.status, ["active", "suspended", "restricted", "deleted"] as const),
    trial: pick(sp.trial, ["yes", "no"] as const),
    paid: pick(sp.paid, ["yes", "no"] as const),
    minCredits: num(sp.min),
    maxCredits: num(sp.max),
    createdFrom: sp.from && DAY.test(sp.from) ? sp.from : null,
    createdTo: sp.to && DAY.test(sp.to) ? sp.to : null,
  };
}

/**
 * The admin directory: every figure comes from the ledger, orders, memberships and activity records.
 * "On a trial" = an active, unexpired trial allocation with credits left. "Has paid" = at least one
 * verified payment. Neither is an account status. Newest first, 100 at a time.
 */
export async function workspaceDirectory(core: Db, f: Required<DirectoryFilter>, now = new Date()): Promise<DirectoryRow[]> {
  const term = f.q.trim();
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { results } = await core
    .prepare(
      `WITH base AS (
         SELECT w.id, w.name, w.status, w.restricted_at, w.created_at,
                (SELECT u.email FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = w.id AND m.role = 'owner' ORDER BY m.joined_at LIMIT 1) AS owner_email,
                (SELECT COUNT(*) FROM workspace_members m WHERE m.workspace_id = w.id) AS members,
                (SELECT COALESCE(SUM(remaining), 0) FROM credit_lots l WHERE l.workspace_id = w.id AND l.status = 'active' AND (l.expires_at IS NULL OR l.expires_at > ?1)) AS available,
                (SELECT COALESCE(SUM(charged), 0) FROM credit_ledger e WHERE e.workspace_id = w.id) AS used,
                (SELECT monthly_limit FROM credit_workspace_limits c WHERE c.workspace_id = w.id) AS monthly_limit,
                COALESCE((SELECT spending_blocked FROM credit_accounts a WHERE a.workspace_id = w.id), 0) AS spending_blocked,
                EXISTS (SELECT 1 FROM credit_lots t WHERE t.workspace_id = w.id AND t.source = 'trial' AND t.status = 'active' AND t.remaining > 0 AND (t.expires_at IS NULL OR t.expires_at > ?1)) AS on_trial,
                EXISTS (SELECT 1 FROM billing_payments p WHERE p.workspace_id = w.id) AS has_paid,
                (SELECT MAX(created_at) FROM workspace_events e WHERE e.workspace_id = w.id) AS last_activity
           FROM workspaces w
          WHERE (?2 = '' OR w.name LIKE ?3 ESCAPE '\\' OR w.id = ?2
                 OR EXISTS (SELECT 1 FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = w.id AND u.email LIKE ?3 ESCAPE '\\'))
            AND (?4 = '' OR (?4 = 'restricted' AND w.restricted_at IS NOT NULL AND w.status = 'active') OR (?4 = 'active' AND w.status = 'active' AND w.restricted_at IS NULL) OR (?4 IN ('suspended', 'deleted') AND w.status = ?4))
            AND (?5 IS NULL OR w.created_at >= ?5) AND (?6 IS NULL OR w.created_at < ?6)
       )
       SELECT * FROM base
        WHERE (?7 = '' OR on_trial = (?7 = 'yes')) AND (?8 = '' OR has_paid = (?8 = 'yes'))
          AND (?9 IS NULL OR available >= ?9) AND (?10 IS NULL OR available <= ?10)
        ORDER BY created_at DESC LIMIT 100`,
    )
    .bind(
      now.toISOString(),
      term,
      like,
      f.status,
      f.createdFrom ? uaeDayStart(f.createdFrom) : null,
      f.createdTo ? uaeDayStart(f.createdTo, 1) : null,
      f.trial,
      f.paid,
      f.minCredits,
      f.maxCredits,
    )
    .all<DirectoryRow>();
  return results;
}

// ---------- activity timeline ----------

export type TimelineItem = { at: string; source: "workspace" | "admin"; action: string; who: string; target: string | null; detail: Record<string, unknown> | null };

/**
 * Workspace activity and admin audit entries for this workspace, newest first. Only recorded events;
 * nothing is inferred. Detail is shown as recorded (ids, roles, amounts, reasons; never contact values).
 */
export async function workspaceTimeline(core: Db, ws: string, limit = 200): Promise<TimelineItem[]> {
  const [ev, au] = await Promise.all([
    core
      .prepare(`SELECT e.created_at AS at, e.action, e.target, e.detail, u.email AS who FROM workspace_events e LEFT JOIN "user" u ON u.id = e.actor_id WHERE e.workspace_id = ? ORDER BY e.created_at DESC LIMIT ?`)
      .bind(ws, limit)
      .all<{ at: string; action: string; target: string | null; detail: string | null; who: string | null }>(),
    core
      .prepare("SELECT at, action, actor AS who, detail FROM admin_audit_log WHERE target_type = 'workspace' AND target_id = ? ORDER BY at DESC LIMIT ?")
      .bind(ws, limit)
      .all<{ at: string; action: string; who: string; detail: string | null }>(),
  ]);
  const parse = (d: string | null) => {
    try {
      return d ? (JSON.parse(d) as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const items: TimelineItem[] = [
    ...ev.results.map((r) => {
      const detail = parse(r.detail);
      return { at: r.at, source: "workspace" as const, action: r.action, who: r.who ?? (detail?.by === "uaegtm" ? "UAEGTM admin" : "System"), target: r.target, detail };
    }),
    ...au.results.map((r) => ({ at: r.at, source: "admin" as const, action: r.action, who: r.who, target: null, detail: parse(r.detail) })),
  ];
  return items.sort((x, y) => y.at.localeCompare(x.at)).slice(0, limit);
}
