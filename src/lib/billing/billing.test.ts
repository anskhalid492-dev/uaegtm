// Billing core (Phase 4.1a): webhook intake (§7.1), verified grants (P4-1), take-back maths (P4-2),
// review decisions (P4-3), disputes (B5), refunds (B3/B4), gates and the live lock. Test mode only;
// providers are fakes or the Stripe adapter with a fake network. No real provider is called.
import { beforeEach, describe, expect, it } from "vitest";
import { spend } from "@/lib/credits/ledger";
import { changePrice } from "@/lib/credits/prices";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { decideReview, intakeWebhook, MAX_BODY_BYTES, processEvent, reconcileBilling, takebackProposal, verifyPaid, type BillingDeps } from "./core";
import { requestRefund, startCheckout } from "./orders";
import { fakeProvider, newWorld, signedRequest, stripeEvent, stripeSdk, WEBHOOK_SECRET, type World } from "./billing.testutil";
import type { CheckoutFacts } from "./provider";
import { returnOrigin } from "./env";
import { assertTestKey, billingGate, DEFAULT_BILLING, saveBilling } from "./settings";
import { stripeProvider, verifyStripeSignature } from "./stripe";

const ADMIN = { email: "admin@example.com" };
type Raw = Db & { raw: { prepare(s: string): { run(...a: unknown[]): unknown; all(...a: unknown[]): unknown[]; get(...a: unknown[]): unknown } } };
const SECRET = WEBHOOK_SECRET;
const sdk = stripeSdk;
const key = () => crypto.randomUUID().replace(/-/g, "");
const signed = signedRequest;
const event = stripeEvent;

let core: Raw;
let world: World;
let deps: BillingDeps;
let owner: Actor;
let ws: string;

async function setup() {
  core = createTestDb("core") as Raw;
  // The original test packs (100/500/1,000 credits), hidden by core/0029; these tests check payment logic with them.
  core.raw.prepare("UPDATE billing_packs SET active = 1 WHERE id IN ('pack_100', 'pack_500', 'pack_1000')").run();
  world = newWorld();
  deps = { core, appEnv: "staging", providers: { stripe: fakeProvider(world) } };
  const now = new Date().toISOString();
  core.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u1', 'Owner', 'owner@example.com', 1, ?, ?)`).run(now, now);
  owner = { userId: "u1", email: "owner@example.com", emailVerified: true };
  const w = await createWorkspace(core, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error(w.error);
  ws = w.workspace.id;
  await saveBilling(core, { enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: false } }, defaultProvider: "stripe" }, ADMIN);
}

/** Buys a pack and has the provider mark it paid; returns the order and its payment id. */
async function buy(packId = "pack_500") {
  const c = await startCheckout(deps, { actor: owner }, ws, { packId, idempotencyKey: key() }, "https://staging.test");
  if (!c.ok) throw new Error(c.error);
  const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
  s.status = "paid";
  s.providerPaymentId = `pi_${key().slice(0, 16)}`;
  const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s.sessionId)), [SECRET], new Date());
  const p = await processEvent(deps, r.eventRowId!);
  return { orderId: c.orderId, session: s, processed: p };
}
const balance = () => (core.raw.prepare("SELECT COALESCE(balance, 0) AS b FROM credit_accounts WHERE workspace_id = ?").get(ws) as { b: number } | undefined)?.b ?? 0;
const one = <T>(sql: string, ...a: unknown[]) => core.raw.prepare(sql).get(...a) as T;

beforeEach(setup);

describe("webhook signatures (Stripe's documented algorithm, checked against the official library)", () => {
  const payload = JSON.stringify({ id: "evt_1", type: "x", livemode: false });
  const now = new Date();
  const header = (o: { secret?: string; timestamp?: number } = {}) => sdk.webhooks.generateTestHeaderString({ payload, secret: o.secret ?? SECRET, timestamp: o.timestamp });

  it("accepts what Stripe's library signs; refuses tampering, wrong secrets, stale times and v0-only", async () => {
    expect(await verifyStripeSignature(payload, header(), [SECRET], now)).toBeNull();
    expect(await verifyStripeSignature(payload + " ", header(), [SECRET], now)).toBe("bad_signature");
    expect(await verifyStripeSignature(payload, header({ secret: "whsec_other" }), [SECRET], now)).toBe("bad_signature");
    expect(await verifyStripeSignature(payload, header({ timestamp: Math.floor(now.getTime() / 1000) - 301 }), [SECRET], now)).toBe("stale_timestamp");
    expect(await verifyStripeSignature(payload, header({ timestamp: Math.floor(now.getTime() / 1000) + 301 }), [SECRET], now)).toBe("stale_timestamp");
    expect(await verifyStripeSignature(payload, `t=${Math.floor(now.getTime() / 1000)},v0=abcd`, [SECRET], now)).toBe("missing_signature");
    expect(await verifyStripeSignature(payload, null, [SECRET], now)).toBe("missing_signature");
    // Rotation: the previous secret still verifies while both are configured.
    expect(await verifyStripeSignature(payload, header({ secret: "whsec_previous" }), [SECRET, "whsec_previous"], now)).toBeNull();
    // And the official library agrees with what we accept.
    await expect(sdk.webhooks.constructEventAsync(payload, header(), SECRET)).resolves.toBeTruthy();
  });
});

