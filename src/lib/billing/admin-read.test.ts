// W3.6: read-only billing queries for the admin pages (C-67 decision 1). Synthetic data, fake provider.
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { decideReview, intakeWebhook, processEvent, type BillingDeps } from "./core";
import { billingCounts, getPayment, listEvents, listOrders, listPayments, listReviews } from "./admin-read";
import { requestRefund, startCheckout } from "./orders";
import { saveBilling } from "./settings";
import { fakeProvider, newWorld, signedRequest, stripeEvent, WEBHOOK_SECRET, type World } from "./billing.testutil";

const ADMIN = { email: "admin@example.com" };
type Raw = Db & { raw: { prepare(s: string): { run(...a: unknown[]): unknown; all(...a: unknown[]): unknown[]; get(...a: unknown[]): unknown } } };
const SECRET = WEBHOOK_SECRET;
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
const one = <T>(sql: string, ...a: unknown[]) => core.raw.prepare(sql).get(...a) as T;

beforeEach(setup);

describe("admin billing reads", () => {
  it("are empty on a fresh database", async () => {
    expect((await listOrders(core, {})).rows).toEqual([]);
    expect((await listPayments(core, {})).rows).toEqual([]);
    expect((await listReviews(core, {})).rows).toEqual([]);
    expect((await listEvents(core, {})).rows).toEqual([]);
    expect(await billingCounts(core)).toEqual({ orders: {}, payments: 0, refunds: 0, openDisputes: 0, openReviews: 0, failedEvents: 0, staleOpenOrders: 0, unprocessedEvents: 0, paymentsWithoutGrant: 0 });
  });

  it("match the records of a purchase, a refund and a decided review, without personal data", async () => {
    const { orderId } = await buy("pack_500");
    const orders = await listOrders(core, {});
    expect(orders.rows).toHaveLength(1);
    expect(orders.rows[0]).toMatchObject({ id: orderId, workspaceName: "Acme", status: "paid", credits: 500 });
    expect(JSON.stringify(orders.rows)).not.toContain("owner@example.com");
    const pays = await listPayments(core, {});
    const pay = pays.rows[0];
    expect(pay).toMatchObject({ orderId, creditsGranted: 500, refundedMinor: 0, openDisputes: 0 });
    expect(orders.rows[0].paymentId).toBe(pay.id);

    expect(await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: pay.amountMinor / 2, reason: "Test partial refund", idempotencyKey: key() })).toMatchObject({ ok: true });
    const detail = (await getPayment(core, pay.id))!;
    expect(detail.refunds).toHaveLength(1);
    expect(detail.reviews).toHaveLength(1);
    expect(detail.reviews[0]).toMatchObject({ kind: "refund_takeback", status: "open", proposedCredits: 250 });
    expect(detail.basis).toMatchObject({ cap: 250, proposal: 0, open: 250 });
    expect(detail.lotRemaining).toBe(500);
    expect((await listPayments(core, { refunded: true })).rows).toHaveLength(1);
    expect((await listPayments(core, { disputed: true })).rows).toHaveLength(0);

    const open = await listReviews(core, { status: "open" });
    expect(open.rows).toHaveLength(1);
    expect(await decideReview(core, ADMIN, { reviewId: open.rows[0].id, decision: "reduce", approvedCredits: 200, reason: "Partial take-back agreed" })).toMatchObject({ ok: true });
    const decided = await listReviews(core, { status: "decided" });
    expect(decided.rows[0].decisions).toEqual([expect.objectContaining({ decision: "reduce", proposedCredits: 250, approvedCredits: 200, adminEmail: ADMIN.email })]);
    expect((await listReviews(core, { status: "open" })).rows).toEqual([]);

    const counts = await billingCounts(core);
    const direct = (sql: string) => one<{ n: number }>(sql).n;
    expect(counts.payments).toBe(direct("SELECT COUNT(*) AS n FROM billing_payments"));
    expect(counts.refunds).toBe(direct("SELECT COUNT(*) AS n FROM billing_refunds"));
    expect(counts.orders).toEqual({ paid: 1 });
    expect(counts.paymentsWithoutGrant).toBe(0);
    expect((await listEvents(core, { status: "processed" })).rows.length).toBe(direct("SELECT COUNT(*) AS n FROM billing_events WHERE status = 'processed'"));
  });

  it("infer stale orders and unprocessed events from records only", async () => {
    const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: key() }, "https://staging.test");
    if (!c.ok) throw new Error(c.error);
    expect((await billingCounts(core)).staleOpenOrders).toBe(0);
    core.raw.prepare("UPDATE billing_orders SET created_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").run(c.orderId);
    const r = await intakeWebhook(core, deps.providers.stripe!, signed(event("checkout.session.completed", "cs_none")), [SECRET], new Date());
    core.raw.prepare("UPDATE billing_events SET received_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").run(r.eventRowId!);
    const counts = await billingCounts(core);
    expect(counts.staleOpenOrders).toBe(1);
    expect(counts.unprocessedEvents).toBe(1);
    void processEvent;
  });
});
