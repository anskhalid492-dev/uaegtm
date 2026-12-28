// Admin dashboard figures (W3.1). Read-only COUNT/SUM queries on the core database; nothing here
// writes. Warnings come only from real conditions in these figures (never invented). Record counts in
// the B2B and local databases are not read here (large tables, billable reads): the dashboard links to
// Data overview instead.
import type { Db } from "../db/types";

export type Overview = {
  customers: number;
  workspaces: { active: number; suspended: number };
  members: number;
  sources: { pending: number; approved: number; restricted: number; publishable: number };
  credits: { outstanding: number; held: number; grantedThisMonth: number; usedThisMonth: number };
  workspacesFlagged: { spendingBlocked: number; review: number };
  billing: { pendingOrders: number; failedEvents: number; openReviews: number; openDisputes: number };
  imports: { running: number; failed: number };
  backups: { lastSucceededAt: string | null; failedLast7Days: number };
};

/** First instant of the month (UTC) containing `now`, ISO-8601. */
export function monthStart(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

// Import statuses that mean work is in progress (see import_jobs CHECK in migrations/core).
export const RUNNING_IMPORT_STATUSES = ["analyzing", "validating", "processing"] as const;

export async function readOverview(core: Db, now = new Date()): Promise<Overview> {
  const month = monthStart(now);
  const week = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const one = <T>(sql: string, ...args: unknown[]) => core.prepare(sql).bind(...args).first<T>();
  const n = (sql: string, ...args: unknown[]) => one<{ n: number | null }>(sql, ...args).then((r) => Number(r?.n ?? 0));
  const running = RUNNING_IMPORT_STATUSES.map(() => "?").join(", ");

  const [customers, ws, members, src, acct, granted, used, billing, imports, lastBackup, failedBackups] = await Promise.all([
    n(`SELECT COUNT(*) AS n FROM "user"`),
    one<{ active: number | null; suspended: number | null }>(
      "SELECT SUM(status = 'active') AS active, SUM(status = 'suspended') AS suspended FROM workspaces",
    ),
    n("SELECT COUNT(*) AS n FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE w.status != 'deleted'"),
    one<{ pending: number | null; approved: number | null; restricted: number | null; publishable: number | null }>(
      `SELECT SUM(usage_permission = 'pending') AS pending, SUM(usage_permission = 'approved') AS approved,
              SUM(usage_permission = 'restricted') AS restricted, SUM(publish_allowed = 1) AS publishable
       FROM data_sources WHERE status = 'active'`,
    ),
    one<{ balance: number | null; held: number | null; blocked: number | null; review: number | null }>(
      `SELECT SUM(balance) AS balance, SUM(held) AS held, SUM(spending_blocked = 1) AS blocked, SUM(review_status = 'review') AS review
       FROM credit_accounts`,
    ),
    n("SELECT SUM(amount) AS n FROM credit_ledger WHERE type = 'grant' AND created_at >= ?", month),
    // Credits charged for actions this month (same measure as "consumed" on the credits pages).
    n("SELECT SUM(charged) AS n FROM credit_ledger WHERE created_at >= ?", month),
    one<{ pending: number | null; failed: number | null; reviews: number | null; disputes: number | null }>(
      `SELECT (SELECT COUNT(*) FROM billing_orders WHERE status IN ('created', 'pending', 'needs_review')) AS pending,
              (SELECT COUNT(*) FROM billing_events WHERE status = 'failed') AS failed,
              (SELECT COUNT(*) FROM billing_reviews WHERE status = 'open') AS reviews,
              (SELECT COUNT(*) FROM billing_disputes WHERE status = 'open') AS disputes`,
    ),
    one<{ running: number | null; failed: number | null }>(
      `SELECT SUM(status IN (${running})) AS running, SUM(status = 'failed') AS failed FROM import_jobs`,
      ...RUNNING_IMPORT_STATUSES,
    ),
    one<{ at: string | null }>("SELECT MAX(finished_at) AS at FROM backup_runs WHERE status = 'succeeded'"),
    n("SELECT COUNT(*) AS n FROM backup_runs WHERE status = 'failed' AND started_at >= ?", week),
  ]);

  return {
    customers,
    workspaces: { active: Number(ws?.active ?? 0), suspended: Number(ws?.suspended ?? 0) },
    members,
    sources: {
      pending: Number(src?.pending ?? 0),
      approved: Number(src?.approved ?? 0),
      restricted: Number(src?.restricted ?? 0),
      publishable: Number(src?.publishable ?? 0),
    },
    credits: { outstanding: Number(acct?.balance ?? 0), held: Number(acct?.held ?? 0), grantedThisMonth: granted, usedThisMonth: used },
    workspacesFlagged: { spendingBlocked: Number(acct?.blocked ?? 0), review: Number(acct?.review ?? 0) },
    billing: {
      pendingOrders: Number(billing?.pending ?? 0),
      failedEvents: Number(billing?.failed ?? 0),
      openReviews: Number(billing?.reviews ?? 0),
      openDisputes: Number(billing?.disputes ?? 0),
    },
    imports: { running: Number(imports?.running ?? 0), failed: Number(imports?.failed ?? 0) },
    backups: { lastSucceededAt: lastBackup?.at ?? null, failedLast7Days: failedBackups },
  };
}

export type Warning = { id: string; level: "error" | "warn"; title: string; href: string };

export type WarningInputs = {
  overview: Overview;
  /** Suppression key loads (fail closed without it). */
  privacyKeyOk: boolean;
  /** Pre-launch safeguards that fail; only passed for production, where they must all pass. */
  failedSafeguards: number;
  now: Date;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Warnings from real conditions only; an empty environment has none apart from missing setup. */
export function overviewWarnings({ overview: o, privacyKeyOk, failedSafeguards, now }: WarningInputs): Warning[] {
  const w: Warning[] = [];
  if (!privacyKeyOk) w.push({ id: "privacy-key", level: "error", title: "Suppression hashing key isn't set: imports and privacy checks will refuse to run", href: "/admin/system-health" });
  if (failedSafeguards > 0) w.push({ id: "safeguards", level: "error", title: `${plural(failedSafeguards, "pre-launch safeguard isn't", "pre-launch safeguards aren't")} met`, href: "/admin/system-health" });
  if (o.billing.openReviews > 0) w.push({ id: "billing-reviews", level: "warn", title: `${plural(o.billing.openReviews, "billing review is", "billing reviews are")} waiting for a decision`, href: "/admin/billing/reviews" });
  if (o.billing.failedEvents > 0) w.push({ id: "billing-events", level: "error", title: `${plural(o.billing.failedEvents, "payment event", "payment events")} failed to process`, href: "/admin/billing/events?status=failed" });
  if (o.billing.openDisputes > 0) w.push({ id: "billing-disputes", level: "warn", title: `${plural(o.billing.openDisputes, "payment dispute is", "payment disputes are")} open`, href: "/admin/billing/payments?show=disputed" });
  if (o.sources.pending > 0) w.push({ id: "sources-pending", level: "warn", title: `${plural(o.sources.pending, "data source is", "data sources are")} waiting for a usage decision`, href: "/admin/data-sources?usage=pending&status=active" });
  if (o.imports.failed > 0) w.push({ id: "imports-failed", level: "warn", title: `${plural(o.imports.failed, "import has", "imports have")} failed`, href: "/admin/imports?status=failed" });
  if (o.backups.failedLast7Days > 0) w.push({ id: "backups-failed", level: "error", title: `${plural(o.backups.failedLast7Days, "backup", "backups")} failed in the last 7 days`, href: "/admin/backups" });
  // Monthly backups (C-52): warn when the newest successful one is older than ~5 weeks.
  const last = o.backups.lastSucceededAt ? Date.parse(o.backups.lastSucceededAt) : null;
  if (last !== null && now.getTime() - last > 35 * 86_400_000) w.push({ id: "backups-stale", level: "warn", title: "No successful backup in the last 35 days", href: "/admin/backups" });
  if (o.workspacesFlagged.spendingBlocked > 0) w.push({ id: "spending-blocked", level: "warn", title: `${plural(o.workspacesFlagged.spendingBlocked, "workspace has", "workspaces have")} spending paused`, href: "/admin/credits?flag=blocked" });
  if (o.workspacesFlagged.review > 0) w.push({ id: "credit-review", level: "warn", title: `${plural(o.workspacesFlagged.review, "workspace is", "workspaces are")} flagged for credit review`, href: "/admin/credits?flag=review" });
  return w;
}