describe("webhook intake (proposal §7.1)", () => {
  const p = () => deps.providers.stripe!;
  it("rejects wrong method, type, size, missing/stale/forged signatures, malformed bodies and live events", async () => {
    const now = new Date();
    const r = (req: Request, secrets = [SECRET]) => intakeWebhook(core, p(), req, secrets, now).then((x) => [x.status, x.reason]);
    expect(await r(new Request("https://x.test/", { method: "GET" }))).toEqual([405, "method"]);
    expect(await r(signed(event("x", "o"), { contentType: "text/plain" }))).toEqual([415, "content_type"]);
    expect(await r(new Request("https://x.test/", { method: "POST", headers: { "content-type": "application/json", "content-length": String(MAX_BODY_BYTES + 1) }, body: "{}" }))).toEqual([413, "too_large"]);
    const big = "x".repeat(MAX_BODY_BYTES + 10);
    expect(await r(new Request("https://x.test/", { method: "POST", headers: { "content-type": "application/json", "stripe-signature": "t=1,v1=00" }, body: big }))).toEqual([413, "too_large"]);
    expect(await r(new Request("https://x.test/", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }))).toEqual([400, "missing_signature"]);
    expect(await r(signed(event("x", "o"), { secret: "whsec_forged" }))).toEqual([400, "bad_signature"]);
    expect(await r(signed(event("x", "o"), { timestamp: Math.floor(now.getTime() / 1000) - 600 }))).toEqual([400, "stale_timestamp"]);
    expect(await r(signed({ hello: "world" }))).toEqual([400, "malformed"]);
    expect(await r(signed(event("checkout.session.completed", "cs_1", { livemode: true })))).toEqual([400, "mode_mismatch"]);
    expect(await r(signed(event("x", "o")), [])).toEqual([503, "not_configured"]);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_events").n).toBe(0); // nothing stored for any of them
  });

  it("stores metadata only, once: a replay inside the window is a no-op 200", async () => {
    const e = event("checkout.session.completed", "cs_x");
    const first = await intakeWebhook(core, p(), signed(e), [SECRET], new Date());
    const again = await intakeWebhook(core, p(), signed(e), [SECRET], new Date());
    expect([first.status, again.status, again.reason]).toEqual([200, 200, "duplicate"]);
    const rows = core.raw.prepare("SELECT * FROM billing_events").all() as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(["attempts", "event_id", "id", "last_error", "mode", "object_id", "processed_at", "provider", "received_at", "status", "type"]);
  });
});

describe("credits only after verification (P4-1)", () => {
  it("grants once for one payment, whatever the number of notifications", async () => {
    const { orderId, session, processed } = await buy("pack_500");
    expect(processed).toEqual({ status: "processed", detail: "granted" });
    expect(balance()).toBe(500);
    // A second, different event for the same payment, the same event again, and reconciliation: no second grant.
    const r2 = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.async_payment_succeeded", session.sessionId)), [SECRET], new Date());
    expect(await processEvent(deps, r2.eventRowId!)).toEqual({ status: "processed", detail: "already_granted" });
    await Promise.all([processEvent(deps, r2.eventRowId!), processEvent(deps, r2.eventRowId!)]);
    core.raw.prepare("UPDATE billing_orders SET status = 'pending', created_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").run(orderId);
    await reconcileBilling(deps);
    expect(balance()).toBe(500);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_lots WHERE workspace_id = ?", ws).n).toBe(1);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_payments").n).toBe(1);
    expect(one<{ status: string }>("SELECT status FROM billing_orders WHERE id = ?", orderId).status).toBe("paid");
  });

  it("refuses to grant on any mismatch: amount, currency, order, mode, environment, unpaid", async () => {
    const order = { id: "ord_1", workspace_id: ws, pack_id: "pack_100", provider: "stripe" as const, credits: 100, amount_minor: 1000, currency: "AED", mode: "test" as const, environment: "staging", status: "pending", provider_session_id: "cs" };
    const ok: CheckoutFacts = { sessionId: "cs", status: "paid", orderRef: "ord_1", providerPaymentId: "pi_1", amountMinor: 1000, currency: "AED", mode: "test" };
    expect(verifyPaid(order, ok, "staging")).toBeNull();
    expect(verifyPaid(order, { ...ok, amountMinor: 999 }, "staging")).toBe("amount_mismatch");
    expect(verifyPaid(order, { ...ok, currency: "USD" }, "staging")).toBe("currency_mismatch");
    expect(verifyPaid(order, { ...ok, orderRef: "ord_2" }, "staging")).toBe("order_mismatch");
    expect(verifyPaid(order, { ...ok, mode: "live" }, "staging")).toBe("mode_mismatch");
    expect(verifyPaid(order, ok, "development")).toBe("environment_mismatch");
    expect(verifyPaid(order, { ...ok, status: "open" }, "staging")).toBe("not_paid");
    expect(verifyPaid(order, { ...ok, providerPaymentId: null }, "staging")).toBe("no_payment_id");
  });

  it("a paid session with the wrong amount goes to review, not to credits", async () => {
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://staging.test");
    if (!c.ok) throw new Error(c.error);
    const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    Object.assign(s, { status: "paid", providerPaymentId: "pi_bad", amountMinor: 1 });
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s.sessionId)), [SECRET], new Date());
    expect(await processEvent(deps, r.eventRowId!)).toEqual({ status: "processed", detail: "review:amount_mismatch" });
    expect(balance()).toBe(0);
    expect(one<{ status: string; review_reason: string }>("SELECT status, review_reason FROM billing_orders WHERE id = ?", c.orderId)).toEqual({ status: "needs_review", review_reason: "amount_mismatch" });
    expect(one<{ kind: string }>("SELECT kind FROM billing_reviews").kind).toBe("mismatch");
  });

  it("unknown sessions are unmatched; expired and failed orders get no credits", async () => {
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", "cs_unknown")), [SECRET], new Date());
    world.sessions.set("cs_unknown", { sessionId: "cs_unknown", status: "paid", orderRef: null, providerPaymentId: "pi_x", amountMinor: 1, currency: "AED", mode: "test" });
    expect((await processEvent(deps, r.eventRowId!)).status).toBe("unmatched");
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://staging.test");
    if (!c.ok) throw new Error();
    const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    s.status = "expired";
    const e = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.expired", s.sessionId)), [SECRET], new Date());
    await processEvent(deps, e.eventRowId!);
    expect(one<{ status: string }>("SELECT status FROM billing_orders WHERE id = ?", c.orderId).status).toBe("expired");
    expect(balance()).toBe(0);
  });
});

