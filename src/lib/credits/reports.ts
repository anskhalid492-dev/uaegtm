// Read-only credit views for customers and admins (C-43). Every number comes from the ledger,
// lots and holds; nothing is estimated.

import type { Db } from "@/lib/db/types";
import { dubaiMonth } from "./ledger";
import type { EntryType, Product, Source } from "./model";

export type CreditSummary = { available: number; reserved: number; consumed: number; received: number; spendingBlocked: boolean; review: boolean };

export async function creditSummary(core: Db, ws: string, now = new Date()): Promise<CreditSummary> {
  const at = now.toISOString();
  const [lots, acct, sums] = await Promise.all([
    core.prepare("SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)").bind(ws, at).first<{ n: number }>(),
    core.prepare("SELECT held, spending_blocked, review_status FROM credit_accounts WHERE workspace_id = ?").bind(ws).first<{ held: number; spending_blocked: number; review_status: string }>(),
    core
      .prepare("SELECT COALESCE(SUM(charged), 0) AS consumed, COALESCE(SUM(CASE WHEN type = 'grant' THEN amount ELSE 0 END), 0) AS received FROM credit_ledger WHERE workspace_id = ?")
      .bind(ws)
      .first<{ consumed: number; received: number }>(),
  ]);
  // Available excludes credits past their expiry even before the nightly sweep records it.
  return { available: lots?.n ?? 0, reserved: acct?.held ?? 0, consumed: sums?.consumed ?? 0, received: sums?.received ?? 0, spendingBlocked: Boolean(acct?.spending_blocked), review: acct?.review_status === "review" };
}

export type LotView = { id: string; source: Source; granted: number; remaining: number; status: string; expires_at: string | null; campaign: string | null; created_at: string; closed_at: string | null; created_by: string };

export async function listLots(core: Db, ws: string): Promise<LotView[]> {
  const { results } = await core
    .prepare("SELECT id, source, granted, remaining, status, expires_at, campaign, created_at, closed_at, created_by FROM credit_lots WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 200")
    .bind(ws)
    .all<LotView>();
  return results;
}

export async function upcomingExpirations(core: Db, ws: string, days = 60, now = new Date()) {
  const { results } = await core
    .prepare("SELECT id, source, remaining, expires_at FROM credit_lots WHERE workspace_id = ? AND status = 'active' AND remaining > 0 AND expires_at IS NOT NULL AND expires_at > ? AND expires_at <= ? ORDER BY expires_at")
    .bind(ws, now.toISOString(), new Date(now.getTime() + days * 86_400_000).toISOString())
    .all<{ id: string; source: Source; remaining: number; expires_at: string }>();
  return results;
}

export type EntryView = {
  id: string;
  seq: number;
  workspace_id: string;
  workspace_name?: string;
  type: EntryType;
  amount: number;
  held_change: number;
  charged: number;
  balance_after: number;
  actor_type: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_name: string | null;
  product: Product | null;
  action: string | null;
  action_name: string | null;
  reason: string | null;
  related_entry_id: string | null;
  detail: string | null;
  created_at: string;
};

const ENTRY_COLS = `e.id, e.seq, e.workspace_id, w.name AS workspace_name, e.type, e.amount, e.held_change, e.charged, e.balance_after, e.actor_type, e.actor_id,
  CASE WHEN e.actor_type = 'customer' THEN u.email ELSE e.actor_id END AS actor_email, u.name AS actor_name, e.product, e.action, a.name AS action_name, e.reason, e.related_entry_id, e.detail, e.created_at`;
const ENTRY_FROM = `FROM credit_ledger e JOIN workspaces w ON w.id = e.workspace_id LEFT JOIN "user" u ON e.actor_type = 'customer' AND u.id = e.actor_id LEFT JOIN credit_actions a ON a.key = e.action`;

export type EntryFilter = { workspaceId?: string; actorId?: string; type?: string; product?: string; from?: string; to?: string; q?: string; before?: number };
export const PAGE = 50;

