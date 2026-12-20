// Workspace management (core/0032): restriction, member and ownership actions, the workspace-wide
// monthly cap (with member limits, holds, refunds and concurrency), directory filters and the timeline.
import { beforeEach, describe, expect, it } from "vitest";
import { startCheckout } from "@/lib/billing/orders";
import { grant, hold, refund, releaseHold, setMemberLimit, settleHold, spend } from "@/lib/credits/ledger";
import { changePrice, listPricedActions } from "@/lib/credits/prices";
import { creditSummary, reconcile } from "@/lib/credits/reports";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { adminChangeRole, adminRemoveMember, adminRevokeInvitation, adminTransferOwnership, cleanDirectoryFilter, getWorkspaceCap, setRestriction, setWorkspaceCap, workspaceDirectory, workspaceTimeline } from "./admin-manage";
import { setWorkspaceStatus } from "./admin";
import { acceptInvitation, inviteToWorkspace, resendWorkspaceInvitation } from "./invitations";
import { createWorkspace, getMembership } from "./service";

let db: ReturnType<typeof createTestDb>;
let n = 0;
const ADMIN = { email: "ops@uaegtm.example", ip: "203.0.113.5" };
const WHY = "Customer request, ticket 4411";
const key = () => `k-${++n}`;

function person(domain = "acme.example") {
  const id = `u${++n}`;
  const email = `${id}@${domain}`;
  const at = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Person', ?, 1, ?, ?)`).run(id, email, at, at);
  return { userId: id, email, emailVerified: true };
}
async function team() {
  const owner = person();
  const w = await createWorkspace(db, owner, { name: `Team ${++n}`, website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error(w.error);
  const ws = w.workspace.id;
  const join = (role: "admin" | "member") => {
    const p = person();
    db.raw.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)").run(ws, p.userId, role, new Date().toISOString());
    return p;
  };
  return { ws, owner, admin: join("admin"), member: join("member") };
}
async function enableAll(core: Db) {
  for (const a of await listPricedActions(core)) {
    const r = await changePrice(core, ADMIN, a.key, { credits: 1, description: "Test value for tests", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
    if (!r.ok) throw new Error(r.message);
  }
}
const give = (ws: string, credits: number, source: "admin_grant" | "purchase" | "trial" = "admin_grant", expiresAt: string | null = null) =>
  grant(db, { workspaceId: ws, source, credits, expiresAt, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: key(), audit: ADMIN });
const one = (ws: string, userId: string, qty = 1) => spend(db, { workspaceId: ws, actor: { type: "customer", id: userId }, lines: [{ actionKey: "b2b.email_reveal", quantity: qty }], idempotencyKey: key() });
const audits = (ws: string) => (db.raw.prepare("SELECT action FROM admin_audit_log WHERE target_id = ? ORDER BY id").all(ws) as { action: string }[]).map((r) => r.action);
const events = (ws: string) => (db.raw.prepare("SELECT action FROM workspace_events WHERE workspace_id = ? ORDER BY created_at").all(ws) as { action: string }[]).map((r) => r.action);
const role = async (ws: string, userId: string) => (await getMembership(db, userId, ws))?.role ?? null;

beforeEach(async () => {
  db = createTestDb("core");
  await enableAll(db);
});

describe("member and ownership actions", () => {
  it("change role, remove, revoke, transfer: reasons required, audited, last owner protected, no cross-workspace effect", async () => {
    const t = await team();
    const other = await team();
    expect(await adminChangeRole(db, ADMIN, t.ws, t.member.userId, "admin", "short")).toMatchObject({ ok: false, status: 400 });
    expect(await adminChangeRole(db, ADMIN, t.ws, t.member.userId, "owner", WHY)).toMatchObject({ ok: false, status: 400 });
    expect(await adminChangeRole(db, ADMIN, t.ws, t.owner.userId, "member", WHY)).toMatchObject({ ok: false, status: 409 });
    // A member of another workspace can't be touched through this one.
    expect(await adminChangeRole(db, ADMIN, t.ws, other.member.userId, "admin", WHY)).toMatchObject({ ok: false, status: 404 });
    expect(await adminChangeRole(db, ADMIN, t.ws, t.member.userId, "admin", WHY)).toEqual({ ok: true });
    expect(await role(t.ws, t.member.userId)).toBe("admin");
    expect(await role(other.ws, other.member.userId)).toBe("member");

    // The only owner can't be removed.
    expect(await adminRemoveMember(db, ADMIN, t.ws, t.owner.userId, WHY)).toMatchObject({ ok: false, status: 409 });
    expect(await adminRemoveMember(db, ADMIN, t.ws, t.admin.userId, WHY)).toEqual({ ok: true });
    expect(await role(t.ws, t.admin.userId)).toBeNull();

    const inv = await inviteToWorkspace(db, t.owner, t.ws, "new.person@acme.example", "member");
    if (!inv.ok) throw new Error(inv.error);
    expect(await adminRevokeInvitation(db, ADMIN, other.ws, inv.invitation.id, WHY)).toMatchObject({ ok: false, status: 404 });
    expect(await adminRevokeInvitation(db, ADMIN, t.ws, inv.invitation.id, WHY)).toEqual({ ok: true });
    expect(await adminRevokeInvitation(db, ADMIN, t.ws, inv.invitation.id, WHY)).toMatchObject({ ok: false, status: 404 });

    // Transfer only to an existing member; the previous owner becomes an admin.
    expect(await adminTransferOwnership(db, ADMIN, t.ws, t.owner.userId, other.member.userId, WHY)).toMatchObject({ ok: false, status: 404 });
    expect(await adminTransferOwnership(db, ADMIN, t.ws, t.member.userId, t.owner.userId, WHY)).toMatchObject({ ok: false, status: 409 });
    expect(await adminTransferOwnership(db, ADMIN, t.ws, t.owner.userId, t.member.userId, WHY)).toEqual({ ok: true });
    expect([await role(t.ws, t.member.userId), await role(t.ws, t.owner.userId)]).toEqual(["owner", "admin"]);

    expect(audits(t.ws)).toEqual(["workspace.member_role_changed", "workspace.member_removed", "workspace.invitation_revoked", "workspace.ownership_transferred"]);
    expect(events(t.ws)).toEqual(expect.arrayContaining(["member.role_changed", "member.removed", "invitation.revoked", "ownership.transferred"]));
    expect(audits(other.ws)).toEqual([]);
    const reasons = db.raw.prepare("SELECT json_extract(detail, '$.reason') AS r FROM admin_audit_log WHERE target_id = ?").all(t.ws) as { r: string }[];
    expect(reasons.every((x) => x.r === WHY)).toBe(true);
  });

  it("concurrent changes: one transfer wins, the workspace keeps exactly one owner, a stale change fails whole", async () => {
    const t = await team();
    const rs = await Promise.all([
      adminTransferOwnership(db, ADMIN, t.ws, t.owner.userId, t.member.userId, WHY),
      adminTransferOwnership(db, ADMIN, t.ws, t.owner.userId, t.admin.userId, WHY),
      adminRemoveMember(db, ADMIN, t.ws, t.member.userId, WHY),
    ]);
    expect(rs.filter((r) => r.ok).length).toBeGreaterThanOrEqual(1);
    const owners = db.raw.prepare("SELECT COUNT(*) AS c FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").get(t.ws) as { c: number };
    expect(owners.c).toBe(1);
    // Every audit entry matches a change that happened (failed batches leave nothing behind).
    expect(audits(t.ws).length).toBe(rs.filter((r) => r.ok).length);
    // Direct database attempt to drop the last owner is refused.
    const owner = (db.raw.prepare("SELECT user_id FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").get(t.ws) as { user_id: string }).user_id;
    expect(() => db.raw.prepare("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?").run(t.ws, owner)).toThrow(/last_owner/);
  });
});

describe("restricted vs suspended", () => {
  it("restricted blocks reveals' credit use, purchases and invitations on the server; data and credits stay; lifting needs a reason", async () => {
    const t = await team();
    await give(t.ws, 50, "purchase");
    await give(t.ws, 5, "trial", new Date(Date.now() + 7 * 86_400_000).toISOString());
    const before = await creditSummary(db, t.ws);
    expect(await setRestriction(db, ADMIN, t.ws, true, "tiny")).toMatchObject({ ok: false, status: 400 });
    expect(await setRestriction(db, ADMIN, t.ws, true, WHY)).toEqual({ ok: true });
    expect(await setRestriction(db, ADMIN, t.ws, true, WHY)).toMatchObject({ ok: false, status: 409 });

    // Credits can't be consumed: the ledger refuses, and so does the database trigger underneath it.
    expect(await one(t.ws, t.member.userId)).toMatchObject({ ok: false, code: "workspace_restricted" });
    expect(await hold(db, { workspaceId: t.ws, actor: { type: "customer", id: t.member.userId }, line: { actionKey: "b2b.email_reveal", quantity: 1 }, idempotencyKey: key(), minutes: 15 })).toMatchObject({ ok: false, code: "workspace_restricted" });
    expect(() =>
      db.raw
        .prepare("INSERT INTO credit_ledger (id, workspace_id, type, amount, charged, balance_after, held_after, actor_type, actor_id, created_at, request_hash, idempotency_key) VALUES ('x1', ?, 'spend', -1, 1, 0, 0, 'customer', ?, ?, 'h', 'direct-1')")
        .run(t.ws, t.member.userId, new Date().toISOString()),
    ).toThrow(/workspace_restricted/);
    // Invitations and resends refused; purchases refused before any order exists.
    expect(await inviteToWorkspace(db, t.owner, t.ws, "late@acme.example", "member")).toMatchObject({ ok: false, status: 403 });
    const deps = { core: db, appEnv: "staging", providers: {} } as unknown as Parameters<typeof startCheckout>[0];
    expect(await startCheckout(deps, { actor: t.owner }, t.ws, { packId: "pack_starter", idempotencyKey: crypto.randomUUID() }, "https://x")).toMatchObject({ ok: false, code: "workspace_restricted" });
    expect((db.raw.prepare("SELECT COUNT(*) AS c FROM billing_orders WHERE workspace_id = ?").get(t.ws) as { c: number }).c).toBe(0);

    // Nothing was taken away; members can still use the workspace (status stays active).
    expect(await creditSummary(db, t.ws)).toMatchObject({ available: before.available, reserved: 0 });
    expect((await getMembership(db, t.member.userId, t.ws))?.workspace).toMatchObject({ status: "active", restricted_at: expect.any(String) });

    // Suspension is stronger and independent; reactivating doesn't lift the restriction.
    expect(await setWorkspaceStatus(db, ADMIN, t.ws, "suspended", WHY)).toEqual({ ok: true });
    expect(await setWorkspaceStatus(db, ADMIN, t.ws, "active", WHY)).toEqual({ ok: true });
    expect(await one(t.ws, t.member.userId)).toMatchObject({ ok: false, code: "workspace_restricted" });

    expect(await setRestriction(db, ADMIN, t.ws, false, "")).toMatchObject({ ok: false, status: 400 });
    expect(await setRestriction(db, ADMIN, t.ws, false, WHY)).toEqual({ ok: true });
    expect((await one(t.ws, t.member.userId)).ok).toBe(true);
    expect((await inviteToWorkspace(db, t.owner, t.ws, "late@acme.example", "member")).ok).toBe(true);
    expect(audits(t.ws)).toEqual(expect.arrayContaining(["workspace.restricted", "workspace.suspended", "workspace.reactivated", "workspace.restriction_lifted"]));
    expect(events(t.ws)).toEqual(expect.arrayContaining(["workspace.restricted", "workspace.restriction_lifted"]));
    const [r] = await reconcile(db, t.ws);
    expect(r).toMatchObject({ ok: true });
  });

  it("suspended: no credit use (also at the database), no invitations; restored on reactivation", async () => {
    const t = await team();
    await give(t.ws, 10);
    await setWorkspaceStatus(db, ADMIN, t.ws, "suspended", WHY);
    expect(await one(t.ws, t.member.userId)).toMatchObject({ ok: false });
    expect(await inviteToWorkspace(db, t.owner, t.ws, "s@acme.example", "member")).toMatchObject({ ok: false, status: 403 });
    expect(() =>
      db.raw
        .prepare("INSERT INTO credit_ledger (id, workspace_id, type, amount, charged, balance_after, held_after, actor_type, actor_id, created_at, request_hash, idempotency_key) VALUES ('x2', ?, 'hold', -1, 0, 0, 1, 'customer', ?, ?, 'h', 'direct-2')")
        .run(t.ws, t.member.userId, new Date().toISOString()),
    ).toThrow(/workspace_restricted/);
    await setWorkspaceStatus(db, ADMIN, t.ws, "active", WHY);
    expect((await one(t.ws, t.member.userId)).ok).toBe(true);
    expect((await creditSummary(db, t.ws)).available).toBe(9);
  });

  it("resending an invitation is refused while restricted", async () => {
    const t = await team();
    const inv = await inviteToWorkspace(db, t.owner, t.ws, "pending@acme.example", "member");
    if (!inv.ok) throw new Error(inv.error);
    await setRestriction(db, ADMIN, t.ws, true, WHY);
    expect(await resendWorkspaceInvitation(db, t.owner, t.ws, inv.invitation.id)).toMatchObject({ ok: false, status: 403 });
    // Accepting an invitation sent before the restriction still works (joining isn't a blocked action).
    const p = { userId: "", email: "pending@acme.example", emailVerified: true };
    const at = new Date().toISOString();
    db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('pend', 'Pen', ?, 1, ?, ?)`).run(p.email, at, at);
    expect((await acceptInvitation(db, { ...p, userId: "pend" }, { id: inv.invitation.id })).ok).toBe(true);
  });
});

describe("workspace monthly spending cap", () => {
  it("caps the whole workspace, together with member limits; holds count, releases/settles/refunds give back", async () => {
    const t = await team();
    await give(t.ws, 100);
    expect(await setWorkspaceCap(db, ADMIN, t.ws, -1, WHY)).toMatchObject({ ok: false, status: 400 });
    expect(await setWorkspaceCap(db, ADMIN, t.ws, 6, "")).toMatchObject({ ok: false, status: 400 });
    expect(await setWorkspaceCap(db, ADMIN, t.ws, 6, WHY)).toEqual({ ok: true });
    await setMemberLimit(db, t.ws, t.member.userId, "owner", { spendingEnabled: true, monthlyLimit: 3 });

    expect((await one(t.ws, t.member.userId, 3)).ok).toBe(true); // member 3/3, workspace 3/6
    expect(await one(t.ws, t.member.userId)).toMatchObject({ ok: false, code: "member_limit_reached" });
    expect((await one(t.ws, t.admin.userId, 2)).ok).toBe(true); // workspace 5/6
    expect(await one(t.ws, t.owner.userId, 2)).toMatchObject({ ok: false, code: "workspace_limit_reached" });
    // A reservation counts toward the cap while it's held.
    const h = (await hold(db, { workspaceId: t.ws, actor: { type: "customer", id: t.owner.userId }, line: { actionKey: "b2b.email_reveal", quantity: 1 }, idempotencyKey: key(), minutes: 15 })) as { ok: boolean; holdId: string };
    expect(h.ok).toBe(true);
    expect((await getWorkspaceCap(db, t.ws)).used).toBe(6);
    expect(await one(t.ws, t.admin.userId)).toMatchObject({ ok: false, code: "workspace_limit_reached" });
    await releaseHold(db, h.holdId, "Job failed");
    expect((await getWorkspaceCap(db, t.ws)).used).toBe(5);
    const h2 = (await hold(db, { workspaceId: t.ws, actor: { type: "customer", id: t.owner.userId }, line: { actionKey: "b2b.email_reveal", quantity: 1 }, idempotencyKey: key(), minutes: 15 })) as { holdId: string };
    await settleHold(db, h2.holdId, 0); // nothing charged: usage given back
    expect((await getWorkspaceCap(db, t.ws)).used).toBe(5);
    // A refund gives usage back in the month it was counted.
    const s = (await one(t.ws, t.owner.userId)) as { ok: boolean; entryIds: string[] };
    expect(s.ok).toBe(true);
    expect((await getWorkspaceCap(db, t.ws)).remaining).toBe(0);
    expect((await refund(db, ADMIN, t.ws, s.entryIds[0], "Bounced email", key())).ok).toBe(true);
    expect(await getWorkspaceCap(db, t.ws)).toMatchObject({ limit: 6, used: 5, remaining: 1 });
    // Admin grants and deductions never count; removing the cap lifts it at once.
    expect(await setWorkspaceCap(db, ADMIN, t.ws, null, WHY)).toEqual({ ok: true });
    expect((await one(t.ws, t.owner.userId, 10)).ok).toBe(true);
    expect(audits(t.ws).filter((a) => a === "credits.workspace_limit_changed")).toHaveLength(2);
    const [r] = await reconcile(db, t.ws);
    expect(r).toMatchObject({ ok: true });
  });

  it("simultaneous charges from different members can't pass the workspace cap", async () => {
    const t = await team();
    await give(t.ws, 100);
    await setWorkspaceCap(db, ADMIN, t.ws, 5, WHY);
    const users = [t.owner.userId, t.admin.userId, t.member.userId];
    const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => one(t.ws, users[i % 3])));
    expect(rs.filter((r) => r.ok)).toHaveLength(5);
    expect(rs.filter((r) => !r.ok).every((r) => !r.ok && r.code === "workspace_limit_reached")).toBe(true);
    expect((await creditSummary(db, t.ws)).available).toBe(95);
    expect(() => db.raw.prepare("UPDATE credit_workspace_usage SET used = used + 1 WHERE workspace_id = ?").run(t.ws)).toThrow(/workspace_limit/);
  });
});

describe("directory and timeline", () => {
  it("filters by status, restriction, trial, paid, balance and created date from real records", async () => {
    const a = await team();
    const b = await team();
    const c = await team();
    await give(a.ws, 40, "trial", new Date(Date.now() + 7 * 86_400_000).toISOString());
    const g = await give(b.ws, 200, "purchase");
    if (!g.ok) throw new Error("grant");
    const at = new Date().toISOString();
    db.raw
      .prepare("INSERT INTO billing_payments (id, workspace_id, provider, provider_payment_id, amount_minor, currency, credits_granted, credit_lot_id, ledger_entry_id, created_at, updated_at) VALUES ('pay_1', ?, 'stripe', 'pi_1', 9900, 'AED', 200, ?, ?, ?, ?)")
      .run(b.ws, g.lotId, g.entryId, at, at);
    await setRestriction(db, ADMIN, c.ws, true, WHY);
    await setWorkspaceCap(db, ADMIN, b.ws, 500, WHY);
    const f = (sp: Record<string, string>) => workspaceDirectory(db, cleanDirectoryFilter(sp)).then((rows) => rows.map((r) => r.id).sort());
    expect(await f({ trial: "yes" })).toEqual([a.ws]);
    expect(await f({ paid: "yes" })).toEqual([b.ws]);
    expect(await f({ status: "restricted" })).toEqual([c.ws]);
    expect((await f({ status: "active" })).includes(c.ws)).toBe(false);
    expect(await f({ min: "100" })).toEqual([b.ws]);
    expect(await f({ max: "50", min: "1" })).toEqual([a.ws]);
    const today = new Date(Date.now() + 4 * 3_600_000).toISOString().slice(0, 10);
    expect((await f({ from: today, to: today })).length).toBe(3);
    expect(await f({ to: "2020-01-01" })).toEqual([]);
    expect(await f({ q: "nobody-matches-this" })).toEqual([]);
    const rows = await workspaceDirectory(db, cleanDirectoryFilter({}));
    expect(rows.find((r) => r.id === b.ws)).toMatchObject({ members: 3, available: 200, used: 0, monthly_limit: 500, has_paid: 1, on_trial: 0 });
    expect(rows.find((r) => r.id === c.ws)?.restricted_at).not.toBeNull();
    // Ignored or malformed filter values never reach the query.
    expect(cleanDirectoryFilter({ status: "pending", min: "-5", from: "yesterday" })).toMatchObject({ status: "", minCredits: null, createdFrom: null });
  });

  it("the timeline joins workspace events and admin audit entries, newest first, with reasons", async () => {
    const t = await team();
    await setRestriction(db, ADMIN, t.ws, true, WHY);
    await setWorkspaceCap(db, ADMIN, t.ws, 50, WHY);
    const tl = await workspaceTimeline(db, t.ws);
    expect(tl[0].at >= tl[tl.length - 1].at).toBe(true);
    expect(tl.filter((i) => i.source === "admin").map((i) => i.action).sort()).toEqual(["credits.workspace_limit_changed", "workspace.restricted"]);
    expect(tl.find((i) => i.action === "workspace.restricted" && i.source === "admin")?.detail).toMatchObject({ reason: WHY });
    expect(tl.some((i) => i.action === "workspace.created" && i.source === "workspace")).toBe(true);
    expect(await workspaceTimeline(db, "missing")).toEqual([]);
  });
});