describe("gates, test mode and data minimisation", () => {
  it("billing is off by default, locked outside staging/development, and refuses live keys", async () => {
    expect(billingGate(DEFAULT_BILLING, "staging")).toMatchObject({ ok: false, code: "disabled" });
    for (const env of ["production", undefined, ""]) expect(billingGate({ ...DEFAULT_BILLING, enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: false } } }, env)).toMatchObject({ ok: false, code: "production_locked" });
    expect(assertTestKey("sk_live_123", "production")).toEqual({ ok: false, code: "live_key_refused" });
    expect(assertTestKey("rk_live_123", "staging")).toEqual({ ok: false, code: "live_key_refused" });
    expect(assertTestKey("dodo_live_x", "staging")).toEqual({ ok: false, code: "live_key_refused" });
    expect(assertTestKey("sk_test_123", "staging")).toEqual({ ok: true, key: "sk_test_123" });
    expect(assertTestKey("rk_test_abc", "staging")).toEqual({ ok: true, key: "rk_test_abc" });
    expect(assertTestKey(" rk_test_abc\n", "staging")).toEqual({ ok: true, key: "rk_test_abc" }); // pasted with spaces
    for (const k of ["pk_test_abc", "whsec_abc", "sk_test_", "random", "pk_live_x"]) expect(assertTestKey(k, "staging").ok).toBe(false);
    expect(await startCheckout({ ...deps, appEnv: "production" }, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "production_locked" });
  });

  it("the database refuses live prices and live orders", () => {
    expect(() => core.raw.prepare("INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, reason, created_by, created_at) VALUES ('x', 'pack_100', 'stripe', 9, 100, 'AED', 0, 1, 'r', 'a', 't')").run()).toThrow(/CHECK/);
    expect(() => core.raw.prepare(`INSERT INTO billing_orders (id, workspace_id, user_id, idempotency_key, pack_id, price_id, provider, credits, amount_minor, currency, mode, environment, status, created_at, updated_at) VALUES ('o', '${ws}', 'u1', 'k', 'pack_100', 'bpr_stripe_100_v1', 'stripe', 100, 1000, 'AED', 'live', 'staging', 'created', 't', 't')`).run()).toThrow(/CHECK/);
  });

  it("top-ups that are switched off can't be bought, whatever the browser sends (2026-12-20)", async () => {
    for (const packId of ["topup_500", "topup_3000", "topup_7500", "topup_15000", "topup_2000"]) {
      expect(await startCheckout(deps, { actor: owner }, ws, { packId, idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "not_found" });
    }
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_orders").n).toBe(0);
  });

  it("only owners can buy; a double-click reuses the order and session", async () => {
    const k = key();
    const [a, b] = await Promise.all([startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: k }, "https://x"), startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: k }, "https://x")]);
    expect(a.ok && b.ok && a.orderId === b.orderId && a.url === b.url).toBe(true);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_orders").n).toBe(1);
    const stranger = { userId: "u2", email: "s@example.com", emailVerified: true };
    expect(await startCheckout(deps, { actor: stranger }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false });
  });

  it("sends Stripe no email, name or customer data: only our order id, amount, currency and a label", async () => {
    let sent = "";
    const p = stripeProvider("sk_test_x", async (_u, init) => {
      sent = String(init?.body ?? "");
      return new Response(JSON.stringify({ id: "cs_1", url: "https://checkout.stripe.test" }), { status: 200 });
    });
    await p.createCheckout({ orderId: "ord_abc", amountMinor: 4500, currency: "AED", label: "500 credits (test price)", successUrl: "https://s/app", cancelUrl: "https://s/app" });
    const keys = [...new URLSearchParams(sent).keys()].sort();
    expect(keys).toEqual(
      [
        "cancel_url",
        "client_reference_id",
        "line_items[0][price_data][currency]",
        "line_items[0][price_data][product_data][name]",
        "line_items[0][price_data][unit_amount]",
        "line_items[0][quantity]",
        "metadata[order_id]",
        "mode",
        "payment_intent_data[metadata][order_id]",
        "success_url",
      ].sort(),
    );
    expect(sent).not.toMatch(/email|customer/i);
    expect(new URLSearchParams(sent).get("line_items[0][price_data][currency]")).toBe("aed");
  });
});

describe("take-back maths (P4-2)", () => {
  it("rounds down on the cumulative refund, never above the proportional amount, no drift", () => {
    const b = (refunded: number, approved = 0, waived = 0, open = 0) => takebackProposal({ granted: 333, paid: 1000, refunded, lostDisputes: 0, approved, waived, open }).proposal;
    expect(b(500)).toBe(166); // floor(166.5)
    expect(b(1000, 166)).toBe(167); // second half: the total is exactly 333, no rounding loss
    expect(b(330)).toBe(109);
    expect(b(660, 109)).toBe(110); // floor(219.78) − 109
    expect(b(1000, 50, 59)).toBe(224); // a waived amount is not proposed again
    expect(b(1000, 0, 0, 333)).toBe(0); // open proposals count
    expect(takebackProposal({ granted: 100, paid: 1000, refunded: 900, lostDisputes: 500, approved: 0, waived: 0, open: 0 }).cap).toBe(100); // never above the purchase
  });
});

