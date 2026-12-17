// Billing core (Phase 4.1a; C-59, C-60, C-61). Provider-independent.
//
// Credits are granted ONLY here, ONLY after the provider's API confirms the payment, and only when
// payment, order, workspace, amount, currency and environment all match (P4-1). The grant and the
// payment row commit in one batch; the ledger's idempotency key `billing:<provider>:<payment id>`
// and UNIQUE(provider, provider_payment_id) make several notifications for one payment grant once.
//
// Refunds and lost disputes never take credits automatically (B3): they open review actions with
// a proposal computed on cumulative totals (P4-2). An admin approves, reduces or dismisses (P4-3);
// each decision is append-only and commits with its ledger change in one batch.

import { auditStatement } from "@/lib/audit/log";
import { CONTROL_REASON_MIN } from "@/lib/credits/model";
import { grant, setSpendingBlocked, takeBackCredits } from "@/lib/credits/ledger";
import { expiryFor, getPolicies } from "@/lib/credits/settings";
import { nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { ProviderError, toHex, type BillingProvider, type CheckoutFacts, type DisputeFacts, type Mode, type RefundFacts, type VerifiedEvent } from "./provider";
import { environmentGate, type Provider } from "./settings";

export type BillingDeps = {
  core: Db;
  appEnv: string | undefined;
  /** Adapters available here (secrets present and test keys only). */
  providers: Partial<Record<Provider, BillingProvider>>;
  now?: () => Date;
};

/** This environment only ever runs in test mode (C-61). */
export const ENV_MODE: Mode = "test";
const clock = (d: BillingDeps) => (d.now ?? (() => new Date()))();
const rid = (p: string) => `${p}_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
/** Deterministic payment row id: the same provider payment always maps to the same row. */
export const paymentRowId = async (provider: Provider, providerPaymentId: string) =>
  `pay_${toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${provider}:${providerPaymentId}`)))).slice(0, 24)}`;
export const grantKey = (provider: Provider, providerPaymentId: string) => `billing:${provider}:${providerPaymentId}`;

// ---------- webhook intake (proposal §7.1) ----------

export const MAX_BODY_BYTES = 256 * 1024;

export type IntakeResult = { status: number; body?: Record<string, unknown>; eventRowId?: string; reason?: string };

/** Reads at most `limit` bytes; null when the body is larger. */
async function readLimited(req: Request, limit: number): Promise<string | null> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > limit) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    all.set(c, o);
    o += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

/**
 * Checks a webhook request in the order of proposal §7.1 (cheapest first) and stores metadata only.
 * Nothing is written before the signature and the mode are verified. Duplicates are a no-op 200 so
 * providers stop retrying; nothing is processed twice.
 */
export async function intakeWebhook(core: Db, provider: BillingProvider, req: Request, secrets: string[], now: Date): Promise<IntakeResult> {
  if (req.method !== "POST") return { status: 405, reason: "method" };
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return { status: 415, reason: "content_type" };
  const raw = await readLimited(req, MAX_BODY_BYTES);
  if (raw === null) return { status: 413, reason: "too_large" };
  if (provider.signatureHeaders.some((h) => !req.headers.get(h))) return { status: 400, reason: "missing_signature" };
  if (!secrets.length) return { status: 503, reason: "not_configured" };
  const v = await provider.verify(raw, req.headers, secrets, now);
  if ("error" in v) return { status: 400, reason: v.error };
  if (v.mode !== ENV_MODE) return { status: 400, reason: "mode_mismatch" };
  const stored = await storeEvent(core, provider.name, v, now);
  if (!stored) return { status: 200, body: { received: true, duplicate: true }, reason: "duplicate" };
  return { status: 200, body: { received: true }, eventRowId: stored };
}

async function storeEvent(core: Db, provider: Provider, v: VerifiedEvent, now: Date): Promise<string | null> {
  const id = rid("evt");
  const row = await core
    .prepare(
      `INSERT INTO billing_events (id, provider, event_id, type, mode, object_id, received_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'received')
       ON CONFLICT (provider, event_id) DO NOTHING RETURNING id`,
    )
    .bind(id, provider, v.eventId, v.type, v.mode, v.objectId, now.toISOString())
    .first<{ id: string }>();
  return row?.id ?? null;
}

// ---------- processing ----------

type EventRow = { id: string; provider: Provider; event_id: string; type: string; mode: Mode; object_id: string | null; status: string; attempts: number };
type OrderRow = { id: string; workspace_id: string; pack_id: string; provider: Provider; credits: number; amount_minor: number; currency: string; mode: Mode; environment: string; status: string; provider_session_id: string | null };

export type ProcessResult = { status: "processed" | "ignored" | "unmatched" | "failed" | "skipped"; detail?: string };
type Applied = { status: "processed" | "unmatched" | "deferred"; detail?: string };
/** Attempts before a refund/dispute for an unknown payment becomes an unmatched review. */
export const UNKNOWN_PAYMENT_RETRIES = 4;
/** Reconciliation leaves provider items this recent to their webhooks before calling them unmatched. */
export const UNMATCHED_GRACE_MS = 60 * 60_000;

/** Processes one stored event. Safe to run more than once and concurrently. */
export async function processEvent(deps: BillingDeps, eventRowId: string): Promise<ProcessResult> {
  const { core } = deps;
  const ev = await core.prepare("SELECT id, provider, event_id, type, mode, object_id, status, attempts FROM billing_events WHERE id = ?").bind(eventRowId).first<EventRow>();
  if (!ev || ev.status === "processed" || ev.status === "ignored") return { status: "skipped" };
  // Events concern money already taken: processed even when new purchases are switched off.
  const gate = environmentGate(deps.appEnv);
  if (!gate.ok) return finish(core, ev, "failed", gate.code);
  const p = deps.providers[ev.provider];
  if (!p) return finish(core, ev, "failed", "provider_unavailable");
  const kind = p.classify(ev.type);
  if (kind === "ignore" || !ev.object_id) return finish(core, ev, "ignored");
  try {
    // Refund or dispute for a payment we haven't recorded yet (its webhook may still be on the way):
    // retried by reconciliation, and only after UNKNOWN_PAYMENT_RETRIES attempts reviewed as unmatched.
    const opts = { deferUnknown: ev.attempts + 1 < UNKNOWN_PAYMENT_RETRIES };
    const r = kind === "checkout" ? await onCheckout(deps, p, ev.object_id) : kind === "refund" ? await onRefund(deps, p, ev.object_id, opts) : await onDispute(deps, p, ev.object_id, opts);
    if (r.status === "deferred") return finish(core, ev, "failed", "payment_not_recorded_yet");
    return finish(core, ev, r.status, r.detail);
  } catch (e) {
    const code = e instanceof ProviderError ? `provider_${e.code}` : String((e as Error)?.message ?? e).slice(0, 80);
    return finish(core, ev, "failed", code);
  }
}

async function finish(core: Db, ev: EventRow, status: Exclude<ProcessResult["status"], "skipped">, detail?: string): Promise<ProcessResult> {
  await core
    .prepare("UPDATE billing_events SET status = ?, attempts = attempts + 1, last_error = ?, processed_at = ? WHERE id = ? AND status NOT IN ('processed', 'ignored')")
    .bind(status, status === "processed" || status === "ignored" ? null : (detail ?? null), nowIso(), ev.id)
    .run();
  return { status, detail };
}

/** Re-fetched checkout → grant if (and only if) everything matches our order. */
async function onCheckout(deps: BillingDeps, p: BillingProvider, sessionId: string): Promise<Applied> {
  const facts = await p.getCheckout(sessionId);
  const order = await deps.core
    .prepare("SELECT id, workspace_id, pack_id, provider, credits, amount_minor, currency, mode, environment, status, provider_session_id FROM billing_orders WHERE provider = ? AND provider_session_id = ?")
    .bind(p.name, facts.sessionId)
    .first<OrderRow>();
  if (!order) {
    // A paid session we never created: an admin looks at it; nothing is granted.
    if (facts.status === "paid") await openUnmatchedReview(deps, p.name, "checkout", facts.sessionId, "unknown_session");
    return { status: "unmatched", detail: "unknown_session" };
  }
  return settleCheckout(deps, p.name, order, facts);
}

/**
 * A provider record we can't tie to our data (unknown payment, wrong mode, unknown session) or
 * that contradicts it. It opens an admin review with no credit proposal; nothing changes
 * automatically (C-62 point 7). One review per provider object.
 */
export async function openUnmatchedReview(deps: BillingDeps, provider: Provider, object: "checkout" | "refund" | "dispute", objectId: string, problem: string, workspaceId: string | null = null) {
  const at = clock(deps).toISOString();
  await deps.core
    .prepare("INSERT INTO billing_reviews (id, workspace_id, kind, source_ref, proposed_credits, basis, created_at) VALUES (?, ?, 'unmatched', ?, 0, ?, ?) ON CONFLICT (kind, source_ref) DO NOTHING")
    .bind(rid("rev"), workspaceId, `${provider}:${objectId}`.slice(0, 300), JSON.stringify({ object, problem }), at)
    .run();
}

export type SettleOutcome = { status: "processed"; detail: string };

/** Applies a verified checkout state to our order. Shared by webhooks and reconciliation. */
export async function settleCheckout(deps: BillingDeps, provider: Provider, order: OrderRow, facts: CheckoutFacts): Promise<SettleOutcome> {
  const { core } = deps;
  const at = clock(deps).toISOString();
  if (facts.status === "expired" || facts.status === "failed") {
    await core.prepare("UPDATE billing_orders SET status = ?, updated_at = ? WHERE id = ? AND status IN ('created', 'pending')").bind(facts.status, at, order.id).run();
    return { status: "processed", detail: facts.status };
  }
  if (facts.status !== "paid") return { status: "processed", detail: "still_open" };
  const problem = verifyPaid(order, facts, deps.appEnv);
  if (problem) {
    await core.batch([
      core.prepare("UPDATE billing_orders SET status = 'needs_review', review_reason = ?, updated_at = ? WHERE id = ? AND status <> 'paid'").bind(problem, at, order.id),
      core
        .prepare("INSERT INTO billing_reviews (id, workspace_id, order_id, kind, source_ref, proposed_credits, basis, created_at) VALUES (?, ?, ?, 'mismatch', ?, 0, ?, ?) ON CONFLICT (kind, source_ref) DO NOTHING")
        .bind(rid("rev"), order.workspace_id, order.id, order.id, JSON.stringify({ problem }), at),
    ]);
    return { status: "processed", detail: `review:${problem}` };
  }
  const pi = facts.providerPaymentId!;
  const payId = await paymentRowId(provider, pi);
  const recorded = () => core.prepare("SELECT 1 FROM billing_payments WHERE provider = ? AND provider_payment_id = ?").bind(provider, pi).first();
  // Fast path for repeated notifications. The grant's idempotency key is the real guard (P4-1).
  if (await recorded()) {
    // Keep the order consistent with its recorded payment (e.g. after a manual status change).
    await core.prepare("UPDATE billing_orders SET status = 'paid', updated_at = ? WHERE id = ? AND status <> 'paid' AND EXISTS (SELECT 1 FROM billing_payments WHERE order_id = ?)").bind(at, order.id, order.id).run();
    return { status: "processed", detail: "already_granted" };
  }
  const policies = await getPolicies(core);
  const g = await grant(core, {
    workspaceId: order.workspace_id,
    source: "purchase",
    credits: order.credits,
    expiresAt: expiryFor(policies.sources.purchase.expiry, clock(deps)),
    billingRef: payId,
    actor: { type: "billing", id: `${provider}:${pi}` },
    reason: `Purchase: ${order.credits} credits (order ${order.id}, test)`,
    idempotencyKey: grantKey(provider, pi),
    extra: ({ entryId, lotId, at: t }) => [
      core
        .prepare(
          `INSERT INTO billing_payments (id, workspace_id, order_id, provider, provider_payment_id, amount_minor, currency, credits_granted, credit_lot_id, ledger_entry_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(payId, order.workspace_id, order.id, provider, pi, order.amount_minor, order.currency, order.credits, lotId, entryId, t, t),
      core.prepare("UPDATE billing_orders SET status = 'paid', paid_at = ?, updated_at = ?, review_reason = NULL WHERE id = ?").bind(t, t, order.id),
    ],
  });
  // A concurrent attempt for the same payment committed first (its request differs only in the
  // computed expiry time): the payment is recorded once, so this one is a duplicate.
  if (!g.ok && g.code === "idempotency_mismatch" && (await recorded())) return { status: "processed", detail: "already_granted" };
  if (!g.ok) throw new Error(`grant_${g.code}`);
  return { status: "processed", detail: g.replayed ? "already_granted" : "granted" };
}

/** P4-1: every condition must hold before credits are granted. Returns the first failing check. */
export function verifyPaid(order: OrderRow, f: CheckoutFacts, appEnv: string | undefined): string | null {
  if (f.status !== "paid") return "not_paid";
  if (!f.providerPaymentId) return "no_payment_id";
  if (f.orderRef !== null && f.orderRef !== order.id) return "order_mismatch";
  if (f.mode !== order.mode || order.mode !== ENV_MODE) return "mode_mismatch";
  if (order.environment !== appEnv) return "environment_mismatch";
  if (f.amountMinor !== order.amount_minor) return "amount_mismatch";
  if ((f.currency ?? "").toUpperCase() !== order.currency.toUpperCase()) return "currency_mismatch";
  return null;
}

type PaymentRow = { id: string; workspace_id: string; order_id: string | null; credits_granted: number; amount_minor: number; refunded_minor: number; currency: string; credit_lot_id: string; disputed: number };

const paymentByProviderId = (core: Db, provider: Provider, pid: string | null) =>
  pid
    ? core.prepare("SELECT id, workspace_id, order_id, credits_granted, amount_minor, refunded_minor, currency, credit_lot_id, disputed FROM billing_payments WHERE provider = ? AND provider_payment_id = ?").bind(provider, pid).first<PaymentRow>()
    : Promise.resolve(null);

/** Refund confirmed (or failed) by the provider → our refund row, payment totals, review action. */
async function onRefund(deps: BillingDeps, p: BillingProvider, refundId: string, opts: { deferUnknown?: boolean }): Promise<Applied> {
  return applyRefundFacts(deps, p.name, await p.getRefund(refundId), opts);
}

/** Applies a provider-confirmed refund state. Shared by webhooks and the admin refund action. */
export async function applyRefundFacts(deps: BillingDeps, provider: Provider, f: RefundFacts, opts: { deferUnknown?: boolean } = {}): Promise<Applied> {
  const { core } = deps;
  const p = { name: provider };
  const unmatched = async (problem: string, ws: string | null = null) => {
    await openUnmatchedReview(deps, provider, "refund", f.refundId, problem, ws);
    return { status: "unmatched" as const, detail: problem };
  };
  if (f.mode !== ENV_MODE) return unmatched("mode_mismatch");
  const pay = await paymentByProviderId(core, p.name, f.providerPaymentId);
  if (!pay) return opts.deferUnknown ? { status: "deferred", detail: "unknown_payment" } : unmatched("unknown_payment");
  // Inconsistent with our payment: review, never counted.
  if ((f.currency ?? "").toUpperCase() !== pay.currency.toUpperCase()) return unmatched("currency_mismatch", pay.workspace_id);
  const at = clock(deps).toISOString();
  // Our row: the one we created (admin refund, matched by our reference) or a new one (refunded in the provider's dashboard).
  let row = f.ourRef ? await core.prepare("SELECT id, status FROM billing_refunds WHERE id = ? AND payment_id = ?").bind(f.ourRef, pay.id).first<{ id: string; status: string }>() : null;
  row ??= await core.prepare("SELECT id, status FROM billing_refunds WHERE provider = ? AND provider_refund_id = ?").bind(p.name, f.refundId).first<{ id: string; status: string }>();
  if (!row) {
    const id = rid("ref");
    await core
      .prepare("INSERT INTO billing_refunds (id, payment_id, workspace_id, provider, provider_refund_id, amount_minor, currency, status, initiated_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'provider', ?, ?) ON CONFLICT DO NOTHING")
      .bind(id, pay.id, pay.workspace_id, p.name, f.refundId, f.amountMinor, f.currency, at, at)
      .run();
    row = await core.prepare("SELECT id, status FROM billing_refunds WHERE provider = ? AND provider_refund_id = ?").bind(p.name, f.refundId).first<{ id: string; status: string }>();
    if (!row) throw new Error("refund_row_missing");
  }
  await core.prepare("UPDATE billing_refunds SET provider_refund_id = COALESCE(provider_refund_id, ?), updated_at = ? WHERE id = ?").bind(f.refundId, at, row.id).run();
  if (f.status === "failed") {
    await core.prepare("UPDATE billing_refunds SET status = 'failed', updated_at = ? WHERE id = ? AND status <> 'succeeded'").bind(at, row.id).run();
    return { status: "processed", detail: "refund_failed" };
  }
  if (f.status !== "succeeded") {
    await core.prepare("UPDATE billing_refunds SET status = 'pending', updated_at = ? WHERE id = ? AND status IN ('requested')").bind(at, row.id).run();
    return { status: "processed", detail: "refund_pending" };
  }
  // Succeeded: count it once (status guard), then propose the take-back on the new cumulative total.
  const flip = await core.prepare("UPDATE billing_refunds SET status = 'succeeded', amount_minor = ?, updated_at = ? WHERE id = ? AND status <> 'succeeded' RETURNING id").bind(f.amountMinor, at, row.id).first();
  if (!flip) return { status: "processed", detail: "refund_already_counted" };
  // More refunded than paid would be inconsistent: counted up to the payment, and an admin is told.
  if (pay.refunded_minor + f.amountMinor > pay.amount_minor) await openUnmatchedReview(deps, provider, "refund", f.refundId, "refund_exceeds_payment", pay.workspace_id);
  await core.prepare("UPDATE billing_payments SET refunded_minor = MIN(amount_minor, refunded_minor + ?), updated_at = ? WHERE id = ?").bind(f.amountMinor, at, pay.id).run();
  await openTakebackReview(core, pay.id, "refund_takeback", row.id, at);
  return { status: "processed", detail: "refund_review_opened" };
}

/** Dispute opened → block spending at once (B5). Outcome → review action. */
async function onDispute(deps: BillingDeps, p: BillingProvider, disputeId: string, opts: { deferUnknown?: boolean }): Promise<Applied> {
  return applyDisputeFacts(deps, p.name, await p.getDispute(disputeId), opts);
}

/** Applies a provider-confirmed dispute state. Shared by webhooks and reconciliation. */
export async function applyDisputeFacts(deps: BillingDeps, provider: Provider, f: DisputeFacts, opts: { deferUnknown?: boolean } = {}): Promise<Applied> {
  const { core } = deps;
  const p = { name: provider };
  const unmatched = async (problem: string, ws: string | null = null) => {
    await openUnmatchedReview(deps, provider, "dispute", f.disputeId, problem, ws);
    return { status: "unmatched" as const, detail: problem };
  };
  if (f.mode !== ENV_MODE) return unmatched("mode_mismatch");
  const pay = await paymentByProviderId(core, p.name, f.providerPaymentId);
  if (!pay) return opts.deferUnknown ? { status: "deferred", detail: "unknown_payment" } : unmatched("unknown_payment");
  if ((f.currency ?? "").toUpperCase() !== pay.currency.toUpperCase()) return unmatched("currency_mismatch", pay.workspace_id);
  const at = clock(deps).toISOString();
  const inserted = await core
    .prepare("INSERT INTO billing_disputes (id, payment_id, workspace_id, provider, provider_dispute_id, amount_minor, currency, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?) ON CONFLICT (provider, provider_dispute_id) DO NOTHING RETURNING id")
    .bind(rid("dsp"), pay.id, pay.workspace_id, p.name, f.disputeId, f.amountMinor, f.currency, at, at)
    .first<{ id: string }>();
  if (inserted) {
    await core.batch([
      core.prepare("UPDATE billing_payments SET disputed = 1, updated_at = ? WHERE id = ?").bind(at, pay.id),
      core.prepare("INSERT INTO credit_accounts (workspace_id, created_at, updated_at) VALUES (?, ?, ?) ON CONFLICT (workspace_id) DO NOTHING").bind(pay.workspace_id, at, at),
      core
        .prepare("UPDATE credit_accounts SET spending_blocked = 1, review_status = 'review', review_reason = 'Payment dispute opened', review_set_at = ?, review_set_by = 'billing', updated_at = ? WHERE workspace_id = ?")
        .bind(at, at, pay.workspace_id),
      auditStatement(core, { actor: "billing", action: "billing.dispute_blocked", targetType: "workspace", targetId: pay.workspace_id, detail: { paymentId: pay.id, disputeId: inserted.id } }, at),
    ]);
  }
  if (f.status === "open") return { status: "processed", detail: inserted ? "dispute_opened" : "dispute_open" };
  const d = await core.prepare("SELECT id FROM billing_disputes WHERE provider = ? AND provider_dispute_id = ?").bind(p.name, f.disputeId).first<{ id: string }>();
  const closed = await core.prepare("UPDATE billing_disputes SET status = ?, amount_minor = ?, updated_at = ? WHERE id = ? AND status = 'open' RETURNING id").bind(f.status, f.amountMinor, at, d!.id).first();
  if (!closed) return { status: "processed", detail: "dispute_already_closed" };
  if (f.status === "won") {
    await core.prepare("INSERT INTO billing_reviews (id, workspace_id, payment_id, kind, source_ref, proposed_credits, created_at) VALUES (?, ?, ?, 'dispute_won', ?, 0, ?) ON CONFLICT (kind, source_ref) DO NOTHING").bind(rid("rev"), pay.workspace_id, pay.id, d!.id, at).run();
    return { status: "processed", detail: "dispute_won_review" };
  }
  await openTakebackReview(core, pay.id, "dispute_takeback", d!.id, at);
  return { status: "processed", detail: "dispute_lost_review" };
}

// ---------- take-back calculation (P4-2, proposal §5.3) ----------

export type TakebackBasis = { granted: number; paid: number; refunded: number; lostDisputes: number; approved: number; waived: number; open: number; cap: number; proposal: number };

/** Pure maths: proportional cap on the cumulative amount, rounded down, minus what was already decided or proposed. */
export function takebackProposal(i: { granted: number; paid: number; refunded: number; lostDisputes: number; approved: number; waived: number; open: number }): TakebackBasis {
  const covered = Math.min(i.paid, i.refunded + i.lostDisputes);
  const cap = i.paid > 0 ? Math.floor((i.granted * covered) / i.paid) : 0;
  return { ...i, cap, proposal: Math.max(0, cap - i.approved - i.waived - i.open) };
}

export async function takebackBasis(core: Db, paymentId: string): Promise<TakebackBasis> {
  const row = await core
    .prepare(
      `SELECT p.credits_granted AS granted, p.amount_minor AS paid, p.refunded_minor AS refunded,
         (SELECT COALESCE(SUM(amount_minor), 0) FROM billing_disputes WHERE payment_id = p.id AND status = 'lost') AS lost,
         (SELECT COALESCE(SUM(d.approved_credits), 0) FROM billing_review_decisions d JOIN billing_reviews r ON r.id = d.review_id WHERE r.payment_id = p.id AND r.kind IN ('refund_takeback', 'dispute_takeback')) AS approved,
         (SELECT COALESCE(SUM(d.proposed_credits - d.approved_credits), 0) FROM billing_review_decisions d JOIN billing_reviews r ON r.id = d.review_id WHERE r.payment_id = p.id AND r.kind IN ('refund_takeback', 'dispute_takeback')) AS waived,
         (SELECT COALESCE(SUM(proposed_credits), 0) FROM billing_reviews WHERE payment_id = p.id AND status = 'open' AND kind IN ('refund_takeback', 'dispute_takeback')) AS open
       FROM billing_payments p WHERE p.id = ?`,
    )
    .bind(paymentId)
    .first<{ granted: number; paid: number; refunded: number; lost: number; approved: number; waived: number; open: number }>();
  if (!row) throw new Error("payment_missing");
  return takebackProposal({ granted: row.granted, paid: row.paid, refunded: row.refunded, lostDisputes: row.lost, approved: row.approved, waived: row.waived, open: row.open });
}

async function openTakebackReview(core: Db, paymentId: string, kind: "refund_takeback" | "dispute_takeback", sourceRef: string, at: string) {
  const b = await takebackBasis(core, paymentId);
  const ws = await core.prepare("SELECT workspace_id FROM billing_payments WHERE id = ?").bind(paymentId).first<{ workspace_id: string }>();
  await core
    .prepare("INSERT INTO billing_reviews (id, workspace_id, payment_id, kind, source_ref, proposed_credits, basis, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (kind, source_ref) DO NOTHING")
    .bind(rid("rev"), ws!.workspace_id, paymentId, kind, sourceRef, b.proposal, JSON.stringify(b), at)
    .run();
}

// ---------- review decisions (P4-3) ----------

export type Decision = "approve" | "reduce" | "dismiss";
type ReviewRow = { id: string; workspace_id: string | null; payment_id: string | null; kind: string; status: string; proposed_credits: number };

export async function decideReview(
  core: Db,
  admin: { email: string; ip?: string | null },
  input: { reviewId: unknown; decision: unknown; approvedCredits?: unknown; reason: unknown },
): Promise<{ ok: true; decisionId: string; taken?: number; shortfall?: number } | { ok: false; status: number; error: string }> {
  const fail = (status: number, error: string) => ({ ok: false as const, status, error });
  if (typeof input.reviewId !== "string") return fail(400, "Review not found.");
  if (input.decision !== "approve" && input.decision !== "reduce" && input.decision !== "dismiss") return fail(400, "Choose approve, reduce or dismiss.");
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length < CONTROL_REASON_MIN || reason.length > 500) return fail(400, `Give a reason (${CONTROL_REASON_MIN} to 500 characters).`);
  const r = await core.prepare("SELECT id, workspace_id, payment_id, kind, status, proposed_credits FROM billing_reviews WHERE id = ?").bind(input.reviewId).first<ReviewRow>();
  if (!r) return fail(404, "Review not found.");
  if (r.status !== "open") return fail(409, "This review was already decided.");
  const decision = input.decision as Decision;
  const approved = decision === "approve" ? r.proposed_credits : decision === "dismiss" ? 0 : input.approvedCredits;
  if (typeof approved !== "number" || !Number.isInteger(approved) || approved < 0 || approved > r.proposed_credits) return fail(400, "The approved amount must be a whole number no larger than the proposal.");
  if (decision === "reduce" && approved >= r.proposed_credits) return fail(400, "A reduced amount must be lower than the proposal.");
  const decisionId = rid("dec");
  const at = nowIso();
  const decisionRow = (ledgerEntryId: string | null, t: string) => [
    core
      .prepare("INSERT INTO billing_review_decisions (id, review_id, admin_email, decision, proposed_credits, approved_credits, reason, ledger_entry_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(decisionId, r.id, admin.email, decision, r.proposed_credits, approved, reason, ledgerEntryId, t),
    core.prepare("UPDATE billing_reviews SET status = 'decided', decided_at = ? WHERE id = ? AND status = 'open'").bind(t, r.id),
    auditStatement(core, { actor: admin.email, action: "billing.review_decided", targetType: r.workspace_id ? "workspace" : "billing_review", targetId: r.workspace_id ?? r.id, ip: admin.ip, detail: { reviewId: r.id, kind: r.kind, decision, proposed: r.proposed_credits, approved, reason } }, t),
  ];
  const takeback = r.kind === "refund_takeback" || r.kind === "dispute_takeback";
  if (takeback && approved > 0) {
    const pay = await core.prepare("SELECT credit_lot_id FROM billing_payments WHERE id = ?").bind(r.payment_id).first<{ credit_lot_id: string }>();
    if (!pay) return fail(409, "The payment for this review is missing.");
    // The take-back, the decision row and the review closing commit together. The decision row's
    // trigger requires the review to still be open with this proposal, so a stale or second
    // decision fails the whole batch and no credits move.
    const t = await takeBackCredits(core, admin, r.workspace_id!, pay.credit_lot_id, approved, `Billing review ${r.id}: ${reason}`.slice(0, 500), `review:${r.id}`, ({ entryId, at: when }) => decisionRow(entryId, when));
    if (!t.ok) return fail(t.status === 409 || t.code === "idempotency_mismatch" ? 409 : (t.status ?? 409), t.code === "idempotency_mismatch" ? "This review was already decided." : t.message);
    // The review's take-back already ran (another admin decided first): this decision was not recorded.
    if ("replayed" in t && t.replayed) return fail(409, "This review was already decided.");
    return { ok: true, decisionId, taken: t.taken, shortfall: t.shortfall };
  }
  const stmts: DbStatement[] = decisionRow(null, at);
  try {
    await core.batch(stmts);
  } catch (e) {
    if (/review_not_open|review_closed|UNIQUE/.test(String(e))) return fail(409, "This review was already decided.");
    throw e;
  }
  // Won dispute approved: lift the block (existing admin operation, audit-logged), unless another dispute is still open.
  if (r.kind === "dispute_won" && decision === "approve" && r.workspace_id) {
    const open = await core.prepare("SELECT 1 FROM billing_disputes WHERE workspace_id = ? AND status = 'open' LIMIT 1").bind(r.workspace_id).first();
    if (!open) await setSpendingBlocked(core, admin, r.workspace_id, false, `Dispute won (review ${r.id}): ${reason}`);
  }
  return { ok: true, decisionId };
}

// ---------- reconciliation (15-minute cron) ----------

/** How far back each run asks the provider for refunds and disputes. Re-applying is idempotent. */
export const RECONCILE_LOOKBACK_MS = 72 * 3600_000;

export type ReconcileResult = { events: number; orders: number; refunds: number; disputes: number; errors: number };

/**
 * Catches what webhooks missed, so nothing depends on a notification arriving:
 * - stuck or failed events are processed again (up to 5 attempts);
 * - open orders older than 10 minutes are checked with the provider (missed payments);
 * - recent provider refunds and disputes are listed and applied (missed refunds and disputes);
 * - our pending refunds and open disputes are re-checked (missed status changes).
 * Anything that can't be tied to our records becomes an 'unmatched' review; credits never move here.
 */
export async function reconcileBilling(deps: BillingDeps): Promise<ReconcileResult> {
  const { core } = deps;
  const out: ReconcileResult = { events: 0, orders: 0, refunds: 0, disputes: 0, errors: 0 };
  // Runs whenever billing code may run at all: open orders, refunds and disputes still need
  // following up after new purchases are switched off.
  if (!environmentGate(deps.appEnv).ok) return out;
  const now = clock(deps).getTime();
  const { results: evs } = await core
    .prepare("SELECT id FROM billing_events WHERE (status = 'received' AND received_at < ?) OR (status = 'failed' AND attempts < 5) ORDER BY received_at LIMIT 25")
    .bind(new Date(now - 2 * 60_000).toISOString())
    .all<{ id: string }>();
  for (const e of evs) await processEvent(deps, e.id);
  out.events = evs.length;
  const { results: orders } = await core
    .prepare(
      "SELECT id, workspace_id, pack_id, provider, credits, amount_minor, currency, mode, environment, status, provider_session_id FROM billing_orders WHERE status = 'pending' AND provider_session_id IS NOT NULL AND created_at < ? ORDER BY created_at LIMIT 25",
    )
    .bind(new Date(now - 10 * 60_000).toISOString())
    .all<OrderRow>();
  for (const o of orders) {
    const p = deps.providers[o.provider];
    if (!p) continue;
    try {
      await settleCheckout(deps, o.provider, o, await p.getCheckout(o.provider_session_id!));
      out.orders++;
    } catch {
      out.errors++; // Provider unreachable: next run.
    }
  }
  for (const [name, p] of Object.entries(deps.providers) as [Provider, BillingProvider][]) {
    const seen = { refunds: new Set<string>(), disputes: new Set<string>() };
    try {
      const recent = (created?: number) => created !== undefined && now - created < UNMATCHED_GRACE_MS;
      for (const f of (await p.listRefunds?.(new Date(now - RECONCILE_LOOKBACK_MS))) ?? []) {
        seen.refunds.add(f.refundId);
        await applyRefundFacts(deps, name, f, { deferUnknown: recent(f.createdAt) });
        out.refunds++;
      }
      for (const f of (await p.listDisputes?.(new Date(now - RECONCILE_LOOKBACK_MS))) ?? []) {
        seen.disputes.add(f.disputeId);
        await applyDisputeFacts(deps, name, f, { deferUnknown: recent(f.createdAt) });
        out.disputes++;
      }
      // Older items still open on our side: ask about each one directly.
      const { results: refunds } = await core
        .prepare("SELECT provider_refund_id AS id FROM billing_refunds WHERE provider = ? AND status IN ('requested', 'pending') AND provider_refund_id IS NOT NULL LIMIT 25")
        .bind(name)
        .all<{ id: string }>();
      for (const r of refunds) {
        if (seen.refunds.has(r.id)) continue;
        await applyRefundFacts(deps, name, await p.getRefund(r.id));
        out.refunds++;
      }
      const { results: disputes } = await core.prepare("SELECT provider_dispute_id AS id FROM billing_disputes WHERE provider = ? AND status = 'open' LIMIT 25").bind(name).all<{ id: string }>();
      for (const d of disputes) {
        if (seen.disputes.has(d.id)) continue;
        await applyDisputeFacts(deps, name, await p.getDispute(d.id));
        out.disputes++;
      }
    } catch {
      out.errors++; // Provider unreachable or a transient error: the next run repeats it.
    }
  }
  return out;
}
