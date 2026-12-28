import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { createWorkspace } from "@/lib/workspaces/service";
import {
  adminDebit,
  changeExpiry,
  extendHold,
  grant,
  hold,
  refund,
  releaseHold,
  revokeLot,
  setMemberLimit,
  setSpendingBlocked,
  settleHold,
  spend,
  sweepCredits,
} from "./ledger";
import { changePrice, currentPrice, listPricedActions } from "./prices";
import { creditComposition, creditSummary, listEntries, reconcile, usageByMember, usageByProduct } from "./reports";
import { confirmUnlock, entitledFields, quoteUnlock, refKey, type PrivacyPort, type RecordRef } from "./unlocks";
import { maybeGrantTrial, overrideTrial, suspiciousTrialActivity } from "./trials";
import { DEFAULT_TRIAL, saveTrialSettings } from "./settings";

let db: ReturnType<typeof createTestDb>;
const ADMIN = { email: "support@munchreach.com", ip: "203.0.113.9" };
let n = 0;
const key = () => `k-${++n}`;
const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

async function workspace(email = `o${++n}@acme.example`, name = "Acme") {
  const id = `u${++n}`;
  const at = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Owner', ?, 1, ?, ?)`).run(id, email, at, at);
  const actor = { userId: id, email, emailVerified: true };
  const w = await createWorkspace(db, actor, { name, website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error(w.error);
  return { ws: w.workspace.id, user: { type: "customer" as const, id }, actor };
}
async function enableAll(core: Db) {
  for (const a of await listPricedActions(core)) {
    const r = await changePrice(core, ADMIN, a.key, { credits: a.key === "b2b.phone_reveal" ? 3 : 1, description: "Test value for tests", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
    if (!r.ok) throw new Error(r.message);
  }
}
const give = (ws: string, credits: number, expiresAt: string | null = null, source: "admin_grant" | "promotional" | "purchase" = "admin_grant") =>
  grant(db, { workspaceId: ws, source, credits, expiresAt, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: key(), audit: ADMIN });
const one = (ws: string, user: { type: "customer"; id: string }, action = "b2b.email_reveal", k = key()) => spend(db, { workspaceId: ws, actor: user, lines: [{ actionKey: action, quantity: 1 }], idempotencyKey: k });
const balanced = async (ws: string) => {
  const [r] = await reconcile(db, ws);
  expect(r, "reconciliation").toMatchObject({ ok: true });
  return r;
};

beforeEach(async () => {
  db = createTestDb("core");
  await enableAll(db);
});

describe("grants, spending order and expiry", () => {
  it("spends soonest-expiring credits first and credits without expiry last", async () => {
    const { ws, user } = await workspace();
    const never = await give(ws, 5, null);
    const late = await give(ws, 5, future(30));
    const soon = await give(ws, 2, future(2));
    expect(never.ok && late.ok && soon.ok).toBe(true);
    const r = await spend(db, { workspaceId: ws, actor: user, lines: [{ actionKey: "b2b.email_reveal", quantity: 4 }], idempotencyKey: key() });
    expect(r).toMatchObject({ ok: true, charged: 4, balanceAfter: 8 });
    const rem = (id: string) => (db.raw.prepare("SELECT remaining FROM credit_lots WHERE id = ?").get(id) as { remaining: number }).remaining;
    expect([rem((soon as { lotId: string }).lotId), rem((late as { lotId: string }).lotId), rem((never as { lotId: string }).lotId)]).toEqual([0, 3, 5]);
    await balanced(ws);
  });

  it("expired credits can't be spent, even before the nightly sweep; the sweep records the expiry", async () => {
    const { ws, user } = await workspace();
    const g = (await give(ws, 3, future(1))) as { lotId: string };
    db.raw.prepare("UPDATE credit_lots SET expires_at = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), g.lotId);
    expect(await one(ws, user)).toMatchObject({ ok: false, code: "insufficient_credits" });
    expect((await creditSummary(db, ws)).available).toBe(0);
    const s = await sweepCredits(db, { graceMinutes: 5 });
    expect(s.expiredWorkspaces).toBe(1);
    expect(db.raw.prepare("SELECT status, remaining FROM credit_lots WHERE id = ?").get(g.lotId)).toEqual({ status: "expired", remaining: 0 });
    const e = await listEntries(db, { workspaceId: ws, type: "expire" });
    expect(e.rows.map((r) => r.amount)).toEqual([-3]);
    await balanced(ws);
  });

  it("an expiry change is its own recorded event; closed allocations can't change", async () => {
    const { ws } = await workspace();
    const g = (await give(ws, 3, future(5))) as { lotId: string };
    expect(await changeExpiry(db, ADMIN, g.lotId, future(60), "Extended for onboarding", key())).toMatchObject({ ok: true });
    expect(await changeExpiry(db, ADMIN, g.lotId, null, "x", key())).toMatchObject({ ok: false, code: "invalid" });
    const e = await listEntries(db, { workspaceId: ws, type: "expiry_change" });
    expect(e.rows).toHaveLength(1);
    expect(JSON.parse(e.rows[0].detail!)).toMatchObject({ to: expect.any(String) });
    await revokeLot(db, ADMIN, g.lotId, "reversal", "Granted by mistake", key());
    expect(await changeExpiry(db, ADMIN, g.lotId, future(90), "Try again", key())).toMatchObject({ ok: false, code: "conflict" });
    expect(() => db.raw.prepare("UPDATE credit_lots SET expires_at = ? WHERE id = ?").run(future(9), g.lotId)).toThrow(/lot_closed/);
    await balanced(ws);
  });
});

describe("integrity", () => {
  it("concurrent spends never exceed the balance and never go negative", async () => {
    const { ws, user } = await workspace();
    await give(ws, 5);
    const results = await Promise.all(Array.from({ length: 12 }, () => one(ws, user)));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && ["insufficient_credits", "conflict"].includes(r.code))).toBe(true);
    expect((await creditSummary(db, ws)).available).toBe(0);
    await balanced(ws);
  });

  it("a repeated request is charged once; a reused key with different parameters is refused", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const k = key();
    const [a, b, c] = await Promise.all([one(ws, user, "b2b.email_reveal", k), one(ws, user, "b2b.email_reveal", k), one(ws, user, "b2b.email_reveal", k)]);
    expect([a, b, c].every((r) => r.ok)).toBe(true);
    expect([a, b, c].filter((r) => r.ok && r.replayed)).toHaveLength(2);
    expect((await creditSummary(db, ws)).available).toBe(9);
    expect(await one(ws, user, "b2b.phone_reveal", k)).toMatchObject({ ok: false, code: "idempotency_mismatch" });
    // Duplicate grants (e.g. a billing event delivered twice) add credits once.
    const g = { workspaceId: ws, source: "purchase" as const, credits: 50, expiresAt: null, actor: { type: "billing" as const, id: null }, reason: "Invoice INV-1", idempotencyKey: "billing:evt_1" };
    const [g1, g2] = await Promise.all([grant(db, g), grant(db, g)]);
    expect([g1, g2].filter((r) => r.ok && !r.replayed)).toHaveLength(1);
    expect((await creditSummary(db, ws)).available).toBe(59);
    await balanced(ws);
  });

  it("history can't be edited or deleted; a failed batch leaves nothing behind", async () => {
    const { ws, user } = await workspace();
    await give(ws, 3);
    expect(() => db.raw.prepare("UPDATE credit_ledger SET amount = 999").run()).toThrow(/ledger_append_only/);
    expect(() => db.raw.prepare("DELETE FROM credit_ledger").run()).toThrow(/ledger_append_only/);
    expect(() => db.raw.prepare("DELETE FROM credit_lot_moves").run()).toThrow(/ledger_append_only/);
    expect(() => db.raw.prepare("UPDATE credit_prices SET credits = 0").run()).toThrow(/prices_append_only/);
    const before = (db.raw.prepare("SELECT COUNT(*) n FROM credit_ledger").get() as { n: number }).n;
    // An unlock row that can't be inserted (unknown ledger entry) makes the whole spend roll back.
    const r = spend(db, {
      workspaceId: ws,
      actor: user,
      lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }],
      idempotencyKey: key(),
      after: () => [db.prepare("INSERT INTO unlocks (workspace_id, product, record_type, record_id, field, entry_id, unlocked_at) VALUES (?, 'b2b', 'person', 'p1', 'email', 'missing-entry', 'x')").bind(ws)],
    });
    await expect(r).rejects.toThrow(/FOREIGN KEY/);
    expect((db.raw.prepare("SELECT COUNT(*) n FROM credit_ledger").get() as { n: number }).n).toBe(before);
    expect((await creditSummary(db, ws)).available).toBe(3);
    await balanced(ws);
  });

  it("isolation and authorization: another workspace's credits are untouched; suspended or blocked workspaces can't spend", async () => {
    const a = await workspace();
    const b = await workspace();
    await give(a.ws, 5);
    // A customer of B naming A's workspace id: the service layer checks membership first (authorize);
    // the ledger itself only ever moves credits within the workspace the lots belong to.
    expect(await one(b.ws, b.user)).toMatchObject({ ok: false, code: "insufficient_credits" });
    expect((await creditSummary(db, a.ws)).available).toBe(5);
    db.raw.prepare("UPDATE workspaces SET status = 'suspended' WHERE id = ?").run(a.ws);
    expect(await one(a.ws, a.user)).toMatchObject({ ok: false, code: "forbidden" });
    expect((await give(a.ws, 2)).ok).toBe(true); // admins can still correct a suspended workspace
    db.raw.prepare("UPDATE workspaces SET status = 'active' WHERE id = ?").run(a.ws);
    expect(await setSpendingBlocked(db, ADMIN, a.ws, true, "awiiiiiii")).toMatchObject({ ok: false, code: "invalid" }); // under 10 characters
    await setSpendingBlocked(db, ADMIN, a.ws, true, "Under review for a dispute");
    expect(await one(a.ws, a.user)).toMatchObject({ ok: false, code: "spending_blocked" });
    await setSpendingBlocked(db, ADMIN, a.ws, false, "Resolved after review");
    expect((await one(a.ws, a.user)).ok).toBe(true);
    expect(db.raw.prepare("SELECT code FROM credit_failures ORDER BY created_at").all().map((r) => (r as { code: string }).code)).toEqual(expect.arrayContaining(["insufficient_credits", "spending_blocked"]));
  });

  it("member spending controls: off, and a monthly limit", async () => {
    const { ws, user } = await workspace();
    await give(ws, 20);
    await setMemberLimit(db, ws, user.id!, "owner", { spendingEnabled: false, monthlyLimit: null });
    expect(await one(ws, user)).toMatchObject({ ok: false, code: "member_spending_disabled" });
    await setMemberLimit(db, ws, user.id!, "owner", { spendingEnabled: true, monthlyLimit: 4 });
    expect((await one(ws, user, "b2b.phone_reveal")).ok).toBe(true); // 3
    expect((await one(ws, user)).ok).toBe(true); // 4
    expect(await one(ws, user)).toMatchObject({ ok: false, code: "member_limit_reached" });
  });

  it("regression: simultaneous charges can't take a member past their monthly limit", async () => {
    const { ws, user } = await workspace();
    await give(ws, 100);
    await setMemberLimit(db, ws, user.id!, "owner", { spendingEnabled: true, monthlyLimit: 5 });
    const rs = await Promise.all(Array.from({ length: 12 }, () => one(ws, user)));
    expect(rs.filter((r) => r.ok)).toHaveLength(5);
    expect(rs.filter((r) => !r.ok).every((r) => !r.ok && r.code === "member_limit_reached")).toBe(true);
    expect((await creditSummary(db, ws)).available).toBe(95);
    // Holds count toward the limit; releasing or refunding gives the usage back.
    const fresh = await workspace();
    await give(fresh.ws, 100);
    await setMemberLimit(db, fresh.ws, fresh.user.id!, "owner", { spendingEnabled: true, monthlyLimit: 4 });
    const h = (await hold(db, { workspaceId: fresh.ws, actor: fresh.user, line: { actionKey: "b2b.email_reveal", quantity: 4 }, idempotencyKey: key(), minutes: 15 })) as { holdId: string };
    expect(await one(fresh.ws, fresh.user)).toMatchObject({ ok: false, code: "member_limit_reached" });
    await settleHold(db, h.holdId, 1); // 3 returned → usage 1
    const three = await Promise.all([one(fresh.ws, fresh.user), one(fresh.ws, fresh.user), one(fresh.ws, fresh.user), one(fresh.ws, fresh.user)]);
    expect(three.filter((r) => r.ok)).toHaveLength(3);
    const spent = three.find((r) => r.ok) as { entryIds: string[] };
    await refund(db, ADMIN, fresh.ws, spent.entryIds[0], "Bounced email", key());
    expect((await one(fresh.ws, fresh.user)).ok).toBe(true);
    expect(db.raw.prepare("SELECT used FROM credit_member_usage WHERE workspace_id = ?").get(fresh.ws)).toEqual({ used: 4 });
    // Spending turned off between the early check and the charge: the database still refuses it.
    await setMemberLimit(db, fresh.ws, fresh.user.id!, "owner", { spendingEnabled: false, monthlyLimit: null });
    expect(await one(fresh.ws, fresh.user)).toMatchObject({ ok: false, code: "member_spending_disabled" });
    expect(() =>
      db.raw.prepare("UPDATE credit_member_usage SET used = used + 1 WHERE workspace_id = ?").run(fresh.ws),
    ).toThrow(/member_spending_disabled/);
    await balanced(fresh.ws);
  });

  it("member usage: a settled job counts exactly once; releases, timeouts and refunds give back only what they should", async () => {
    const { ws, user } = await workspace();
    await give(ws, 100);
    await setMemberLimit(db, ws, user.id!, "owner", { spendingEnabled: true, monthlyLimit: 10 });
    const used = () => (db.raw.prepare("SELECT used FROM credit_member_usage WHERE workspace_id = ?").get(ws) as { used: number }).used;
    const holdOf = async (q: number, minutes = 15) =>
      (await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.email_reveal", quantity: q }, idempotencyKey: key(), minutes })) as { holdId: string };

    // Hold 4 → usage 4 while running; settle 3 → counts 3 (not 4, not 3+4, not 0).
    const a = await holdOf(4);
    expect(used()).toBe(4);
    expect((await settleHold(db, a.holdId, 3)).ok).toBe(true);
    expect(used()).toBe(3);
    // Settling again (retried job) changes nothing.
    expect((await settleHold(db, a.holdId, 3)).ok).toBe(true);
    expect(await settleHold(db, a.holdId, 1)).toMatchObject({ ok: false, code: "hold_closed" });
    expect(used()).toBe(3);

    // Settling the full amount counts it fully.
    const b = await holdOf(2);
    await settleHold(db, b.holdId, 2);
    expect(used()).toBe(5);

    // Cancelled (released) jobs and timed-out jobs give everything back.
    const c = await holdOf(3);
    await releaseHold(db, c.holdId, "Provider error");
    expect(used()).toBe(5);
    const d = await holdOf(2, 1);
    await sweepCredits(db, { graceMinutes: 1, now: new Date(Date.now() + 5 * 60_000) });
    expect(db.raw.prepare("SELECT status FROM credit_holds WHERE id = ?").get(d.holdId)).toEqual({ status: "timed_out" });
    expect(used()).toBe(5);

    // Refunding a settled job gives back exactly what it charged, once.
    const settle = (db.raw.prepare("SELECT id FROM credit_ledger WHERE hold_id = ? AND type = 'settle'").get(a.holdId) as { id: string }).id;
    expect((await refund(db, ADMIN, ws, settle, "Bad data", key())).ok).toBe(true);
    expect(used()).toBe(2);
    expect((await refund(db, ADMIN, ws, settle, "Again", key())).ok).toBe(false);
    expect(used()).toBe(2);

    // The allowance left is exactly limit − counted usage.
    const rs = await Promise.all(Array.from({ length: 12 }, () => one(ws, user)));
    expect(rs.filter((r) => r.ok)).toHaveLength(8);
    expect(used()).toBe(10);
    await balanced(ws);
  });

  it("disabled actions and free actions", async () => {
    const { ws, user } = await workspace();
    await changePrice(db, ADMIN, "b2b.signals", { credits: 2, description: "Paused for tests", enabled: false, isTest: true, effectiveAt: "", reason: "Pause" });
    expect(await one(ws, user, "b2b.signals")).toMatchObject({ ok: false, code: "action_disabled" });
    await changePrice(db, ADMIN, "b2b.signals", { credits: 0, description: "Free for now", enabled: true, isTest: true, effectiveAt: "", reason: "Make free" });
    expect(await one(ws, user, "b2b.signals")).toMatchObject({ ok: true, charged: 0 }); // no credits needed
  });
});

describe("prices", () => {
  it("a price change is a new version; past charges keep the price they used; scheduled prices wait", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const r1 = (await one(ws, user)) as { priceIds: string[] };
    const v1 = (await currentPrice(db, "b2b.email_reveal"))!.price;
    await changePrice(db, ADMIN, "b2b.email_reveal", { credits: 2, description: "Test value v3", enabled: true, isTest: true, effectiveAt: "", reason: "Test change" });
    const v2 = (await currentPrice(db, "b2b.email_reveal"))!.price;
    expect(v2.version).toBe(v1.version + 1);
    expect(r1.priceIds).toEqual([v1.id]);
    expect((await one(ws, user)) as object).toMatchObject({ ok: true, charged: 2 });
    const [first] = (await listEntries(db, { workspaceId: ws, type: "spend" })).rows.reverse();
    expect(first.charged).toBe(1); // unchanged history
    await changePrice(db, ADMIN, "b2b.email_reveal", { credits: 5, description: "Future test", enabled: true, isTest: true, effectiveAt: future(7), reason: "Scheduled" });
    expect((await currentPrice(db, "b2b.email_reveal"))!.price.credits).toBe(2);
    const listed = (await listPricedActions(db)).find((a) => a.key === "b2b.email_reveal")!;
    expect(listed.scheduled?.credits).toBe(5);
    expect(await changePrice(db, ADMIN, "b2b.email_reveal", { credits: 1, description: "Back", enabled: true, isTest: true, effectiveAt: "2020-01-01", reason: "Backdate" })).toMatchObject({ ok: false });
    expect(await changePrice(db, ADMIN, "b2b.email_reveal", { credits: 1, description: "No reason", enabled: true, isTest: true, effectiveAt: "", reason: "" })).toMatchObject({ ok: false });
  });

  it("all seeded prices are test values and start disabled", async () => {
    const fresh = createTestDb("core");
    const all = await listPricedActions(fresh);
    expect(all).toHaveLength(11);
    expect(all.every((a) => a.current?.is_test === 1 && a.current.enabled === 0)).toBe(true);
  });
});

