// W3.2: admin action that sets a member's spending switch and monthly limit (C-67 decision 2).
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { createWorkspace } from "@/lib/workspaces/service";
import { runAdminCreditAction } from "./admin-actions";
import { grant, spend } from "./ledger";
import { changePrice, listPricedActions } from "./prices";

let db: ReturnType<typeof createTestDb>;
const ADMIN = { email: "admin@example.com", ip: "203.0.113.9" };
let n = 0;

async function workspace() {
  const id = `u${++n}`;
  const email = `${id}@example.com`;
  const at = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Owner', ?, 1, ?, ?)`).run(id, email, at, at);
  const w = await createWorkspace(db, { userId: id, email, emailVerified: true }, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error(w.error);
  return { ws: w.workspace.id, userId: id };
}
const audits = () => db.raw.prepare("SELECT action, target_id, detail FROM admin_audit_log WHERE action = 'credits.member_limit_changed' ORDER BY id").all() as { action: string; target_id: string; detail: string }[];
const limitRow = (ws: string, user: string) => db.raw.prepare("SELECT spending_enabled, monthly_limit, updated_by FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?").get(ws, user);
const act = (body: Record<string, unknown>) => runAdminCreditAction(db, ADMIN, { action: "set_member_limit", ...body });

beforeEach(() => {
  db = createTestDb();
});

describe("set_member_limit (admin)", () => {
  it("refuses a missing or too-short reason and writes nothing", async () => {
    const { ws, userId } = await workspace();
    for (const reason of [undefined, "", "too short"]) {
      const r = await act({ workspaceId: ws, userId, spendingEnabled: true, monthlyLimit: 50, reason });
      expect(r).toMatchObject({ ok: false, code: "invalid" });
    }
    expect(limitRow(ws, userId)).toBeUndefined();
    expect(audits()).toEqual([]);
  });

  it("refuses invalid limits and people outside the workspace", async () => {
    const a = await workspace();
    const b = await workspace();
    const reason = "Customer asked to cap this seat";
    for (const monthlyLimit of [-1, 1.5, "10", 10_000_001]) {
      expect(await act({ workspaceId: a.ws, userId: a.userId, spendingEnabled: true, monthlyLimit, reason })).toMatchObject({ ok: false, code: "invalid" });
    }
    expect(await act({ workspaceId: a.ws, userId: a.userId, spendingEnabled: "yes", monthlyLimit: null, reason })).toMatchObject({ ok: false, code: "invalid" });
    expect(await act({ workspaceId: a.ws, userId: b.userId, spendingEnabled: true, monthlyLimit: 5, reason })).toMatchObject({ ok: false, code: "not_found" });
    expect(await act({ workspaceId: "missing", userId: a.userId, spendingEnabled: true, monthlyLimit: 5, reason })).toMatchObject({ ok: false, code: "not_found" });
    expect(audits()).toEqual([]);
  });

  it("writes the limit and its audit entry together, with before and after", async () => {
    const { ws, userId } = await workspace();
    expect(await act({ workspaceId: ws, userId, spendingEnabled: true, monthlyLimit: 2, reason: "Customer asked to cap this seat" })).toEqual({ ok: true });
    expect(limitRow(ws, userId)).toEqual({ spending_enabled: 1, monthly_limit: 2, updated_by: ADMIN.email });
    expect(await act({ workspaceId: ws, userId, spendingEnabled: false, monthlyLimit: null, reason: "Paused while the owner reviews usage" })).toEqual({ ok: true });
    const rows = audits();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.target_id === ws)).toBe(true);
    expect(JSON.parse(rows[0].detail)).toEqual({ userId, before: null, after: { spendingEnabled: true, monthlyLimit: 2 }, reason: "Customer asked to cap this seat" });
    expect(JSON.parse(rows[1].detail)).toEqual({ userId, before: { spendingEnabled: true, monthlyLimit: 2 }, after: { spendingEnabled: false, monthlyLimit: null }, reason: "Paused while the owner reviews usage" });
  });

  it("is enforced by the existing credit service", async () => {
    const { ws, userId } = await workspace();
    for (const a of await listPricedActions(db)) {
      const r = await changePrice(db, ADMIN, a.key, { credits: 1, description: "Test value for tests", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
      if (!r.ok) throw new Error(r.message);
    }
    await grant(db, { workspaceId: ws, source: "admin_grant", credits: 10, expiresAt: null, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: "g1", audit: ADMIN });
    await act({ workspaceId: ws, userId, spendingEnabled: true, monthlyLimit: 1, reason: "Customer asked to cap this seat" });
    const charge = (k: string) => spend(db, { workspaceId: ws, actor: { type: "customer", id: userId }, lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }], idempotencyKey: k });
    expect(await charge("s1")).toMatchObject({ ok: true });
    expect(await charge("s2")).toMatchObject({ ok: false });
    await act({ workspaceId: ws, userId, spendingEnabled: false, monthlyLimit: null, reason: "Paused while the owner reviews usage" });
    expect(await charge("s3")).toMatchObject({ ok: false });
  });
});
