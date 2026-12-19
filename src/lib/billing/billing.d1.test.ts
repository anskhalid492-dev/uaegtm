// Billing on the real Cloudflare D1 engine (local workerd via Wrangler), with the same migrations
// the build applies: concurrent webhooks, webhook vs reconciliation, concurrent admin decisions,
// atomic payment + grant, take-back shortfalls and the database's own guards. Synthetic data and a
// fake provider only; no provider is called. Run: npm run test:d1.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { spend } from "@/lib/credits/ledger";
import { changePrice, listPricedActions } from "@/lib/credits/prices";
import { reconcile } from "@/lib/credits/reports";
import type { Db } from "@/lib/db/types";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { fakeProvider, newWorld, signedRequest, stripeEvent, WEBHOOK_SECRET, type World } from "./billing.testutil";
import { decideReview, intakeWebhook, processEvent, reconcileBilling, type BillingDeps } from "./core";
import { requestRefund, startCheckout } from "./orders";
import { saveBilling } from "./settings";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-billing-d1-"));
const ADMIN = { email: "test-admin@example.com" };
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>;
let db: Db;
let world: World;
let deps: BillingDeps;
let n = 0;
const key = () => `bd1-${++n}-${crypto.randomUUID().replace(/-/g, "")}`;
const first = <T>(sql: string, ...a: unknown[]) => db.prepare(sql).bind(...a).first<T>();
const count = async (sql: string, ...a: unknown[]) => (await first<{ n: number }>(sql, ...a))!.n;
const balance = async (ws: string) => (await first<{ b: number }>("SELECT balance AS b FROM credit_accounts WHERE workspace_id = ?", ws))?.b ?? 0;
const ledgerOk = async (ws: string) => expect((await reconcile(db, ws))[0]).toMatchObject({ ok: true });

async function workspace(): Promise<{ ws: string; owner: Actor }> {
  const id = `user${++n}`;
  const at = new Date().toISOString();
  await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Tester', ?, 1, ?, ?)`).bind(id, `${id}@example.com`, at, at).run();
  const owner = { userId: id, email: `${id}@example.com`, emailVerified: true };
  const w = await createWorkspace(db, owner, { name: `Billing ${n}`, website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error(w.error);
  return { ws: w.workspace.id, owner };
}

/** An order paid at the (fake) provider, no webhook processed yet. */
async function paidOrder(ws: string, owner: Actor, packId = "pack_100") {
  const c = await startCheckout(deps, { actor: owner }, ws, { packId, idempotencyKey: key() }, "https://staging.test");
  if (!c.ok) throw new Error(c.error);
  const s = [...world.sessions.values()].find((x) => x.orderRef === c.orderId)!;
  Object.assign(s, { status: "paid", providerPaymentId: `pi_${key()}` });
  return { orderId: c.orderId, session: s };
}
const webhook = async (type: string, objectId: string) => (await intakeWebhook(db, deps.providers.stripe!, signedRequest(stripeEvent(type, objectId)), [WEBHOOK_SECRET], new Date())).eventRowId!;

beforeAll(async () => {
  const cfg = join(dir, "wrangler.json");
  writeFileSync(
    cfg,
    JSON.stringify({
      name: "uaegtm-billing-d1-test",
      compatibility_date: "2026-12-01",
      d1_databases: [{ binding: "DB", database_name: "billing-d1-test", database_id: "00000000-0000-4000-8000-000000000040", migrations_dir: join(ROOT, "migrations/core") }],
    }),
  );
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], {
    cwd: ROOT,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    stdio: "pipe",
  });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  db = (proxy.env as { DB: unknown }).DB as Db;
  // The original test packs, hidden by core/0029; these tests check payment logic with them.
  await db.prepare("UPDATE billing_packs SET active = 1 WHERE id IN ('pack_100', 'pack_500', 'pack_1000')").run();
  for (const a of await listPricedActions(db)) {
    const r = await changePrice(db, ADMIN, a.key, { credits: 1, description: "Test value (billing D1)", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for D1 test" });
    if (!r.ok) throw new Error(r.message);
  }
  world = newWorld();
  deps = { core: db, appEnv: "staging", providers: { stripe: fakeProvider(world) } };
  await saveBilling(db, { enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: false } }, defaultProvider: "stripe" }, ADMIN);
});

afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("billing on real D1", () => {
  it("20 concurrent notifications for one payment grant once", async () => {
    const { ws, owner } = await workspace();
    const { orderId, session } = await paidOrder(ws, owner, "pack_500");
    const types = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];
    const ids = await Promise.all(Array.from({ length: 20 }, (_, i) => webhook(types[i % 2], session.sessionId)));
    expect(new Set(ids).size).toBe(20);
    const results = await Promise.all(ids.map((id) => processEvent(deps, id)));
    expect(results.filter((r) => r.detail === "granted")).toHaveLength(1);
    expect(results.every((r) => r.status === "processed")).toBe(true);
    expect(await balance(ws)).toBe(500);
    expect(await count("SELECT COUNT(*) AS n FROM credit_ledger WHERE workspace_id = ? AND type = 'grant'", ws)).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM billing_payments WHERE order_id = ?", orderId)).toBe(1);
    await ledgerOk(ws);
  });

  it("a webhook and reconciliation racing for the same payment grant once", async () => {
    const { ws, owner } = await workspace();
    const { orderId, session } = await paidOrder(ws, owner);
    await db.prepare("UPDATE billing_orders SET created_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").bind(orderId).run(); // old enough for reconciliation
    const ev = await webhook("checkout.session.completed", session.sessionId);
    await Promise.all([processEvent(deps, ev), reconcileBilling(deps), processEvent(deps, ev), reconcileBilling(deps)]);
    expect(await balance(ws)).toBe(100);
    expect(await count("SELECT COUNT(*) AS n FROM billing_payments WHERE order_id = ?", orderId)).toBe(1);
    expect((await first<{ status: string }>("SELECT status FROM billing_orders WHERE id = ?", orderId))!.status).toBe("paid");
    await ledgerOk(ws);
  });

  it("payment row and credits commit together: a failure leaves neither, a retry grants once", async () => {
    const { ws, owner } = await workspace();
    const { session } = await paidOrder(ws, owner);
    await db.prepare("CREATE TRIGGER d1_test_fail BEFORE INSERT ON billing_payments BEGIN SELECT RAISE(ABORT, 'test_failure'); END").run();
    const ev = await webhook("checkout.session.completed", session.sessionId);
    try {
      expect((await processEvent(deps, ev)).status).toBe("failed");
      expect(await count("SELECT COUNT(*) AS n FROM credit_ledger WHERE workspace_id = ?", ws)).toBe(0);
      expect(await count("SELECT COUNT(*) AS n FROM credit_lots WHERE workspace_id = ?", ws)).toBe(0);
      expect(await balance(ws)).toBe(0);
    } finally {
      await db.prepare("DROP TRIGGER d1_test_fail").run();
    }
    await db.prepare("CREATE TRIGGER d1_test_fail BEFORE INSERT ON credit_ledger BEGIN SELECT RAISE(ABORT, 'test_failure'); END").run();
    try {
      expect((await processEvent(deps, ev)).status).toBe("failed");
      expect(await count("SELECT COUNT(*) AS n FROM billing_payments WHERE workspace_id = ?", ws)).toBe(0);
    } finally {
      await db.prepare("DROP TRIGGER d1_test_fail").run();
    }
    expect(await processEvent(deps, ev)).toEqual({ status: "processed", detail: "granted" });
    expect(await balance(ws)).toBe(100);
    await ledgerOk(ws);
  });

  it("partial refunds, concurrent decisions and a shortfall: never negative, ledger reconciles", async () => {
    const { ws, owner } = await workspace();
    const { session } = await paidOrder(ws, owner, "pack_500");
    await processEvent(deps, await webhook("checkout.session.completed", session.sessionId));
    expect(await balance(ws)).toBe(500);
    // The customer spends 400 of the 500.
    const s = await spend(db, { workspaceId: ws, actor: { type: "customer", id: owner.userId }, lines: [{ actionKey: "b2b.email_reveal", quantity: 400 }], idempotencyKey: key() });
    expect(s.ok).toBe(true);
    const pay = (await first<{ id: string }>("SELECT id FROM billing_payments WHERE workspace_id = ?", ws))!;

    // Two partial refunds of 30% each (AED 13.50 of 45.00).
    await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 1350, reason: "Partial 1", idempotencyKey: key() });
    const r1 = (await first<{ id: string; proposed_credits: number }>("SELECT id, proposed_credits FROM billing_reviews WHERE payment_id = ? AND status = 'open'", pay.id))!;
    expect(r1.proposed_credits).toBe(150);
    // Five admins decide at once: exactly one decision and one take-back.
    const outcomes = await Promise.all(Array.from({ length: 5 }, (_, i) => decideReview(db, ADMIN, { reviewId: r1.id, decision: "approve", reason: `Decision ${i}` }).catch((e) => ({ ok: false, error: String(e) }))));
    expect(outcomes.filter((o) => o.ok)).toHaveLength(1);
    expect(await count("SELECT COUNT(*) AS n FROM billing_review_decisions WHERE review_id = ?", r1.id)).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM credit_ledger WHERE workspace_id = ? AND type = 'reversal'", ws)).toBe(1);
    expect(await balance(ws)).toBe(0); // 100 left; 150 approved → 100 taken, 50 shortfall
    expect(await count("SELECT COALESCE(SUM(amount), 0) AS n FROM credit_shortfalls WHERE workspace_id = ?", ws)).toBe(50);

    await requestRefund(deps, ADMIN, { paymentId: pay.id, amountMinor: 1350, reason: "Partial 2", idempotencyKey: key() });
    const r2 = (await first<{ id: string; proposed_credits: number }>("SELECT id, proposed_credits FROM billing_reviews WHERE payment_id = ? AND status = 'open'", pay.id))!;
    expect(r2.proposed_credits).toBe(150); // floor(500 × 2700 / 4500) = 300, minus 150 approved
    const d = await decideReview(db, ADMIN, { reviewId: r2.id, decision: "reduce", approvedCredits: 60, reason: "Goodwill: 90 credits kept" });
    expect(d).toMatchObject({ ok: true, taken: 0, shortfall: 60 });
    expect(await balance(ws)).toBe(0);
    expect((await first<{ b: number }>("SELECT MIN(balance_after) AS b FROM credit_ledger WHERE workspace_id = ?", ws))!.b).toBeGreaterThanOrEqual(0);
    await ledgerOk(ws);
  });

  it("the database refuses edits to decisions, decisions on closed reviews, and live rows", async () => {
    const dec = await first<{ id: string; review_id: string }>("SELECT id, review_id FROM billing_review_decisions LIMIT 1");
    await expect(db.prepare("UPDATE billing_review_decisions SET approved_credits = 0 WHERE id = ?").bind(dec!.id).run()).rejects.toThrow();
    await expect(db.prepare("DELETE FROM billing_review_decisions WHERE id = ?").bind(dec!.id).run()).rejects.toThrow();
    await expect(
      db.prepare("INSERT INTO billing_review_decisions (id, review_id, admin_email, decision, proposed_credits, approved_credits, reason, created_at) VALUES ('d2', ?, 'a@example.com', 'dismiss', 0, 0, 'again', '2026-12-16')").bind(dec!.review_id).run(),
    ).rejects.toThrow();
    await expect(db.prepare("UPDATE billing_prices SET amount_minor = 1").run()).rejects.toThrow();
    await expect(db.prepare("INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, reason, created_by, created_at) VALUES ('live', 'pack_100', 'stripe', 99, 1, 'AED', 0, 1, 'x', 'x', 'x')").run()).rejects.toThrow(/CHECK/);
    await expect(db.prepare("INSERT INTO billing_reviews (id, kind, source_ref, proposed_credits, created_at) VALUES ('rv', 'mismatch', 'x', 0, 'x')").run()).rejects.toThrow(/CHECK/); // only 'unmatched' may lack a workspace
    await expect(db.prepare("INSERT INTO billing_reviews (id, kind, source_ref, proposed_credits, created_at) VALUES ('rv2', 'unmatched', 'y', 5, 'x')").run()).rejects.toThrow(/CHECK/); // only take-backs propose credits
  });

  it("a dispute blocks spending; reconciliation finds a missed refund; nothing moves without review", async () => {
    const { ws, owner } = await workspace();
    const { session } = await paidOrder(ws, owner);
    await processEvent(deps, await webhook("checkout.session.completed", session.sessionId));
    world.disputes.set("dp_d1", { disputeId: "dp_d1", providerPaymentId: session.providerPaymentId, amountMinor: 1000, currency: "AED", status: "open", mode: "test", created: Date.now() });
    world.refunds.set("re_d1", { refundId: "re_d1", providerPaymentId: session.providerPaymentId, amountMinor: 500, currency: "AED", status: "succeeded", ourRef: null, mode: "test", created: Date.now() });
    await Promise.all([reconcileBilling(deps), reconcileBilling(deps)]);
    expect((await first<{ spending_blocked: number }>("SELECT spending_blocked FROM credit_accounts WHERE workspace_id = ?", ws))!.spending_blocked).toBe(1);
    const blocked = await spend(db, { workspaceId: ws, actor: { type: "customer", id: owner.userId }, lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }], idempotencyKey: key() });
    expect(blocked.ok).toBe(false);
    expect(await count("SELECT COUNT(*) AS n FROM billing_refunds WHERE workspace_id = ? AND status = 'succeeded'", ws)).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM billing_reviews WHERE workspace_id = ? AND kind = 'refund_takeback'", ws)).toBe(1);
    expect(await balance(ws)).toBe(100);
    await ledgerOk(ws);
  });
});
