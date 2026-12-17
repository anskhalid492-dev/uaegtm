// Read-only billing queries for the admin Billing pages (W3.6, C-67 decision 1). Nothing here writes.
// Rows carry ids, amounts, statuses and workspace names only: no buyer email or other personal data
// (P4-5). Changes go through the existing actions in POST /api/admin/billing (refund, decide,
// retry_event), which keep their own checks and audit entries.
import type { Db } from "@/lib/db/types";
import { takebackBasis, type TakebackBasis } from "./core";

export const BILLING_PAGE = 50;

function clauses() {
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => {
    where.push(sql);
    args.push(...v);
  };
  return { where, args, add };
}

/** Cursor = `created_at|id` of the last row shown. */
type Page<T> = { rows: T[]; next: string | null };

async function paged<T extends { id: string }>(
  core: Db,
  base: string,
  at: string,
  where: string[],
  args: unknown[],
  before: string | undefined,
): Promise<Page<T>> {
  const [ts, id] = before?.split("|") ?? [];
  const w = [...where];
  const a = [...args];
  if (ts && id) {
    w.push(`(${at}, x.id) < (?, ?)`);
    a.push(ts, id);
  }
  const { results } = await core
    .prepare(`${base}${w.length ? ` WHERE ${w.join(" AND ")}` : ""} ORDER BY ${at} DESC, x.id DESC LIMIT ${BILLING_PAGE + 1}`)
    .bind(...a)
    .all<T & { cursorAt: string }>();
  const rows = results.slice(0, BILLING_PAGE);
  const last = rows.at(-1);
  return { rows, next: results.length > BILLING_PAGE && last ? `${last.cursorAt}|${last.id}` : null };
}

// ---------- orders ----------

export const ORDER_STATUSES = ["created", "pending", "paid", "failed", "expired", "cancelled", "needs_review"] as const;
export type OrderRow = {
  id: string; workspaceId: string; workspaceName: string | null; provider: string; credits: number; amountMinor: number; currency: string;
  mode: string; environment: string; status: string; reviewReason: string | null; createdAt: string; paidAt: string | null; paymentId: string | null; cursorAt: string;
};

export function listOrders(core: Db, f: { status?: string; workspaceId?: string; before?: string }) {
  const { where, args, add } = clauses();
  if (f.status) add("x.status = ?", f.status);
  if (f.workspaceId) add("x.workspace_id = ?", f.workspaceId);
  return paged<OrderRow>(
    core,
    `SELECT x.id, x.workspace_id AS workspaceId, w.name AS workspaceName, x.provider, x.credits, x.amount_minor AS amountMinor, x.currency, x.mode, x.environment,
            x.status, x.review_reason AS reviewReason, x.created_at AS createdAt, x.paid_at AS paidAt, x.created_at AS cursorAt,
            (SELECT p.id FROM billing_payments p WHERE p.order_id = x.id LIMIT 1) AS paymentId
       FROM billing_orders x LEFT JOIN workspaces w ON w.id = x.workspace_id`,
    "x.created_at",
    where,
    args,
    f.before,
  );
}

// ---------- payments ----------

export type PaymentRow = {
  id: string; workspaceId: string; workspaceName: string | null; orderId: string; provider: string; providerPaymentId: string; amountMinor: number; currency: string;
  creditsGranted: number; refundedMinor: number; disputed: number; openDisputes: number; createdAt: string; cursorAt: string;
};

const PAYMENT_SELECT = `SELECT x.id, x.workspace_id AS workspaceId, w.name AS workspaceName, x.order_id AS orderId, x.provider, x.provider_payment_id AS providerPaymentId,
        x.amount_minor AS amountMinor, x.currency, x.credits_granted AS creditsGranted, x.refunded_minor AS refundedMinor, x.disputed,
        (SELECT COUNT(*) FROM billing_disputes d WHERE d.payment_id = x.id AND d.status = 'open') AS openDisputes,
        x.created_at AS createdAt, x.created_at AS cursorAt
   FROM billing_payments x LEFT JOIN workspaces w ON w.id = x.workspace_id`;