describe("holds for slow jobs", () => {
  it("hold → settle charges the actual amount and returns the rest; settle/release race closes once", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const h = (await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.phone_reveal", quantity: 2 }, idempotencyKey: key(), minutes: 15 })) as { holdId: string; credits: number };
    expect(h.credits).toBe(6);
    expect(await creditSummary(db, ws)).toMatchObject({ available: 4, reserved: 6 });
    const [s, r] = await Promise.all([settleHold(db, h.holdId, 3), releaseHold(db, h.holdId, "Job failed")]);
    expect([s, r].filter((x) => x.ok)).toHaveLength(1);
    expect([s, r].find((x) => !x.ok)).toMatchObject({ code: "hold_closed" });
    const sum = await creditSummary(db, ws);
    expect(sum.reserved).toBe(0);
    expect([7, 10]).toContain(sum.available); // settled 3 or released all
    expect(await settleHold(db, h.holdId, 1)).toMatchObject({ ok: false, code: "hold_closed" });
    await balanced(ws);
  });

  it("failed job releases to the original allocations; credits whose allocation expired meanwhile are forfeited", async () => {
    const { ws, user } = await workspace();
    const soon = (await give(ws, 4, future(1))) as { lotId: string };
    await give(ws, 10, null);
    const h = (await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.email_reveal", quantity: 6 }, idempotencyKey: key(), minutes: 15 })) as { holdId: string };
    db.raw.prepare("UPDATE credit_lots SET expires_at = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), soon.lotId);
    const r = await releaseHold(db, h.holdId, "Provider error");
    expect(r).toMatchObject({ ok: true, returned: 2, forfeited: 4 });
    expect((await creditSummary(db, ws)).available).toBe(10);
    await balanced(ws);
  });

  it("cleanup never releases a job that is still running; it does release abandoned holds", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const running = (await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.email_reveal", quantity: 2 }, idempotencyKey: key(), minutes: 1 })) as { holdId: string };
    const abandoned = (await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.email_reveal", quantity: 3 }, idempotencyKey: key(), minutes: 1 })) as { holdId: string };
    const later = new Date(Date.now() + 10 * 60_000);
    expect(await extendHold(db, running.holdId, 30)).toMatchObject({ ok: true }); // heartbeat
    const s = await sweepCredits(db, { graceMinutes: 5, now: later });
    expect(s.releasedHolds).toBe(1);
    expect(db.raw.prepare("SELECT status FROM credit_holds WHERE id = ?").get(running.holdId)).toEqual({ status: "held" });
    expect(db.raw.prepare("SELECT status FROM credit_holds WHERE id = ?").get(abandoned.holdId)).toEqual({ status: "timed_out" });
    expect(await extendHold(db, abandoned.holdId, 30)).toMatchObject({ ok: false, code: "hold_closed" });
    expect((await settleHold(db, running.holdId, 2)).ok).toBe(true);
    expect(await creditSummary(db, ws)).toMatchObject({ available: 8, reserved: 0 });
    await balanced(ws);
  });

  it("permission changes during processing: settling finished work still works; new holds don't", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const h = (await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.email_reveal", quantity: 2 }, idempotencyKey: key(), minutes: 15 })) as { holdId: string };
    db.raw.prepare("UPDATE workspaces SET status = 'suspended' WHERE id = ?").run(ws);
    expect(await hold(db, { workspaceId: ws, actor: user, line: { actionKey: "b2b.email_reveal", quantity: 1 }, idempotencyKey: key(), minutes: 15 })).toMatchObject({ ok: false, code: "forbidden" });
    expect((await settleHold(db, h.holdId, 2)).ok).toBe(true);
    await balanced(ws);
  });
});

describe("corrections", () => {
  it("refund returns credits to the original allocation once; expired portions are forfeited", async () => {
    const { ws, user } = await workspace();
    await give(ws, 5);
    const s = (await one(ws, user, "b2b.phone_reveal")) as { entryIds: string[] };
    const r = await refund(db, ADMIN, ws, s.entryIds[0], "Wrong number reported", key());
    expect(r).toMatchObject({ ok: true, returned: 3, forfeited: 0 });
    expect(await refund(db, ADMIN, ws, s.entryIds[0], "Again", key())).toMatchObject({ ok: false });
    expect(await usageByProduct(db, ws)).toEqual([]);
    expect((await creditSummary(db, ws)).available).toBe(5);
    expect(db.raw.prepare("SELECT action FROM admin_audit_log WHERE action = 'credits.refunded'").all()).toHaveLength(1);
    await balanced(ws);
  });

  it("admin deduction needs a reason and never takes the balance below zero", async () => {
    const { ws } = await workspace();
    await give(ws, 5);
    expect(await adminDebit(db, ADMIN, ws, 2, "", key())).toMatchObject({ ok: false, code: "invalid" });
    expect(await adminDebit(db, ADMIN, ws, 6, "Too much", key())).toMatchObject({ ok: false, code: "insufficient_credits" });
    expect((await adminDebit(db, ADMIN, ws, 2, "Duplicate grant correction", key())).ok).toBe(true);
    expect((await creditSummary(db, ws)).available).toBe(3);
    await balanced(ws);
  });

  it("chargeback: takes back what's left, records the rest as a shortfall, flags and blocks the workspace", async () => {
    const { ws, user } = await workspace();
    const p = (await give(ws, 10, null, "purchase")) as { lotId: string };
    await spend(db, { workspaceId: ws, actor: user, lines: [{ actionKey: "b2b.email_reveal", quantity: 7 }], idempotencyKey: key() });
    const r = await revokeLot(db, ADMIN, p.lotId, "chargeback", "Card dispute DP-123", key());
    expect(r).toMatchObject({ ok: true, recovered: 3, shortfall: 7 });
    expect(await creditSummary(db, ws)).toMatchObject({ available: 0, spendingBlocked: true, review: true });
    expect(db.raw.prepare("SELECT amount, status FROM credit_shortfalls").all()).toEqual([{ amount: 7, status: "open" }]);
    await give(ws, 5);
    expect(await one(ws, user)).toMatchObject({ ok: false, code: "spending_blocked" });
    await balanced(ws);
  });
});

describe("unlocks", () => {
  const people = (ids: string[], fields = ["email"]) => ids.map((id) => ({ product: "b2b", recordType: "person", recordId: id, fields }));
  const none: PrivacyPort = { check: async () => new Map() };

  it("preview shows the cost; confirming charges once; repeat unlocks and exports are free", async () => {
    const { ws, user } = await workspace();
    await give(ws, 20);
    const q = (await quoteUnlock(db, ws, people(["p1", "p2", "p3"], ["email", "phone"]), none)) as { quote: { total: number; newFields: number; token: string; balanceAfter: number } };
    expect(q.quote).toMatchObject({ newFields: 6, total: 12, balanceAfter: 8 });
    const c = await confirmUnlock(db, user, ws, people(["p1", "p2", "p3"], ["email", "phone"]), q.quote.token, key(), none);
    expect(c).toMatchObject({ ok: true, charged: 12, unlocked: 6 });
    const q2 = (await quoteUnlock(db, ws, people(["p1", "p2", "p4"], ["email"]), none)) as { quote: object };
    expect(q2.quote).toMatchObject({ records: 3, recordsAlreadyUnlocked: 2, fieldsAlreadyUnlocked: 2, newFields: 1, total: 1 });
    const ent = await entitledFields(db, ws, [{ product: "b2b", recordType: "person", recordId: "p1" }], none);
    expect([...ent].sort()).toEqual(["b2b|person|p1|email", "b2b|person|p1|phone"]);
    await balanced(ws);
  });

  it("a price change between preview and confirmation requires a new review", async () => {
    const { ws, user } = await workspace();
    await give(ws, 20);
    const q = (await quoteUnlock(db, ws, people(["p1"]), none)) as { quote: { token: string } };
    await changePrice(db, ADMIN, "b2b.email_reveal", { credits: 4, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Change" });
    const c = await confirmUnlock(db, user, ws, people(["p1"]), q.quote.token, key(), none);
    expect(c).toMatchObject({ ok: false, code: "quote_changed", quote: { total: 4 } });
    expect((await creditSummary(db, ws)).available).toBe(20);
  });

  it("simultaneous unlocks of the same fields charge once", async () => {
    const { ws, user, actor } = await workspace();
    await give(ws, 20);
    const items = people(["p1", "p2"]);
    const { quote } = (await quoteUnlock(db, ws, items, none)) as { quote: { token: string } };
    const rs = await Promise.all([confirmUnlock(db, user, ws, items, quote.token, key(), none), confirmUnlock(db, user, ws, items, quote.token, key(), none), confirmUnlock(db, user, ws, items, quote.token, key(), none)]);
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(rs.reduce((n, r) => n + (r.ok ? r.charged : 0), 0)).toBe(2);
    expect((await creditSummary(db, ws)).available).toBe(18);
    expect(db.raw.prepare("SELECT COUNT(*) n FROM unlocks WHERE workspace_id = ?").get(ws)).toEqual({ n: 2 });
    expect((await usageByMember(db, ws))[0]).toMatchObject({ user_id: actor.userId, credits: 2 });
    await balanced(ws);
  });

  it("unlock histories are per workspace", async () => {
    const a = await workspace();
    const b = await workspace();
    await give(a.ws, 5);
    await give(b.ws, 5);
    const qa = (await quoteUnlock(db, a.ws, people(["p1"]), none)) as { quote: { token: string } };
    await confirmUnlock(db, a.user, a.ws, people(["p1"]), qa.quote.token, key(), none);
    const qb = (await quoteUnlock(db, b.ws, people(["p1"]), none)) as { quote: { total: number } };
    expect(qb.quote.total).toBe(1);
    expect(await entitledFields(db, b.ws, [{ product: "b2b", recordType: "person", recordId: "p1" }], none)).toEqual(new Set());
  });

  it("suppressed, deleted or restricted records are never shown or charged, even if unlocked before", async () => {
    const { ws, user } = await workspace();
    await give(ws, 5);
    const q = (await quoteUnlock(db, ws, people(["p1", "p2"]), none)) as { quote: { token: string } };
    await confirmUnlock(db, user, ws, people(["p1", "p2"]), q.quote.token, key(), none);
    const p1Suppressed: PrivacyPort = { check: async (refs) => new Map(refs.filter((r: RecordRef) => r.recordId === "p1").map((r) => [refKey(r), "all" as const])) };
    expect([...(await entitledFields(db, ws, [{ product: "b2b", recordType: "person", recordId: "p1" }, { product: "b2b", recordType: "person", recordId: "p2" }], p1Suppressed))]).toEqual(["b2b|person|p2|email"]);
    const q2 = (await quoteUnlock(db, ws, people(["p1", "p3"]), p1Suppressed)) as { quote: object };
    expect(q2.quote).toMatchObject({ records: 2, unavailable: 1, newFields: 1 });
  });

  it("a field-level restriction hides only that field, even if unlocked before, and is never charged", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const q = (await quoteUnlock(db, ws, people(["p1"], ["email", "phone"]), none)) as { quote: { token: string } };
    await confirmUnlock(db, user, ws, people(["p1"], ["email", "phone"]), q.quote.token, key(), none);
    const phoneOff: PrivacyPort = { check: async (refs) => new Map(refs.map((r) => [refKey(r), new Set(["phone"])])) };
    expect([...(await entitledFields(db, ws, [{ product: "b2b", recordType: "person", recordId: "p1" }], phoneOff))]).toEqual(["b2b|person|p1|email"]);
    const q2 = (await quoteUnlock(db, ws, people(["p2"], ["email", "phone"]), phoneOff)) as { quote: object };
    expect(q2.quote).toMatchObject({ newFields: 1, restrictedFields: 1, unavailable: 0 });
  });

  it("a reveal refused by the privacy guard charges nothing and unlocks nothing", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    // The quote saw the record as available; a removal lands before commit, so the guard aborts every attempt.
    const blockedAtCommit: PrivacyPort = { check: async () => new Map(), guard: async () => db.prepare("INSERT INTO privacy_guard (blocked) VALUES (1)") };
    const q = (await quoteUnlock(db, ws, people(["p9"]), none)) as { quote: { token: string } };
    const r = await confirmUnlock(db, user, ws, people(["p9"]), q.quote.token, key(), blockedAtCommit);
    expect(r.ok).toBe(false);
    expect((await creditSummary(db, ws)).available).toBe(10);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM unlocks WHERE workspace_id = ?").bind(ws).first()).toEqual({ n: 0 });
    await balanced(ws);
  });

  it("insufficient credits are reported before anything is charged", async () => {
    const { ws, user } = await workspace();
    await give(ws, 1);
    const q = (await quoteUnlock(db, ws, people(["p1", "p2"]), none)) as { quote: { enough: boolean; token: string } };
    expect(q.quote.enough).toBe(false);
    expect(await confirmUnlock(db, user, ws, people(["p1", "p2"]), q.quote.token, key(), none)).toMatchObject({ ok: false, code: "insufficient_credits" });
    expect(db.raw.prepare("SELECT COUNT(*) n FROM unlocks").get()).toEqual({ n: 0 });
  });
});

describe("trials", () => {
  it("off by default; when on: one per person and per domain, exempt domains, overrides, suspicious activity", async () => {
    const a = await workspace("ali@agency.example", "Agency One");
    expect(await maybeGrantTrial(db, a.ws, { id: a.user.id!, email: "ali@agency.example" })).toEqual({ outcome: "disabled" });
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true, credits: 7 }, ADMIN, "Enable in test");
    expect((await maybeGrantTrial(db, a.ws, { id: a.user.id!, email: "ali@agency.example" })).outcome).toBe("granted");
    expect((await creditSummary(db, a.ws)).available).toBe(7);
    expect((await maybeGrantTrial(db, a.ws, { id: a.user.id!, email: "ali@agency.example" })).outcome).toBe("denied_person");
    const b = await workspace("bea@agency.example", "Agency Two");
    expect((await maybeGrantTrial(db, b.ws, { id: b.user.id!, email: "bea@agency.example" })).outcome).toBe("denied_domain");
    const c = await workspace("cat@agency.example", "Agency Three");
    expect((await maybeGrantTrial(db, c.ws, { id: c.user.id!, email: "cat@agency.example" })).outcome).toBe("denied_domain");
    const g1 = await workspace("one@gmail.com", "Personal 1");
    const g2 = await workspace("two@gmail.com", "Personal 2");
    expect((await maybeGrantTrial(db, g1.ws, { id: g1.user.id!, email: "one@gmail.com" })).outcome).toBe("granted");
    expect((await maybeGrantTrial(db, g2.ws, { id: g2.user.id!, email: "two@gmail.com" })).outcome).toBe("granted"); // exempt domain
    expect(await suspiciousTrialActivity(db)).toEqual([expect.objectContaining({ email_domain: "agency.example", denied: 3 })]);
    expect((await overrideTrial(db, ADMIN, b.ws, b.user.id!, 10, 30, "Separate client of the agency")).ok).toBe(true);
    expect((await creditSummary(db, b.ws)).available).toBe(10);
  });
});

describe("reconciliation", () => {
  it("reports a mismatch if the cached balance ever drifts from the history", async () => {
    const { ws } = await workspace();
    await give(ws, 5);
    await balanced(ws);
    db.raw.prepare("UPDATE credit_accounts SET balance = 6 WHERE workspace_id = ?").run(ws); // simulated bug
    const [r] = await reconcile(db, ws);
    expect(r).toMatchObject({ ok: false, balance: 6, ledger_balance: 5, lots_remaining: 5 });
  });
});

// Calendar-month expiry (C-127).
describe("addMonths and the months expiry rule", async () => {
  const { addMonths, expiryFor, expiryWords, validatePolicies, DEFAULT_POLICIES } = await import("./settings");
  it("keeps the day of the month, or moves to the month's last day", () => {
    expect(addMonths(new Date("2027-03-15T10:00:00Z"), 12).toISOString()).toBe("2028-03-15T10:00:00.000Z");
    expect(addMonths(new Date("2027-01-31T00:00:00Z"), 1).toISOString()).toBe("2027-02-28T00:00:00.000Z");
    expect(addMonths(new Date("2028-01-31T00:00:00Z"), 1).toISOString()).toBe("2028-02-29T00:00:00.000Z");
    expect(addMonths(new Date("2028-02-29T12:00:00Z"), 12).toISOString()).toBe("2029-02-28T12:00:00.000Z");
    expect(addMonths(new Date("2027-11-30T00:00:00Z"), 3).toISOString()).toBe("2028-02-29T00:00:00.000Z");
  });
  it("is a valid, saved rule with plain words", () => {
    expect(expiryFor({ mode: "months", months: 12 }, new Date("2027-03-15T10:00:00Z"))).toBe("2028-03-15T10:00:00.000Z");
    expect(expiryWords({ mode: "months", months: 12 })).toBe("12 months after purchase");
    const ok = validatePolicies({ ...DEFAULT_POLICIES, sources: { ...DEFAULT_POLICIES.sources, purchase: { expiry: { mode: "months", months: 12 }, note: "" } } });
    expect(typeof ok).not.toBe("string");
    for (const months of [0, 121, 1.5, "12"]) expect(typeof validatePolicies({ ...DEFAULT_POLICIES, sources: { ...DEFAULT_POLICIES.sources, purchase: { expiry: { mode: "months", months }, note: "" } } })).toBe("string");
  });
});

describe("credit composition across workspaces (admin overview)", () => {
  it("splits spendable credits by origin and counts reserved and used from the ledger", async () => {
    const a = await workspace();
    const b = await workspace();
    await give(a.ws, 10, null, "purchase");
    await give(b.ws, 5);
    await give(b.ws, 2, null, "promotional");
    expect((await one(a.ws, a.user)).ok).toBe(true);
    const c = await creditComposition(db);
    expect(c).toMatchObject({ trial: 0, granted: 5, other: 2, reserved: 0, expired: 0 });
    expect(c.purchased + c.granted + c.other).toBe((await creditSummary(db, a.ws)).available + (await creditSummary(db, b.ws)).available);
    expect(c.used).toBe(1);
  });
});