describe("refunds and disputes go through admin review (B3–B5, P4-3)", () => {
  it("a refund proposes a take-back; nothing moves until an admin decides; decisions are append-only", async () => {
    const { session } = await buy("pack_500");
    const pay = one<{ id: string }>("SELECT id FROM billing_payments");
    const r1 = await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 2250, reason: "Test partial refund", idempotencyKey: key() });
    expect(r1).toMatchObject({ ok: true });
    expect(balance()).toBe(500); // no automatic deduction
    const rev = one<{ id: string; proposed_credits: number; kind: string }>("SELECT id, proposed_credits, kind FROM billing_reviews WHERE kind = 'refund_takeback'");
    expect(rev.proposed_credits).toBe(250); // floor(500 × 2250 / 4500)
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "" })).toMatchObject({ ok: false }); // reason required
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "awiiiiiii" })).toMatchObject({ ok: false, status: 400 }); // under 10 characters
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "reduce", approvedCredits: 251, reason: "More than proposed" })).toMatchObject({ ok: false });
    const d = await decideReview(core, ADMIN, { reviewId: rev.id, decision: "reduce", approvedCredits: 200, reason: "Goodwill: 50 credits kept" });
    expect(d).toMatchObject({ ok: true, taken: 200, shortfall: 0 });
    expect(balance()).toBe(300);
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "dismiss", reason: "Second decision attempt" })).toMatchObject({ ok: false, status: 409 });
    expect(() => core.raw.prepare("UPDATE billing_review_decisions SET approved_credits = 0").run()).toThrow(/append_only/);
    expect(() => core.raw.prepare("DELETE FROM billing_review_decisions").run()).toThrow(/append_only/);
    const trail = one<Record<string, unknown>>("SELECT admin_email, decision, proposed_credits, approved_credits, reason FROM billing_review_decisions");
    expect(trail).toEqual({ admin_email: ADMIN.email, decision: "reduce", proposed_credits: 250, approved_credits: 200, reason: "Goodwill: 50 credits kept" });
    // Second partial refund: cumulative, the earlier waiver is not proposed again.
    await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 2250, reason: "Rest refunded", idempotencyKey: key() });
    const rev2 = one<{ proposed_credits: number }>("SELECT proposed_credits FROM billing_reviews WHERE kind = 'refund_takeback' AND status = 'open'");
    expect(rev2.proposed_credits).toBe(250); // cap 500 − approved 200 − waived 50
    expect(await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 1, reason: "More", idempotencyKey: key() })).toMatchObject({ ok: false }); // nothing left to refund
    void session;
  });

  it("spent credits become a shortfall, never a negative balance", async () => {
    await buy("pack_100");
    await changePrice(core, ADMIN, "b2b.email_reveal", { credits: 1, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Test" });
    const spent = await spend(core, { workspaceId: ws, actor: { type: "customer", id: "u1" }, lines: [{ actionKey: "b2b.email_reveal", quantity: 80 }], idempotencyKey: key() });
    expect(spent.ok).toBe(true);
    const pay = one<{ id: string }>("SELECT id FROM billing_payments");
    await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 1000, reason: "Full refund", idempotencyKey: key() });
    const rev = one<{ id: string; proposed_credits: number }>("SELECT id, proposed_credits FROM billing_reviews WHERE kind = 'refund_takeback'");
    expect(rev.proposed_credits).toBe(100);
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Full refund approved" })).toMatchObject({ ok: true, taken: 20, shortfall: 80 });
    expect(balance()).toBe(0);
    expect(one<{ amount: number }>("SELECT amount FROM credit_shortfalls").amount).toBe(80);
  });

  it("a dispute blocks spending at once; a lost dispute proposes the take-back; a won one proposes lifting the block", async () => {
    const { session } = await buy("pack_100");
    world.disputes.set("dp_1", { disputeId: "dp_1", providerPaymentId: session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "open", mode: "test", created: Date.now() });
    const e1 = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.created", "dp_1")), [SECRET], new Date());
    expect(await processEvent(deps, e1.eventRowId!)).toEqual({ status: "processed", detail: "dispute_opened" });
    expect(one<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws).spending_blocked).toBe(1);
    expect(balance()).toBe(100); // no credits move on opening
    world.disputes.get("dp_1")!.status = "lost";
    const e2 = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.closed", "dp_1")), [SECRET], new Date());
    expect((await processEvent(deps, e2.eventRowId!)).detail).toBe("dispute_lost_review");
    const rev = one<{ id: string; proposed_credits: number }>("SELECT id, proposed_credits FROM billing_reviews WHERE kind = 'dispute_takeback'");
    expect(rev.proposed_credits).toBe(100);
    expect(balance()).toBe(100);
    await decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Dispute lost" });
    expect(balance()).toBe(0);

    // A second purchase disputed and won: approving lifts the block.
    const b = await buy("pack_100");
    world.disputes.set("dp_2", { disputeId: "dp_2", providerPaymentId: b.session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "won", mode: "test", created: Date.now() });
    core.raw.prepare("UPDATE billing_disputes SET status = 'won' WHERE provider_dispute_id = 'dp_1'").run();
    const e3 = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.closed", "dp_2")), [SECRET], new Date());
    await processEvent(deps, e3.eventRowId!);
    const won = one<{ id: string }>("SELECT id FROM billing_reviews WHERE kind = 'dispute_won'");
    expect(await decideReview(core, ADMIN, { reviewId: won.id, decision: "approve", reason: "Dispute won" })).toMatchObject({ ok: true });
    expect(one<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws).spending_blocked).toBe(0);
  });
});