export function listPayments(core: Db, f: { workspaceId?: string; refunded?: boolean; disputed?: boolean; before?: string }) {
  const { where, args, add } = clauses();
  if (f.workspaceId) add("x.workspace_id = ?", f.workspaceId);
  if (f.refunded) add("x.refunded_minor > 0");
  if (f.disputed) add("EXISTS (SELECT 1 FROM billing_disputes d WHERE d.payment_id = x.id)");
  return paged<PaymentRow>(core, PAYMENT_SELECT, "x.created_at", where, args, f.before);
}

export type RefundRow = { id: string; amountMinor: number; currency: string; status: string; initiatedBy: string; reason: string | null; createdAt: string };
export type DisputeRow = { id: string; amountMinor: number; currency: string; status: string; createdAt: string; updatedAt: string };

export type PaymentDetail = PaymentRow & { refunds: RefundRow[]; disputes: DisputeRow[]; reviews: ReviewRow[]; basis: TakebackBasis; lotRemaining: number | null };

export async function getPayment(core: Db, id: string): Promise<PaymentDetail | null> {
  const p = await core.prepare(`${PAYMENT_SELECT} WHERE x.id = ?`).bind(id).first<PaymentRow>();
  if (!p) return null;
  const [refunds, disputes, reviews, basis, lot] = await Promise.all([
    core
      .prepare("SELECT id, amount_minor AS amountMinor, currency, status, initiated_by AS initiatedBy, reason, created_at AS createdAt FROM billing_refunds WHERE payment_id = ? ORDER BY created_at")
      .bind(id)
      .all<RefundRow>(),
    core
      .prepare("SELECT id, amount_minor AS amountMinor, currency, status, created_at AS createdAt, updated_at AS updatedAt FROM billing_disputes WHERE payment_id = ? ORDER BY created_at")
      .bind(id)
      .all<DisputeRow>(),
    listReviews(core, { paymentId: id }),
    takebackBasis(core, id),
    core.prepare("SELECT l.remaining FROM billing_payments p JOIN credit_lots l ON l.id = p.credit_lot_id WHERE p.id = ?").bind(id).first<{ remaining: number }>(),
  ]);
  return { ...p, refunds: refunds.results, disputes: disputes.results, reviews: reviews.rows, basis, lotRemaining: lot?.remaining ?? null };
}

// ---------- reviews ----------

export const REVIEW_KIND_LABELS: Record<string, string> = {
  refund_takeback: "Take back credits after a refund",
  dispute_takeback: "Take back credits after a lost dispute",
  dispute_won: "Dispute won: lift the spending pause",
  duplicate: "Duplicate payment",
  mismatch: "Payment doesn't match the order",
  unmatched: "Provider record not matched",
};

export type DecisionRow = { id: string; adminEmail: string; decision: string; proposedCredits: number; approvedCredits: number; reason: string; ledgerEntryId: string | null; createdAt: string };
export type ReviewRow = {
  id: string; kind: string; workspaceId: string | null; workspaceName: string | null; paymentId: string | null; orderId: string | null; sourceRef: string;
  proposedCredits: number; basis: string | null; status: string; createdAt: string; decidedAt: string | null; decisions: DecisionRow[]; cursorAt: string;
};

export async function listReviews(core: Db, f: { status?: "open" | "decided"; workspaceId?: string; paymentId?: string; before?: string }) {
  const { where, args, add } = clauses();
  if (f.status) add("x.status = ?", f.status);
  if (f.workspaceId) add("x.workspace_id = ?", f.workspaceId);
  if (f.paymentId) add("x.payment_id = ?", f.paymentId);
  const page = await paged<Omit<ReviewRow, "decisions">>(
    core,
    `SELECT x.id, x.kind, x.workspace_id AS workspaceId, w.name AS workspaceName, x.payment_id AS paymentId, x.order_id AS orderId, x.source_ref AS sourceRef,
            x.proposed_credits AS proposedCredits, x.basis, x.status, x.created_at AS createdAt, x.decided_at AS decidedAt, x.created_at AS cursorAt
       FROM billing_reviews x LEFT JOIN workspaces w ON w.id = x.workspace_id`,
    "x.created_at",
    where,
    args,
    f.before,
  );
  const ids = page.rows.map((r) => r.id);
  const decisions = ids.length
    ? (
        await core
          .prepare(
            `SELECT id, review_id AS reviewId, admin_email AS adminEmail, decision, proposed_credits AS proposedCredits, approved_credits AS approvedCredits, reason,
                    ledger_entry_id AS ledgerEntryId, created_at AS createdAt
               FROM billing_review_decisions WHERE review_id IN (${ids.map(() => "?").join(", ")}) ORDER BY created_at`,
          )
          .bind(...ids)
          .all<DecisionRow & { reviewId: string }>()
      ).results
    : [];
  return { rows: page.rows.map((r) => ({ ...r, decisions: decisions.filter((d) => d.reviewId === r.id) })), next: page.next };
}

