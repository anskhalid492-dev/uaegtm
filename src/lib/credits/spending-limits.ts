// Workspace Spending Limits (founder brief, 2026-12-24; ADR-0007 credit model). Limits control how many
// credits a workspace and its members may consume per UAE calendar month (Asia/Dubai, YYYY-MM); they never
// buy, grant or move credits. Enforcement is the database's: triggers on credit_member_usage (0010) and
// credit_workspace_usage (0032, 0037) refuse, inside the same batch as the charge, any customer charge or
// reservation that would pass a limit, so concurrent spends can't exceed it. This module only reads those
// counters and writes limit changes, each with its history row and workspace event in one batch.
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { dubaiMonth, memberLimitStatement, memberLimitValid } from "./ledger";

export const MAX_LIMIT = 100_000_000;
export const ALERT_LEVELS = [80, 100] as const;

/** A whole number of credits, or null for "no limit". */
export function limitValue(v: unknown): number | null | "invalid" {
  if (v === null || v === undefined || v === "") return null;
  const x = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v.trim()) : NaN;
  return Number.isInteger(x) && x >= 0 && x <= MAX_LIMIT ? x : "invalid";
}

/** The lower of the owner's limit and the UAEGTM admin cap; null when neither is set. */
export const effectiveLimit = (owner: number | null, admin: number | null) => (owner === null ? admin : admin === null ? owner : Math.min(owner, admin));

/** Which alert levels a month's usage has reached. 100% also counts a charge the limit refused. */
export function reachedLevels(used: number, limit: number | null, refused = false): number[] {
  if (limit === null) return [];
  if (limit === 0) return used > 0 || refused ? [80, 100] : [];
  const pct = (used / limit) * 100;
  return ALERT_LEVELS.filter((l) => pct >= l || (l === 100 && refused));
}