describe("no personal data in billing tables", () => {
  it("stores ids, amounts, statuses and times only", async () => {
    await buy("pack_100");
    const tables = (core.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'billing_%'").all() as { name: string }[]).map((t) => t.name);
    for (const t of tables) expect(JSON.stringify(core.raw.prepare(`SELECT * FROM "${t}"`).all())).not.toMatch(/@|owner@example\.com/);
  });
});

describe("out-of-order and repeated events", () => {
  it("a refund that arrives before its payment is recorded waits, then counts once", async () => {
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x");
    if (!c.ok) throw new Error();
    const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    Object.assign(s, { status: "paid", providerPaymentId: "pi_ooo" });
    world.refunds.set("re_ooo", { refundId: "re_ooo", providerPaymentId: "pi_ooo", amountMinor: 500, currency: "AED", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    // The refund's webhook is processed first.
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("refund.created", "re_ooo")), [SECRET], new Date());
    expect(await processEvent(deps, r.eventRowId!)).toEqual({ status: "failed", detail: "payment_not_recorded_yet" });
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_reviews").n).toBe(0); // not called unmatched yet
    // Then the payment's webhook; then the refund event is retried (as reconciliation does).
    const p = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s.sessionId)), [SECRET], new Date());
    await processEvent(deps, p.eventRowId!);
    expect(balance()).toBe(100);
    expect(await processEvent(deps, r.eventRowId!)).toEqual({ status: "processed", detail: "refund_review_opened" });
    expect(await processEvent(deps, r.eventRowId!)).toEqual({ status: "skipped" });
    expect(one<{ refunded_minor: number }>("SELECT refunded_minor FROM billing_payments").refunded_minor).toBe(500);
    expect(core.raw.prepare("SELECT kind, proposed_credits FROM billing_reviews").all()).toEqual([{ kind: "refund_takeback", proposed_credits: 50 }]);
    expect(balance()).toBe(100); // still no automatic deduction
  });

  it("after its retries, a refund for a payment we never saw becomes an unmatched review (no credits move)", async () => {
    world.refunds.set("re_x", { refundId: "re_x", providerPaymentId: "pi_never", amountMinor: 500, currency: "AED", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("refund.updated", "re_x")), [SECRET], new Date());
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await processEvent(deps, r.eventRowId!)).status);
    expect(results).toEqual(["failed", "failed", "failed", "unmatched"]);
    expect(one<Record<string, unknown>>("SELECT kind, workspace_id, source_ref, proposed_credits FROM billing_reviews")).toEqual({ kind: "unmatched", workspace_id: null, source_ref: "stripe:re_x", proposed_credits: 0 });
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_ledger").n).toBe(0);
  });

  it("a late 'expired' event can't undo a paid order; a late 'completed' event re-reads the provider", async () => {
    const { orderId, session } = await buy("pack_100");
    const e = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.expired", session.sessionId)), [SECRET], new Date());
    await processEvent(deps, e.eventRowId!);
    expect(one<{ status: string }>("SELECT status FROM billing_orders WHERE id = ?", orderId).status).toBe("paid");
    // An order whose session the provider says is still open: a forged-looking "completed" grants nothing.
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x");
    if (!c.ok) throw new Error();
    const s2 = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    const e2 = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s2.sessionId)), [SECRET], new Date());
    expect(await processEvent(deps, e2.eventRowId!)).toEqual({ status: "processed", detail: "still_open" });
    expect(balance()).toBe(100);
  });

  it("a dispute closing before its opening event still blocks, then reviews, once", async () => {
    const { session } = await buy("pack_100");
    world.disputes.set("dp_o", { disputeId: "dp_o", providerPaymentId: session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "lost", mode: "test", created: Date.now() });
    const closed = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.closed", "dp_o")), [SECRET], new Date());
    const opened = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.created", "dp_o")), [SECRET], new Date());
    expect((await processEvent(deps, closed.eventRowId!)).detail).toBe("dispute_lost_review");
    expect((await processEvent(deps, opened.eventRowId!)).detail).toBe("dispute_already_closed");
    expect(one<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws).spending_blocked).toBe(1);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_reviews WHERE kind = 'dispute_takeback'").n).toBe(1);
    expect(balance()).toBe(100);
  });
});