/** Newest first, cursor-paged by `seq`. Expiry sweeps and empty system rows are included: it's the full history. */
export async function listEntries(core: Db, f: EntryFilter): Promise<{ rows: EntryView[]; nextBefore: number | null }> {
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    where.push(sql);
    args.push(v);
  };
  if (f.workspaceId) add("e.workspace_id = ?", f.workspaceId);
  if (f.actorId) add("e.actor_id = ?", f.actorId);
  if (f.type) add("e.type = ?", f.type);
  if (f.product) add("e.product = ?", f.product);
  if (f.from) add("e.created_at >= ?", f.from);
  if (f.to) add("e.created_at < ?", f.to);
  if (f.before) add("e.seq < ?", f.before);
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push("(w.name LIKE ? ESCAPE '\\' OR e.id = ? OR e.reason LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR e.actor_id LIKE ? ESCAPE '\\')");
    args.push(like, f.q, like, like, like);
  }
  const { results } = await core
    .prepare(`SELECT ${ENTRY_COLS} ${ENTRY_FROM} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY e.seq DESC LIMIT ${PAGE + 1}`)
    .bind(...args)
    .all<EntryView>();
  const more = results.length > PAGE;
  const rows = results.slice(0, PAGE);
  return { rows, nextBefore: more ? rows[rows.length - 1].seq : null };
}

export async function usageByProduct(core: Db, ws: string, actorId?: string) {
  const { results } = await core
    .prepare(`SELECT product, SUM(charged) AS credits FROM credit_ledger WHERE workspace_id = ? AND charged <> 0 AND product IS NOT NULL ${actorId ? "AND actor_id = ?" : ""} GROUP BY product HAVING SUM(charged) <> 0 ORDER BY credits DESC`)
    .bind(...(actorId ? [ws, actorId] : [ws]))
    .all<{ product: Product; credits: number }>();
  return results;
}

export async function usageByMember(core: Db, ws: string) {
  const { results } = await core
    .prepare(
      `SELECT e.actor_id AS user_id, u.name, u.email, SUM(e.charged) AS credits FROM credit_ledger e LEFT JOIN "user" u ON u.id = e.actor_id
        WHERE e.workspace_id = ? AND e.actor_type = 'customer' AND e.charged <> 0 GROUP BY e.actor_id HAVING SUM(e.charged) <> 0 ORDER BY credits DESC`,
    )
    .bind(ws)
    .all<{ user_id: string; name: string | null; email: string | null; credits: number }>();
  return results;
}

// ---------- admin ----------

export type BalanceRow = { workspace_id: string; name: string; status: string; available: number; reserved: number; consumed: number; received: number; spending_blocked: number; review_status: string; updated_at: string | null };