/** UAE calendar month bounds in UTC (the UAE is UTC+4 all year). */
export function monthBounds(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - 4 * 3600_000);
  const end = new Date(Date.UTC(y, m, 1) - 4 * 3600_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export type WorkspaceSpending = {
  month: string;
  ownerLimit: number | null;
  ownerUpdatedAt: string | null;
  adminLimit: number | null;
  limit: number | null;
  /** What the limit measures: credits consumed plus live reservations counted this month. */
  used: number;
  reserved: number;
  consumed: number;
  remaining: number | null;
  percent: number | null;
};

export async function workspaceSpending(core: Db, ws: string, now = new Date()): Promise<WorkspaceSpending> {
  const month = dubaiMonth(now);
  const row = await core
    .prepare(
      `SELECT (SELECT monthly_limit FROM credit_workspace_owner_limits WHERE workspace_id = ?1) AS owner,
              (SELECT updated_at FROM credit_workspace_owner_limits WHERE workspace_id = ?1) AS owner_at,
              (SELECT monthly_limit FROM credit_workspace_limits WHERE workspace_id = ?1) AS admin,
              COALESCE((SELECT used FROM credit_workspace_usage WHERE workspace_id = ?1 AND month = ?2), 0) AS used,
              COALESCE((SELECT held FROM credit_accounts WHERE workspace_id = ?1), 0) AS held`,
    )
    .bind(ws, month)
    .first<{ owner: number | null; owner_at: string | null; admin: number | null; used: number; held: number }>();
  const owner = row?.owner ?? null;
  const admin = row?.admin ?? null;
  const used = row?.used ?? 0;
  const reserved = Math.min(used, row?.held ?? 0);
  const limit = effectiveLimit(owner, admin);
  return {
    month, ownerLimit: owner, ownerUpdatedAt: row?.owner_at ?? null, adminLimit: admin, limit, used, reserved, consumed: used - reserved,
    remaining: limit === null ? null : Math.max(0, limit - used),
    percent: limit === null ? null : limit === 0 ? (used > 0 ? 100 : 0) : Math.min(100, Math.round((used / limit) * 1000) / 10),
  };
}

/** The workspace's counted usage, month by month (newest first, up to 12). History is never deleted. */
export async function monthlyUsage(core: Db, ws: string): Promise<{ month: string; used: number }[]> {
  const { results } = await core.prepare("SELECT month, used FROM credit_workspace_usage WHERE workspace_id = ? ORDER BY month DESC LIMIT 12").bind(ws).all<{ month: string; used: number }>();
  return results;
}

export type HistoryRow = { id: string; scope: "workspace_owner" | "workspace_admin" | "member_limit" | "member_spending"; userId: string | null; member: string | null; previous: number | null; value: number | null; changedBy: string; changer: string | null; reason: string | null; createdAt: string };

export async function limitHistory(core: Db, ws: string, opts: { userId?: string; limit?: number } = {}): Promise<HistoryRow[]> {
  const { results } = await core
    .prepare(
      `SELECT h.id, h.scope, h.user_id AS userId, COALESCE(NULLIF(m.name, ''), m.email) AS member, h.previous, h.value, h.changed_by AS changedBy,
              COALESCE(NULLIF(c.name, ''), c.email) AS changer, h.reason, h.created_at AS createdAt
         FROM credit_limit_history h LEFT JOIN "user" m ON m.id = h.user_id LEFT JOIN "user" c ON c.id = h.changed_by
        WHERE h.workspace_id = ? AND (? IS NULL OR h.user_id = ? OR h.scope IN ('workspace_owner', 'workspace_admin'))
        ORDER BY h.created_at DESC, h.id DESC LIMIT ?`,
    )
    .bind(ws, opts.userId ?? null, opts.userId ?? null, opts.limit ?? 100)
    .all<HistoryRow>();
  return results;
}

/** A history row for a change, written only when the value actually changes; `previous` is read in the same batch. */
export function historyStatement(core: Db, ws: string, scope: HistoryRow["scope"], userId: string | null, previousSql: string, previousBinds: unknown[], value: number | null, by: string, reason: string | null, at: string): DbStatement {
  return core
    .prepare(`INSERT INTO credit_limit_history (id, workspace_id, scope, user_id, previous, value, changed_by, reason, created_at) SELECT ?, ?, ?, ?, p.v, ?, ?, ?, ? FROM (SELECT (${previousSql}) AS v) p WHERE p.v IS NOT ?`)
    .bind(newId(), ws, scope, userId, value, by, reason, at, ...previousBinds, value);
}

const eventStmt = (core: Db, ws: string, by: string, action: string, target: string | null, detail: Record<string, unknown>, at: string) =>
  core.prepare("INSERT INTO workspace_events (id, workspace_id, actor_id, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), ws, by, action, target, JSON.stringify(detail), at);

/** The owner's monthly workspace limit (null removes it). Callers authorise credits.manage_limits first. */
export async function setOwnerLimit(core: Db, ws: string, by: string, raw: unknown) {
  const v = limitValue(raw);
  if (v === "invalid") return { ok: false as const, status: 400 as const, error: `Enter a whole number of credits up to ${MAX_LIMIT.toLocaleString("en-US")}, or leave it empty for no limit.` };
  const at = nowIso();
  const prev = await core.prepare("SELECT monthly_limit AS n FROM credit_workspace_owner_limits WHERE workspace_id = ?").bind(ws).first<{ n: number }>();
  await core.batch([
    historyStatement(core, ws, "workspace_owner", null, "SELECT monthly_limit FROM credit_workspace_owner_limits WHERE workspace_id = ?", [ws], v, by, null, at),
    v === null
      ? core.prepare("DELETE FROM credit_workspace_owner_limits WHERE workspace_id = ?").bind(ws)
      : core
          .prepare("INSERT INTO credit_workspace_owner_limits (workspace_id, monthly_limit, updated_by, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (workspace_id) DO UPDATE SET monthly_limit = excluded.monthly_limit, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
          .bind(ws, v, by, at),
    eventStmt(core, ws, by, v === null ? "credits.owner_limit_removed" : "credits.owner_limit_changed", null, { from: prev?.n ?? null, to: v }, at),
  ]);
  return { ok: true as const };
}

/** A member's spending switch and monthly limit, with history rows for whichever changed. */
export async function setMemberSpending(core: Db, ws: string, userId: string, by: string, v: { spendingEnabled: boolean; monthlyLimit: number | null }) {
  if (!memberLimitValid(v)) return { ok: false as const, status: 400 as const, error: "Enter a whole number of credits, or leave it empty for no limit." };
  const at = nowIso();
  const prev = await core.prepare("SELECT spending_enabled AS s, monthly_limit AS m FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?").bind(ws, userId).first<{ s: number; m: number | null }>();
  const before = { spendingEnabled: prev ? prev.s === 1 : true, monthlyLimit: prev?.m ?? null };
  const action = before.spendingEnabled !== v.spendingEnabled ? (v.spendingEnabled ? "credits.member_spending_resumed" : "credits.member_spending_paused") : "credits.member_limit_changed";
  await core.batch([
    historyStatement(core, ws, "member_spending", userId, "SELECT COALESCE((SELECT spending_enabled FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?), 1)", [ws, userId], v.spendingEnabled ? 1 : 0, by, null, at),
    historyStatement(core, ws, "member_limit", userId, "SELECT monthly_limit FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?", [ws, userId], v.monthlyLimit, by, null, at),
    memberLimitStatement(core, ws, userId, by, v, at),
    eventStmt(core, ws, by, action, userId, { from: before, to: v }, at),
  ]);
  return { ok: true as const };
}