describe("reconciliation (C-62 point 7)", () => {
  const later = (ms: number) => ({ ...deps, now: () => new Date(Date.now() + ms) });

  it("finds a missed payment, refund and dispute; credits move only through review", async () => {
    // Missed payment: paid at the provider, no webhook ever arrives.
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_500", idempotencyKey: key() }, "https://x");
    if (!c.ok) throw new Error();
    Object.assign([...world.sessions.values()].find((x) => x.orderRef === c.orderId)!, { status: "paid", providerPaymentId: "pi_missed" });
    expect((await reconcileBilling(deps)).orders).toBe(0); // too recent: webhooks get 10 minutes first
    const r1 = await reconcileBilling(later(11 * 60_000));
    expect(r1.orders).toBe(1);
    expect(balance()).toBe(500);
    await reconcileBilling(later(12 * 60_000));
    expect(balance()).toBe(500); // repeated runs grant nothing more

    // Missed refund (made in the provider's dashboard) and missed dispute.
    world.refunds.set("re_m", { refundId: "re_m", providerPaymentId: "pi_missed", amountMinor: 900, currency: "AED", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    world.disputes.set("dp_m", { disputeId: "dp_m", providerPaymentId: "pi_missed", amountMinor: 3600, currency: "AED", status: "open", mode: "test", created: Date.now() });
    const r2 = await reconcileBilling(deps);
    expect(r2).toMatchObject({ refunds: 1, disputes: 1, errors: 0 });
    expect(one<{ initiated_by: string; status: string }>("SELECT initiated_by, status FROM billing_refunds")).toEqual({ initiated_by: "provider", status: "succeeded" });
    expect(one<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws).spending_blocked).toBe(1);
    expect(one<{ proposed_credits: number }>("SELECT proposed_credits FROM billing_reviews WHERE kind = 'refund_takeback'").proposed_credits).toBe(100); // floor(500 × 900 / 4500)
    expect(balance()).toBe(500);

    // The dispute is lost long after the lookback window: the open dispute is asked about directly.
    world.disputes.get("dp_m")!.status = "lost";
    world.disputes.get("dp_m")!.created = Date.now() - 30 * 24 * 3600_000;
    await reconcileBilling(deps);
    // Cumulative: covered = min(4500, 900 + 3600) = 4500 → cap 500; minus the open 100 → 400.
    expect(one<{ proposed_credits: number }>("SELECT proposed_credits FROM billing_reviews WHERE kind = 'dispute_takeback'").proposed_credits).toBe(400);
    await reconcileBilling(deps);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_reviews").n).toBe(2);
    expect(balance()).toBe(500);
  });

  it("unknown provider records become unmatched reviews only after a grace period", async () => {
    world.refunds.set("re_u", { refundId: "re_u", providerPaymentId: "pi_unknown", amountMinor: 100, currency: "AED", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    world.disputes.set("dp_u", { disputeId: "dp_u", providerPaymentId: null, amountMinor: 100, currency: "AED", status: "open", mode: "test", created: Date.now() - 2 * 3600_000 });
    await reconcileBilling(deps);
    expect(core.raw.prepare("SELECT source_ref FROM billing_reviews ORDER BY source_ref").all()).toEqual([{ source_ref: "stripe:dp_u" }]);
    await reconcileBilling(later(2 * 3600_000));
    expect(core.raw.prepare("SELECT kind, source_ref FROM billing_reviews ORDER BY source_ref").all()).toEqual([
      { kind: "unmatched", source_ref: "stripe:dp_u" },
      { kind: "unmatched", source_ref: "stripe:re_u" },
    ]);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_ledger").n).toBe(0);
    // An unmatched review is acknowledged with a reason; nothing moves.
    const rev = one<{ id: string }>("SELECT id FROM billing_reviews WHERE source_ref = 'stripe:re_u'");
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "dismiss", reason: "Refund from another test, not ours" })).toMatchObject({ ok: true });
  });

  it("inconsistent records (wrong currency) are reviewed, never counted", async () => {
    const { session } = await buy("pack_100");
    world.refunds.set("re_c", { refundId: "re_c", providerPaymentId: session.providerPaymentId, amountMinor: 100, currency: "USD", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    await reconcileBilling(deps);
    expect(one<{ refunded_minor: number }>("SELECT refunded_minor FROM billing_payments").refunded_minor).toBe(0);
    expect(one<{ kind: string; workspace_id: string; basis: string }>("SELECT kind, workspace_id, basis FROM billing_reviews")).toEqual({ kind: "unmatched", workspace_id: ws, basis: JSON.stringify({ object: "refund", problem: "currency_mismatch" }) });
  });

  it("retries failed events, stops after 5 attempts, and changes nothing while the provider is down", async () => {
    const { session } = await buy("pack_100");
    world.down = true;
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.created", "dp_down")), [SECRET], new Date());
    expect((await processEvent(deps, r.eventRowId!)).status).toBe("failed");
    const out = await reconcileBilling(deps);
    expect(out.errors).toBeGreaterThan(0);
    for (let i = 0; i < 6; i++) await reconcileBilling(deps);
    expect(one<{ attempts: number; status: string }>("SELECT attempts, status FROM billing_events WHERE id = ?", r.eventRowId)).toEqual({ attempts: 5, status: "failed" });
    world.down = false;
    world.disputes.set("dp_down", { disputeId: "dp_down", providerPaymentId: session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "open", mode: "test", created: Date.now() });
    // After 5 attempts the event is left for an admin retry; the dispute itself is still found by the list.
    await reconcileBilling(deps);
    expect(one<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws).spending_blocked).toBe(1);
    expect(balance()).toBe(100);
  });

  it("switching new purchases off still handles existing payments; production does nothing", async () => {
    const { session } = await buy("pack_100");
    const pay = one<{ id: string }>("SELECT id FROM billing_payments");
    await saveBilling(core, DEFAULT_BILLING, ADMIN); // billing switched off for new purchases
    // New purchases are refused...
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "disabled" });
    // ...but a dispute on an existing payment still blocks spending at once.
    world.disputes.set("dp_off", { disputeId: "dp_off", providerPaymentId: session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "open", mode: "test", created: Date.now() });
    const e = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.created", "dp_off")), [SECRET], new Date());
    expect(await processEvent(deps, e.eventRowId!)).toEqual({ status: "processed", detail: "dispute_opened" });
    expect(one<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws).spending_blocked).toBe(1);
    // A refund made in the provider's dashboard is still found by reconciliation, and admins can still refund.
    world.refunds.set("re_off", { refundId: "re_off", providerPaymentId: session.providerPaymentId, amountMinor: 100, currency: "AED", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    expect((await reconcileBilling(deps)).refunds).toBeGreaterThan(0);
    expect(await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 100, reason: "Admin refund while off", idempotencyKey: key() })).toMatchObject({ ok: true });
    expect(one<{ refunded_minor: number }>("SELECT refunded_minor FROM billing_payments").refunded_minor).toBe(200);
    expect(balance()).toBe(100); // nothing taken without review
    // In production nothing runs at all.
    world.calls.length = 0;
    const prod = { ...deps, appEnv: "production" };
    expect(await reconcileBilling(prod)).toEqual({ events: 0, orders: 0, refunds: 0, disputes: 0, errors: 0 });
    expect(world.calls).toEqual([]);
    expect(await requestRefund(prod, ADMIN, { paymentId: pay.id, amountMinor: 100, reason: "Production refund attempt", idempotencyKey: key() })).toMatchObject({ ok: false, code: "production_locked" });
  });
});

describe("Dodo is not connected (architecture only)", () => {
  it("can't be switched on or chosen as default; Stripe settings still save", async () => {
    const on = { enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: true } }, defaultProvider: "stripe" };
    expect(await saveBilling(core, on, ADMIN)).toEqual({ ok: false, error: "Dodo Payments isn't connected yet." });
    expect(await saveBilling(core, { ...on, providers: { stripe: { enabled: true }, dodo: { enabled: false } }, defaultProvider: "dodo" }, ADMIN)).toEqual({ ok: false, error: "Dodo Payments isn't connected yet." });
    expect(await saveBilling(core, { ...on, providers: { stripe: { enabled: true }, dodo: { enabled: false } } }, ADMIN)).toEqual({ ok: true });
    // A stored value that somehow names Dodo is treated as invalid: billing falls back to off.
    core.raw.prepare("UPDATE app_settings SET value = ? WHERE key LIKE 'billing%'").run(JSON.stringify(on));
    const { getBilling } = await import("./settings");
    expect((await getBilling(core)).enabled).toBe(false);
  });
});