export async function listBalances(core: Db, q: string, flag: string, now = new Date()): Promise<BalanceRow[]> {
  const like = `%${q.trim().slice(0, 100).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { results } = await core
    .prepare(
      `SELECT w.id AS workspace_id, w.name, w.status,
              (SELECT COALESCE(SUM(remaining), 0) FROM credit_lots l WHERE l.workspace_id = w.id AND l.status = 'active' AND (l.expires_at IS NULL OR l.expires_at > ?1)) AS available,
              COALESCE(a.held, 0) AS reserved,
              (SELECT COALESCE(SUM(charged), 0) FROM credit_ledger e WHERE e.workspace_id = w.id) AS consumed,
              (SELECT COALESCE(SUM(amount), 0) FROM credit_ledger e WHERE e.workspace_id = w.id AND e.type = 'grant') AS received,
              COALESCE(a.spending_blocked, 0) AS spending_blocked, COALESCE(a.review_status, 'none') AS review_status, a.updated_at
         FROM workspaces w LEFT JOIN credit_accounts a ON a.workspace_id = w.id
        WHERE w.status <> 'deleted' AND (?2 = '' OR w.name LIKE ?3 ESCAPE '\\')
          AND (?4 = '' OR (?4 = 'review' AND a.review_status = 'review') OR (?4 = 'blocked' AND a.spending_blocked = 1) OR (?4 = 'credits' AND a.balance + a.held > 0))
        ORDER BY a.updated_at IS NULL, a.updated_at DESC, w.created_at DESC LIMIT 200`,
    )
    .bind(now.toISOString(), q.trim(), like, ["review", "blocked", "credits"].includes(flag) ? flag : "")
    .all<BalanceRow>();
  return results;
}

export type HoldView = { id: string; workspace_id: string; workspace_name: string; amount: number; status: string; action: string; action_name: string | null; actor_email: string | null; deadline: string; created_at: string; closed_at: string | null; charged: number | null };

export async function listHolds(core: Db, f: { workspaceId?: string; status?: string }): Promise<HoldView[]> {
  const { results } = await core
    .prepare(
      `SELECT h.id, h.workspace_id, w.name AS workspace_name, h.amount, h.status, h.action, a.name AS action_name, u.email AS actor_email, h.deadline, h.created_at, h.closed_at, h.charged
         FROM credit_holds h JOIN workspaces w ON w.id = h.workspace_id LEFT JOIN credit_actions a ON a.key = h.action LEFT JOIN "user" u ON u.id = h.actor_id
        WHERE (?1 = '' OR h.workspace_id = ?1) AND (?2 = '' OR h.status = ?2) ORDER BY h.created_at DESC LIMIT 200`,
    )
    .bind(f.workspaceId ?? "", f.status ?? "")
    .all<HoldView>();
  return results;
}

export async function listFailures(core: Db, ws?: string) {
  const { results } = await core
    .prepare(
      `SELECT f.id, f.workspace_id, w.name AS workspace_name, f.actor_id, u.email AS actor_email, f.action, f.code, f.detail, f.created_at
         FROM credit_failures f LEFT JOIN workspaces w ON w.id = f.workspace_id LEFT JOIN "user" u ON u.id = f.actor_id
        WHERE (?1 = '' OR f.workspace_id = ?1) ORDER BY f.created_at DESC LIMIT 200`,
    )
    .bind(ws ?? "")
    .all<{ id: string; workspace_id: string | null; workspace_name: string | null; actor_id: string | null; actor_email: string | null; action: string | null; code: string; detail: string | null; created_at: string }>();
  return results;
}

export async function listShortfalls(core: Db, ws?: string) {
  const { results } = await core
    .prepare(
      `SELECT s.id, s.workspace_id, w.name AS workspace_name, s.lot_id, s.amount, s.reason, s.status, s.resolution, s.created_at, s.resolved_at, s.resolved_by
         FROM credit_shortfalls s JOIN workspaces w ON w.id = s.workspace_id WHERE (?1 = '' OR s.workspace_id = ?1) ORDER BY s.status = 'open' DESC, s.created_at DESC LIMIT 200`,
    )
    .bind(ws ?? "")
    .all<{ id: string; workspace_id: string; workspace_name: string; lot_id: string; amount: number; reason: string; status: string; resolution: string | null; created_at: string; resolved_at: string | null; resolved_by: string | null }>();
  return results;
}

export type ReconRow = { workspace_id: string; name: string; balance: number; held: number; ledger_balance: number; ledger_held: number; lots_remaining: number; open_holds: number; ok: boolean };

/**
 * Checks every workspace's cached balance against its history: balance = SUM(ledger.amount)
 * = SUM(active lot remaining) and held = SUM(held_change) = SUM(open holds). Reports only.
 */
export async function reconcile(core: Db, ws?: string): Promise<ReconRow[]> {
  const { results } = await core
    .prepare(
      `SELECT a.workspace_id, w.name, a.balance, a.held,
              (SELECT COALESCE(SUM(amount), 0) FROM credit_ledger e WHERE e.workspace_id = a.workspace_id) AS ledger_balance,
              (SELECT COALESCE(SUM(held_change), 0) FROM credit_ledger e WHERE e.workspace_id = a.workspace_id) AS ledger_held,
              (SELECT COALESCE(SUM(remaining), 0) FROM credit_lots l WHERE l.workspace_id = a.workspace_id AND l.status = 'active') AS lots_remaining,
              (SELECT COALESCE(SUM(amount), 0) FROM credit_holds h WHERE h.workspace_id = a.workspace_id AND h.status = 'held') AS open_holds
         FROM credit_accounts a JOIN workspaces w ON w.id = a.workspace_id WHERE (?1 = '' OR a.workspace_id = ?1) ORDER BY w.name`,
    )
    .bind(ws ?? "")
    .all<Omit<ReconRow, "ok">>();
  return results.map((r) => ({ ...r, ok: r.balance === r.ledger_balance && r.balance === r.lots_remaining && r.held === r.ledger_held && r.held === r.open_holds }));
}

/** Members with their spending switch, monthly limit and this month's usage (UAE month). Read-only. */
export async function memberLimits(core: Db, ws: string, now = new Date()) {
  const { results } = await core
    .prepare(
      `SELECT m.user_id AS userId, u.name, u.email, m.role,
              COALESCE(l.spending_enabled, 1) AS enabled, l.monthly_limit AS monthlyLimit, COALESCE(g.used, 0) AS usedThisMonth,
              l.updated_by AS updatedBy, l.updated_at AS updatedAt
         FROM workspace_members m JOIN "user" u ON u.id = m.user_id
         LEFT JOIN credit_member_limits l ON l.workspace_id = m.workspace_id AND l.user_id = m.user_id
         LEFT JOIN credit_member_usage g ON g.workspace_id = m.workspace_id AND g.user_id = m.user_id AND g.month = ?
        WHERE m.workspace_id = ?
        ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.email`,
    )
    .bind(dubaiMonth(now), ws)
    .all<{ userId: string; name: string; email: string; role: string; enabled: number; monthlyLimit: number | null; usedThisMonth: number; updatedBy: string | null; updatedAt: string | null }>();
  return results.map(({ enabled, ...r }) => ({ ...r, spendingEnabled: enabled === 1 }));
}

/**
 * Where credits stand across every workspace (admin redesign): spendable credits by where they came from,
 * credits held for running jobs, credits used, and credits that expired. Read from lots, accounts and the
 * ledger in one read each; nothing here writes or estimates.
 */
export type CreditComposition = { purchased: number; trial: number; granted: number; other: number; reserved: number; used: number; expired: number };

export async function creditComposition(core: Db, now = new Date()): Promise<CreditComposition> {
  const at = now.toISOString();
  const [lots, acct, ledger] = await Promise.all([
    core
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN source = 'purchase' THEN remaining END), 0) AS purchased,
                COALESCE(SUM(CASE WHEN source = 'trial' THEN remaining END), 0) AS trial,
                COALESCE(SUM(CASE WHEN source = 'admin_grant' THEN remaining END), 0) AS granted,
                COALESCE(SUM(CASE WHEN source NOT IN ('purchase', 'trial', 'admin_grant') THEN remaining END), 0) AS other
           FROM credit_lots WHERE status = 'active' AND (expires_at IS NULL OR expires_at > ?)`,
      )
      .bind(at)
      .first<{ purchased: number; trial: number; granted: number; other: number }>(),
    core.prepare("SELECT COALESCE(SUM(held), 0) AS held FROM credit_accounts").first<{ held: number }>(),
    core
      .prepare("SELECT COALESCE(SUM(charged), 0) AS used, COALESCE(-SUM(CASE WHEN type = 'expire' THEN amount END), 0) AS expired FROM credit_ledger")
      .first<{ used: number; expired: number }>(),
  ]);
  return {
    purchased: Number(lots?.purchased ?? 0),
    trial: Number(lots?.trial ?? 0),
    granted: Number(lots?.granted ?? 0),
    other: Number(lots?.other ?? 0),
    reserved: Number(acct?.held ?? 0),
    used: Number(ledger?.used ?? 0),
    expired: Number(ledger?.expired ?? 0),
  };
}