// ---------- webhook events ----------

export const EVENT_STATUSES = ["received", "processed", "ignored", "unmatched", "failed"] as const;
export type EventRow = { id: string; provider: string; eventId: string; type: string; mode: string; objectId: string | null; receivedAt: string; status: string; attempts: number; lastError: string | null; processedAt: string | null; cursorAt: string };

export function listEvents(core: Db, f: { status?: string; before?: string }) {
  const { where, args, add } = clauses();
  if (f.status) add("x.status = ?", f.status);
  return paged<EventRow>(
    core,
    `SELECT x.id, x.provider, x.event_id AS eventId, x.type, x.mode, x.object_id AS objectId, x.received_at AS receivedAt, x.status, x.attempts, x.last_error AS lastError,
            x.processed_at AS processedAt, x.received_at AS cursorAt FROM billing_events x`,
    "x.received_at",
    where,
    args,
    f.before,
  );
}

// ---------- overview and inferred reconciliation (decision 7) ----------

export type BillingCounts = {
  orders: Record<string, number>;
  payments: number;
  refunds: number;
  openDisputes: number;
  openReviews: number;
  failedEvents: number;
  /** Inferred from records (no stored run results): orders still open 10+ minutes after creation. */
  staleOpenOrders: number;
  /** Inferred: events received but not processed 15+ minutes later. */
  unprocessedEvents: number;
  /** Inferred: payments where the credits granted no longer match a lot or a ledger entry. */
  paymentsWithoutGrant: number;
};

export async function billingCounts(core: Db, now = new Date()): Promise<BillingCounts> {
  const tenMin = new Date(now.getTime() - 10 * 60_000).toISOString();
  const fifteen = new Date(now.getTime() - 15 * 60_000).toISOString();
  const n = (sql: string, ...a: unknown[]) => core.prepare(sql).bind(...a).first<{ n: number }>().then((r) => Number(r?.n ?? 0));
  const [orders, payments, refunds, openDisputes, openReviews, failedEvents, staleOpenOrders, unprocessedEvents, paymentsWithoutGrant] = await Promise.all([
    core.prepare("SELECT status, COUNT(*) AS n FROM billing_orders GROUP BY status").all<{ status: string; n: number }>(),
    n("SELECT COUNT(*) AS n FROM billing_payments"),
    n("SELECT COUNT(*) AS n FROM billing_refunds"),
    n("SELECT COUNT(*) AS n FROM billing_disputes WHERE status = 'open'"),
    n("SELECT COUNT(*) AS n FROM billing_reviews WHERE status = 'open'"),
    n("SELECT COUNT(*) AS n FROM billing_events WHERE status = 'failed'"),
    n("SELECT COUNT(*) AS n FROM billing_orders WHERE status IN ('created', 'pending') AND created_at < ?", tenMin),
    n("SELECT COUNT(*) AS n FROM billing_events WHERE status = 'received' AND received_at < ?", fifteen),
    n(
      `SELECT COUNT(*) AS n FROM billing_payments p
        WHERE p.credits_granted > 0 AND (p.credit_lot_id IS NULL OR p.ledger_entry_id IS NULL
          OR NOT EXISTS (SELECT 1 FROM credit_lots l WHERE l.id = p.credit_lot_id AND l.granted = p.credits_granted))`,
    ),
  ]);
  return {
    orders: Object.fromEntries(orders.results.map((r) => [r.status, Number(r.n)])),
    payments,
    refunds,
    openDisputes,
    openReviews,
    failedEvents,
    staleOpenOrders,
    unprocessedEvents,
    paymentsWithoutGrant,
  };
}