describe("workspace isolation", () => {
  it("credits, refunds, take-backs and blocks stay in the paying workspace", async () => {
    const at = new Date().toISOString();
    core.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u2', 'Other', 'other@example.com', 1, ?, ?)`).run(at, at);
    const other = { userId: "u2", email: "other@example.com", emailVerified: true };
    const w2 = await createWorkspace(core, other, { name: "Other", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w2.ok) throw new Error();
    const ws2 = w2.workspace.id;
    const bal2 = () => (core.raw.prepare("SELECT COALESCE(balance, 0) AS b FROM credit_accounts WHERE workspace_id = ?").get(ws2) as { b: number } | undefined)?.b ?? 0;

    // B can't buy for A, and A's order can't be paid into B.
    // Not a member: "not found" (a workspace's existence isn't revealed).
    expect(await startCheckout(deps, { actor: other }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, status: 404 });
    const { session } = await buy("pack_100");
    expect([balance(), bal2()]).toEqual([100, 0]);
    // B buys too.
    const c2 = await startCheckout(deps, { actor: other }, ws2, { packId: "pack_500", idempotencyKey: key() }, "https://x");
    if (!c2.ok) throw new Error();
    Object.assign([...world.sessions.values()].find((x) => x.orderRef === c2.orderId)!, { status: "paid", providerPaymentId: "pi_b" });
    const e2 = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", [...world.sessions.values()].find((x) => x.orderRef === c2.orderId)!.sessionId)), [SECRET], new Date());
    await processEvent(deps, e2.eventRowId!);
    expect([balance(), bal2()]).toEqual([100, 500]);

    // A's refund and dispute affect A only.
    const payA = one<{ id: string; credit_lot_id: string }>("SELECT id, credit_lot_id FROM billing_payments WHERE workspace_id = ?", ws);
    await requestRefund(deps, ADMIN, { paymentId: payA.id, amountMinor: 1000, reason: "Refund A", idempotencyKey: key() });
    world.disputes.set("dp_a", { disputeId: "dp_a", providerPaymentId: session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "open", mode: "test", created: Date.now() });
    const d = await intakeWebhook(core, deps.providers.stripe!, signed(event("charge.dispute.created", "dp_a")), [SECRET], new Date());
    await processEvent(deps, d.eventRowId!);
    const rev = one<{ id: string; workspace_id: string }>("SELECT id, workspace_id FROM billing_reviews WHERE kind = 'refund_takeback'");
    expect(rev.workspace_id).toBe(ws);
    await decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Refund approved" });
    expect([balance(), bal2()]).toEqual([0, 500]);
    expect((core.raw.prepare("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?").get(ws2) as { spending_blocked: number }).spending_blocked).toBe(0);

    // The take-back operation refuses an allocation from another workspace.
    const { takeBackCredits } = await import("@/lib/credits/ledger");
    expect(await takeBackCredits(core, ADMIN, ws2, payA.credit_lot_id, 1, "Wrong workspace", key())).toMatchObject({ ok: false, code: "not_found" });
    expect(bal2()).toBe(500);
  });
});

describe("take-back safeguards", () => {
  it("a decision is idempotent, can't be repeated, and never takes more than the purchase has left", async () => {
    await buy("pack_100");
    const pay = one<{ id: string }>("SELECT id FROM billing_payments");
    await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 1000, reason: "Full", idempotencyKey: key() });
    const rev = one<{ id: string }>("SELECT id FROM billing_reviews");
    const [a, b] = await Promise.all([
      decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Approve once" }),
      decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Approve twice" }),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect(balance()).toBe(0);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_ledger WHERE type = 'reversal'").n).toBe(1);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_review_decisions").n).toBe(1);
    // History stays append-only.
    expect(() => core.raw.prepare("DELETE FROM credit_ledger").run()).toThrow();
    expect(() => core.raw.prepare("UPDATE credit_ledger SET amount = 0").run()).toThrow();
  });

  it("a decision whose batch fails moves no credits (the decision row and the take-back commit together)", async () => {
    await buy("pack_100");
    const pay = one<{ id: string }>("SELECT id FROM billing_payments");
    await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 1000, reason: "Full", idempotencyKey: key() });
    const rev = one<{ id: string }>("SELECT id FROM billing_reviews");
    core.raw.prepare("CREATE TRIGGER test_fail BEFORE INSERT ON billing_review_decisions BEGIN SELECT RAISE(ABORT, 'test_failure'); END").run();
    await expect(decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Approve full refund" })).rejects.toThrow(/test_failure/);
    expect(balance()).toBe(100);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_ledger WHERE type = 'reversal'").n).toBe(0);
    expect(one<{ status: string }>("SELECT status FROM billing_reviews").status).toBe("open");
    core.raw.prepare("DROP TRIGGER test_fail").run();
    expect(await decideReview(core, ADMIN, { reviewId: rev.id, decision: "approve", reason: "Approve full refund" })).toMatchObject({ ok: true, taken: 100 });
  });
});

describe("atomic payment and credit grant (C-62 point 3)", () => {
  it("if the payment row can't be written, no credits are granted; a retry grants once", async () => {
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x");
    if (!c.ok) throw new Error();
    const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    Object.assign(s, { status: "paid", providerPaymentId: "pi_atomic" });
    core.raw.prepare("CREATE TRIGGER test_fail BEFORE INSERT ON billing_payments BEGIN SELECT RAISE(ABORT, 'test_failure'); END").run();
    const e = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s.sessionId)), [SECRET], new Date());
    expect((await processEvent(deps, e.eventRowId!)).status).toBe("failed");
    expect(balance()).toBe(0);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_ledger").n).toBe(0);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_lots").n).toBe(0);
    expect(one<{ status: string }>("SELECT status FROM billing_orders WHERE id = ?", c.orderId).status).toBe("pending");
    core.raw.prepare("DROP TRIGGER test_fail").run();
    expect(await processEvent(deps, e.eventRowId!)).toEqual({ status: "processed", detail: "granted" });
    expect(balance()).toBe(100);
  });

  it("if the ledger entry can't be written, no payment row is recorded", async () => {
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x");
    if (!c.ok) throw new Error();
    const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    Object.assign(s, { status: "paid", providerPaymentId: "pi_atomic2" });
    core.raw.prepare("CREATE TRIGGER test_fail BEFORE INSERT ON credit_ledger BEGIN SELECT RAISE(ABORT, 'test_failure'); END").run();
    const e = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s.sessionId)), [SECRET], new Date());
    expect((await processEvent(deps, e.eventRowId!)).status).toBe("failed");
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_payments").n).toBe(0);
    expect(one<{ status: string }>("SELECT status FROM billing_orders WHERE id = ?", c.orderId).status).toBe("pending");
    core.raw.prepare("DROP TRIGGER test_fail").run();
  });
});

