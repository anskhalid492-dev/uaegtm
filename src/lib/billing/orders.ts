// Checkout orders and admin refunds (Phase 4.1a). Orders fix what is sold (pack, test price
// version, AED amount, credits, mode, environment) before the customer leaves for the provider.
// Nothing here grants credits: only a verified payment does (core.ts).

import { restrictionBlock } from "@/lib/workspaces/restrictions";
import { auditStatement } from "@/lib/audit/log";
import { nowIso } from "@/lib/db/types";
import type { Actor } from "@/lib/workspaces/model";
import { authorize } from "@/lib/workspaces/service";
import { ENV_MODE, applyRefundFacts, type BillingDeps } from "./core";
import { ProviderError } from "./provider";
import { billingGate, environmentGate, getBilling } from "./settings";

export type Limiter = { limit(o: { key: string }): Promise<{ success: boolean }> };

const KEY = /^[A-Za-z0-9_-]{16,80}$/;
const rid = (p: string) => `${p}_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
type Fail = { ok: false; status: number; code: string; error: string };
const fail = (status: number, code: string, error: string): Fail => ({ ok: false, status, code, error });

export type CheckoutStarted = { ok: true; orderId: string; url: string };

/**
 * Starts a hosted checkout for a credit pack. `buyer` is a workspace owner (billing.manage), or an
 * admin starting a staging test purchase (no customer UI before W0, C-60 P4-4).
 */
export async function startCheckout(
  deps: BillingDeps & { checkoutLimiter?: Limiter },
  buyer: { actor: Actor } | { admin: string },
  workspaceId: string,
  input: { packId: unknown; addonPackId?: unknown; idempotencyKey: unknown },
  origin: string,
): Promise<CheckoutStarted | Fail> {
  const { core } = deps;
  if (typeof input.idempotencyKey !== "string" || !KEY.test(input.idempotencyKey)) return fail(400, "invalid", "Invalid request.");
  if ("actor" in buyer) {
    const a = await authorize(core, buyer.actor, workspaceId, "billing.manage");
    if (!a.ok) return fail(a.status, "forbidden", a.error);
  } else {
    const ws = await core.prepare("SELECT status FROM workspaces WHERE id = ?").bind(workspaceId).first<{ status: string }>();
    if (!ws) return fail(404, "not_found", "Workspace not found.");
  }
  // Restricted workspaces (core/0032) can't buy credits (admin test purchases included).
  const restricted = await restrictionBlock(core, workspaceId, "purchase");
  if (restricted) return fail(403, "workspace_restricted", restricted);
  const settings = await getBilling(core);
  const provider = settings.defaultProvider;
  const g = billingGate(settings, deps.appEnv, provider);
  if (!g.ok) return fail(403, g.code, g.message);
  const p = deps.providers[provider];
  if (!p) return fail(503, "provider_unavailable", "Payments aren't available right now.");
  if (deps.checkoutLimiter && !(await deps.checkoutLimiter.limit({ key: workspaceId })).success) return fail(429, "rate_limited", "Too many checkout attempts. Wait a minute and try again.");
  if (typeof input.packId !== "string") return fail(400, "invalid", "Choose a credit pack.");
  const addonId = input.addonPackId === undefined || input.addonPackId === null || input.addonPackId === "" ? null : input.addonPackId;
  if (addonId !== null && typeof addonId !== "string") return fail(400, "invalid", "Choose an add-on from the list.");
  // Prices always come from the database at the moment of the order, never from the browser (C-127).
  const priced = (id: string) =>
    core
      .prepare(
        `SELECT k.id AS pack_id, k.name, k.credits, k.catalog, pr.id AS price_id, pr.amount_minor, pr.currency
         FROM billing_packs k JOIN billing_prices pr ON pr.pack_id = k.id AND pr.provider = ?
         WHERE k.id = ? AND k.kind = 'credit_pack' AND k.active = 1 AND pr.active = 1 AND pr.is_test = 1
         ORDER BY pr.version DESC LIMIT 1`,
      )
      .bind(provider, id)
      .first<{ pack_id: string; name: string; credits: number; catalog: string; price_id: string; amount_minor: number; currency: string }>();
  const [price, addon] = await Promise.all([priced(input.packId), addonId ? priced(addonId) : Promise.resolve(null)]);
  if (!price) return fail(404, "not_found", "This credit pack isn't available.");
  // An add-on goes on a main package only, and must itself be an available top-up in the same currency.
  if (addonId) {
    if (price.catalog !== "main") return fail(400, "invalid", "Add-on credits go with a credit package.");
    if (!addon || addon.catalog !== "topup") return fail(404, "addon_unavailable", "These add-on credits aren't available.");
    if (addon.currency !== price.currency) return fail(400, "invalid", "These add-on credits aren't available.");
  }
  const credits = price.credits + (addon?.credits ?? 0);
  const amountMinor = price.amount_minor + (addon?.amount_minor ?? 0);
  // Admin test purchases store a fixed marker; who started it is in the audit log only.
  const userId = "actor" in buyer ? buyer.actor.userId : "admin";
  const at = nowIso();
  const orderId = rid("ord");
  await core
    .prepare(
      `INSERT INTO billing_orders (id, workspace_id, user_id, idempotency_key, pack_id, price_id, provider, credits, amount_minor, currency, mode, environment, status, created_at, updated_at, addon_pack_id, addon_price_id, addon_credits, addon_amount_minor)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'created', ?, ?, ?, ?, ?, ?) ON CONFLICT (workspace_id, idempotency_key) DO NOTHING`,
    )
    .bind(orderId, workspaceId, userId, input.idempotencyKey, price.pack_id, price.price_id, provider, credits, amountMinor, price.currency, ENV_MODE, g.environment, at, at, addon?.pack_id ?? null, addon?.price_id ?? null, addon?.credits ?? null, addon?.amount_minor ?? null)
    .run();
  const order = await core
    .prepare("SELECT id, user_id, status, provider, amount_minor, currency, credits, pack_id, addon_pack_id FROM billing_orders WHERE workspace_id = ? AND idempotency_key = ?")
    .bind(workspaceId, input.idempotencyKey)
    .first<{ id: string; user_id: string; status: string; provider: string; amount_minor: number; currency: string; credits: number; pack_id: string; addon_pack_id: string | null }>();
  if (!order || order.user_id !== userId) return fail(400, "invalid", "Invalid request.");
  // The same key with a different pack or add-on is a different purchase: refuse it rather than reuse the order.
  if (order.pack_id !== price.pack_id || (order.addon_pack_id ?? null) !== (addon?.pack_id ?? null)) return fail(409, "order_mismatch", "Your choice changed. Start the purchase again.");
  if (order.status !== "created" && order.status !== "pending") return fail(409, "order_closed", "This order is closed. Start a new purchase.");
  try {
    // Same key → the provider returns the same session (double-clicks and retries reuse it).
    const s = await p.createCheckout({
      orderId: order.id,
      amountMinor: order.amount_minor,
      currency: order.currency,
      label: addon ? `${price.name} + ${addon.credits.toLocaleString("en-US")} add-on credits (test price)` : `${price.name} (test price)`,
      successUrl: `${origin}/app?billing_order=${order.id}`,
      cancelUrl: `${origin}/app?billing_order=${order.id}&cancelled=1`,
    });
    await core
      .prepare("UPDATE billing_orders SET provider_session_id = COALESCE(provider_session_id, ?), status = 'pending', updated_at = ? WHERE id = ? AND status IN ('created', 'pending')")
      .bind(s.sessionId, nowIso(), order.id)
      .run();
    return { ok: true, orderId: order.id, url: s.url };
  } catch (e) {
    return fail(502, e instanceof ProviderError ? "provider_error" : "error", "The payment page couldn't be opened. Try again.");
  }
}

/**
 * Admin refund (B6: configurable, no customer policy). The provider's confirmation (here or by
 * webhook) records it and opens the take-back review; credits never move without a decision.
 */
export async function requestRefund(
  deps: BillingDeps,
  admin: { email: string; ip?: string | null },
  input: { paymentId: unknown; amountMinor: unknown; reason: unknown; idempotencyKey: unknown },
): Promise<{ ok: true; refundId: string; status: string } | Fail> {
  const { core } = deps;
  if (typeof input.idempotencyKey !== "string" || !KEY.test(input.idempotencyKey)) return fail(400, "invalid", "Invalid request.");
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length < 3 || reason.length > 500) return fail(400, "invalid", "Give a reason (3 to 500 characters).");
  if (typeof input.paymentId !== "string") return fail(404, "not_found", "Payment not found.");
  const pay = await core
    .prepare(
      `SELECT p.id, p.workspace_id, p.provider, p.provider_payment_id, p.amount_minor, p.currency,
         p.refunded_minor + (SELECT COALESCE(SUM(amount_minor), 0) FROM billing_refunds WHERE payment_id = p.id AND status IN ('requested', 'pending')) AS committed
       FROM billing_payments p WHERE p.id = ?`,
    )
    .bind(input.paymentId)
    .first<{ id: string; workspace_id: string; provider: "stripe" | "dodo"; provider_payment_id: string; amount_minor: number; currency: string; committed: number }>();
  if (!pay) return fail(404, "not_found", "Payment not found.");
  // Refunding an existing payment stays possible when new purchases are switched off.
  const g = environmentGate(deps.appEnv);
  if (!g.ok) return fail(403, g.code, g.message);
  const p = deps.providers[pay.provider];
  if (!p) return fail(503, "provider_unavailable", "This provider isn't available right now.");
  const existing = await core.prepare("SELECT id, status FROM billing_refunds WHERE idempotency_key = ?").bind(input.idempotencyKey).first<{ id: string; status: string }>();
  let refundId = existing?.id;
  if (!refundId) {
    if (typeof input.amountMinor !== "number" || !Number.isInteger(input.amountMinor) || input.amountMinor < 1) return fail(400, "invalid", "Enter the amount to refund.");
    if (input.amountMinor > pay.amount_minor - pay.committed) return fail(400, "invalid", "That's more than is left to refund on this payment.");
    refundId = rid("ref");
    const at = nowIso();
    await core.batch([
      core
        .prepare("INSERT INTO billing_refunds (id, payment_id, workspace_id, provider, amount_minor, currency, status, initiated_by, reason, idempotency_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'requested', ?, ?, ?, ?, ?)")
        .bind(refundId, pay.id, pay.workspace_id, pay.provider, input.amountMinor, pay.currency, admin.email, reason, input.idempotencyKey, at, at),
      auditStatement(core, { actor: admin.email, action: "billing.refund_requested", targetType: "workspace", targetId: pay.workspace_id, ip: admin.ip, detail: { paymentId: pay.id, refundId, amountMinor: input.amountMinor, reason } }, at),
    ]);
  } else if (existing && existing.status !== "requested") return { ok: true, refundId, status: existing.status };
  const row = await core.prepare("SELECT amount_minor FROM billing_refunds WHERE id = ?").bind(refundId).first<{ amount_minor: number }>();
  try {
    const facts = await p.createRefund({ providerPaymentId: pay.provider_payment_id, amountMinor: row!.amount_minor, ourRef: refundId });
    const r = await applyRefundFacts(deps, p.name, facts);
    return { ok: true, refundId, status: r.detail ?? "requested" };
  } catch (e) {
    return fail(502, e instanceof ProviderError ? `provider_${e.code}` : "error", "The provider didn't accept the refund. Nothing was refunded; you can try again.");
  }
}