describe("admin test purchases", () => {
  it("create an order only; credits still need a verified test payment", async () => {
    const c = await startCheckout(deps, { admin: ADMIN.email }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://x");
    expect(c.ok).toBe(true);
    expect(balance()).toBe(0);
    expect(one<{ user_id: string }>("SELECT user_id FROM billing_orders").user_id).toBe("admin");
    expect(await startCheckout(deps, { admin: ADMIN.email }, "ws_missing", { packId: "pack_100", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, status: 404 });
  });
});

describe("return links", () => {
  it("use the configured app URL, not the request's host", () => {
    const req = new Request("https://evil.example/api/app/actions");
    expect(returnOrigin({ DB: {} as never, PUBLIC_APP_URL: "https://uaegtm-staging.uaegtm.workers.dev" }, req)).toBe("https://uaegtm-staging.uaegtm.workers.dev");
    expect(returnOrigin({ DB: {} as never, PUBLIC_APP_URL: "not a url" }, new Request("https://uaegtm-staging.uaegtm.workers.dev/x"))).toBe("https://uaegtm-staging.uaegtm.workers.dev");
  });
});

// Add-on credits and 12-month expiry (C-127): the add-on is priced on the server, paid in the same payment
// and granted as part of one purchase; a choice the browser changes can't reuse an order; expiry is per
// purchase, in calendar months.
describe("add-on credits at checkout (C-127)", () => {
  beforeEach(setup);
  const on = (id: string) => core.raw.prepare("UPDATE billing_packs SET active = 1 WHERE id = ?").run(id);
  const price = (id: string) => one<{ amount_minor: number }>("SELECT amount_minor FROM billing_prices WHERE pack_id = ? AND active = 1 ORDER BY version DESC LIMIT 1", id).amount_minor;
  const packCredits = (id: string) => one<{ credits: number }>("SELECT credits FROM billing_packs WHERE id = ?", id).credits;

  it("prices pack + add-on on the server and grants the total once, after payment", async () => {
    on("topup_500");
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", addonPackId: "topup_500", idempotencyKey: key(), }, "https://x");
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    const o = one<{ credits: number; amount_minor: number; addon_pack_id: string; addon_credits: number; addon_amount_minor: number }>("SELECT credits, amount_minor, addon_pack_id, addon_credits, addon_amount_minor FROM billing_orders WHERE id = ?", c.orderId);
    expect(o).toMatchObject({ credits: packCredits("pack_starter") + 500, amount_minor: price("pack_starter") + price("topup_500"), addon_pack_id: "topup_500", addon_credits: 500, addon_amount_minor: price("topup_500") });
    const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
    expect(s.amountMinor).toBe(o.amount_minor);
    s.status = "paid";
    s.providerPaymentId = `pi_${key().slice(0, 16)}`;
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", s.sessionId)), [SECRET], new Date());
    await processEvent(deps, r.eventRowId!);
    expect(balance()).toBe(o.credits);
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM credit_lots WHERE workspace_id = ? AND source = 'purchase'", ws).n).toBe(1);
  });

  it("refuses an add-on that is off, missing, a main package, or on a top-up; nothing is ordered", async () => {
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", addonPackId: "topup_500", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "addon_unavailable" });
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", addonPackId: "nope", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "addon_unavailable" });
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", addonPackId: "pack_growth", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "addon_unavailable" });
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", addonPackId: 42, idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "invalid" });
    on("topup_500");
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "topup_500", addonPackId: "topup_500", idempotencyKey: key() }, "https://x")).toMatchObject({ ok: false, code: "invalid" });
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_orders").n).toBe(0);
  });

  it("a repeated request with a different pack or add-on can't reuse the order", async () => {
    on("topup_500");
    const k = key();
    const a = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", idempotencyKey: k }, "https://x");
    expect(a.ok).toBe(true);
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_starter", addonPackId: "topup_500", idempotencyKey: k }, "https://x")).toMatchObject({ ok: false, code: "order_mismatch" });
    expect(await startCheckout(deps, { actor: owner }, ws, { packId: "pack_growth", idempotencyKey: k }, "https://x")).toMatchObject({ ok: false, code: "order_mismatch" });
    expect(one<{ n: number }>("SELECT COUNT(*) AS n FROM billing_orders").n).toBe(1);
  });

  it("the database refuses half an add-on", () => {
    expect(() => core.raw.prepare(`INSERT INTO billing_orders (id, workspace_id, user_id, idempotency_key, pack_id, price_id, provider, credits, amount_minor, currency, mode, environment, status, created_at, updated_at, addon_credits) VALUES ('o2', '${ws}', 'u1', 'k2', 'pack_100', 'bpr_stripe_100_v1', 'stripe', 100, 1000, 'AED', 'test', 'staging', 'created', 't', 't', 500)`).run()).toThrow(/CHECK/);
  });

  it("each purchase expires 12 calendar months after it was paid; a new purchase never moves an older one", async () => {
    const { getPolicies, savePolicies } = await import("@/lib/credits/settings");
    const p = await getPolicies(core);
    await savePolicies(core, { ...p, sources: { ...p.sources, purchase: { ...p.sources.purchase, expiry: { mode: "months", months: 12 } } } }, ADMIN, "test");
    await buy("pack_100");
    const first = one<{ id: string; expires_at: string; created_at: string }>("SELECT id, expires_at, created_at FROM credit_lots WHERE workspace_id = ? AND source = 'purchase'", ws);
    const made = new Date(first.created_at);
    const exp = new Date(first.expires_at);
    expect(exp.getUTCFullYear() * 12 + exp.getUTCMonth() - (made.getUTCFullYear() * 12 + made.getUTCMonth())).toBe(12);
    await buy("pack_500");
    expect(one<{ expires_at: string }>("SELECT expires_at FROM credit_lots WHERE id = ?", first.id).expires_at).toBe(first.expires_at);
    expect(one<{ n: number }>("SELECT COUNT(DISTINCT id) AS n FROM credit_lots WHERE workspace_id = ? AND source = 'purchase'", ws).n).toBe(2);
  });
});
