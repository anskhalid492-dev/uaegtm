import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { PRESETS, type LaunchControls } from "@/lib/launch/controls";
import { canCreateWorkspace, hasAnyAccess, hasPlatformAccess } from "./access";
import { can, canChangeRole, canRemove, invitableRoles, isFreshSession, PERMISSIONS } from "./authz";
import { acceptInvitation, findByToken, invitePlatform, inviteToWorkspace, listWorkspaceInvitations, pendingForEmail, resendWorkspaceInvitation, revokeWorkspaceInvitation } from "./invitations";
import { saveLimits, DEFAULT_LIMITS } from "./limits";
import type { Actor, Role } from "./model";
import {
  authorize,
  changeRole,
  createWorkspace,
  deleteWorkspace,
  getMembership,
  leaveWorkspace,
  listMembers,
  removeMember,
  resolveContext,
  switchWorkspace,
  transferOwnership,
  updateWorkspace,
  validateWorkspaceInput,
  type WorkspaceInput,
} from "./service";

let db: ReturnType<typeof createTestDb>;
const fresh = () => new Date().toISOString();
const stale = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();
const input = (name = "Acme Trading"): WorkspaceInput => ({ name, website: null, industry: null, companySize: null, primaryUse: "sales" });

function user(email: string, verified = true): Actor {
  const id = `u-${email}`;
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, '', ?, ?, ?, ?)`).run(id, email, verified ? 1 : 0, now, now);
  return { userId: id, email, emailVerified: verified };
}
async function workspaceWith(owner: Actor, ...members: [Actor, Role][]) {
  const r = await createWorkspace(db, owner, input());
  if (!r.ok) throw new Error(r.error);
  for (const [m, role] of members) db.raw.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)").run(r.workspace.id, m.userId, role, fresh());
  return r.workspace.id;
}

beforeEach(() => {
  db = createTestDb("core");
});

describe("authorization layer", () => {
  it("one permission matrix: owners can do everything, admins manage people, members use the product", () => {
    for (const p of PERMISSIONS) expect(can("owner", p), p).toBe(true);
    expect(can("admin", "members.invite")).toBe(true);
    expect(can("admin", "ownership.transfer")).toBe(false);
    expect(can("admin", "workspace.delete")).toBe(false);
    expect(can("admin", "billing.manage")).toBe(false);
    expect(can("member", "members.invite")).toBe(false);
    expect(can("member", "workspace.view")).toBe(true);
    expect(can(null, "workspace.view")).toBe(false);
  });

  it("nobody grants above their own authority; owners only change by transfer", () => {
    expect(canChangeRole("admin", "member", "admin")).toBe(true);
    expect(canChangeRole("admin", "admin", "member")).toBe(true);
    expect(canChangeRole("admin", "owner", "admin")).toBe(false);
    expect(canChangeRole("admin", "member", "owner")).toBe(false);
    expect(canChangeRole("owner", "member", "owner")).toBe(false);
    expect(canChangeRole("member", "member", "admin")).toBe(false);
    expect(canRemove("admin", "owner")).toBe(false);
    expect(canRemove("admin", "member")).toBe(true);
    expect(canRemove("member", "member")).toBe(false);
    expect(invitableRoles("admin")).toEqual(["admin", "member"]);
    expect(invitableRoles("member")).toEqual([]);
    expect(isFreshSession(fresh())).toBe(true);
    expect(isFreshSession(stale())).toBe(false);
  });
});

describe("workspaces", () => {
  it("validates input: name required, website normalised, unknown options refused, primary use required at onboarding", () => {
    expect(validateWorkspaceInput({ name: "A" }, { requirePrimaryUse: false })).toMatchObject({ ok: false });
    expect(validateWorkspaceInput({ name: "  Acme   Trading ", website: "acme.ae/", primaryUse: "sales" }, { requirePrimaryUse: true })).toEqual({
      name: "Acme Trading",
      website: "https://acme.ae",
      industry: null,
      companySize: null,
      primaryUse: "sales",
    });
    expect(validateWorkspaceInput({ name: "Acme", website: "not a site" }, { requirePrimaryUse: false })).toMatchObject({ ok: false });
    expect(validateWorkspaceInput({ name: "Acme", industry: "Space mining" }, { requirePrimaryUse: false })).toMatchObject({ ok: false });
    expect(validateWorkspaceInput({ name: "Acme" }, { requirePrimaryUse: true })).toMatchObject({ ok: false, status: 400 });
  });

  it("the creator becomes owner; context resolves to the remembered workspace and is re-checked every time", async () => {
    const a = user("a@x.ae");
    const w1 = (await createWorkspace(db, a, input("First"))) as { workspace: { id: string } };
    const w2 = (await createWorkspace(db, a, input("Second"))) as { workspace: { id: string } };
    let r = await resolveContext(db, a);
    expect(r.kind === "ok" && r.context.workspace.id).toBe(w2.workspace.id); // last created is remembered
    expect(r.kind === "ok" && r.context.role).toBe("owner");
    expect(await switchWorkspace(db, a, w1.workspace.id)).toEqual({ ok: true });
    r = await resolveContext(db, a);
    expect(r.kind === "ok" && r.context.workspace.id).toBe(w1.workspace.id);
    expect(r.kind === "ok" && r.all.length).toBe(2);
  });

  it("cross-workspace isolation: ids from the browser are never trusted", async () => {
    const a = user("a@x.ae");
    const b = user("b@y.ae");
    const wa = await workspaceWith(a);
    const wb = await workspaceWith(b);
    expect(await switchWorkspace(db, a, wb)).toMatchObject({ ok: false, status: 404 });
    expect(await authorize(db, a, wb, "workspace.view")).toMatchObject({ ok: false, status: 404 });
    expect(await listMembers(db, a, wb)).toMatchObject({ ok: false, status: 404 });
    expect(await updateWorkspace(db, a, wb, input("Hijacked"))).toMatchObject({ ok: false });
    expect(await inviteToWorkspace(db, a, wb, "evil@x.ae", "admin")).toMatchObject({ ok: false, status: 404 });
    expect(await removeMember(db, a, wb, b.userId)).toMatchObject({ ok: false });
    expect(await changeRole(db, a, wb, b.userId, "member")).toMatchObject({ ok: false });
    expect(await deleteWorkspace(db, a, wb, "Acme Trading", fresh())).toMatchObject({ ok: false });
    expect(await transferOwnership(db, a, wb, a.userId, true, fresh())).toMatchObject({ ok: false });
    const wbRow = db.raw.prepare("SELECT name, status FROM workspaces WHERE id = ?").get(wb);
    expect(wbRow).toEqual({ name: "Acme Trading", status: "active" });
    expect(await authorize(db, a, wa, "workspace.update")).toMatchObject({ ok: true });
  });

  it("suspended and deleted workspaces are blocked in the backend", async () => {
    const a = user("a@x.ae");
    const w = await workspaceWith(a);
    db.raw.prepare("UPDATE workspaces SET status = 'suspended' WHERE id = ?").run(w);
    expect(await authorize(db, a, w, "workspace.view")).toMatchObject({ ok: false, status: 403 });
    expect((await resolveContext(db, a)).kind).toBe("suspended");
    expect(await switchWorkspace(db, a, w)).toMatchObject({ ok: false, status: 403 });
    db.raw.prepare("UPDATE workspaces SET status = 'active' WHERE id = ?").run(w);
    expect(await deleteWorkspace(db, a, w, "Wrong name", fresh())).toMatchObject({ ok: false, status: 400 });
    expect(await deleteWorkspace(db, a, w, "Acme Trading", stale())).toMatchObject({ ok: false, status: 403 });
    expect(await deleteWorkspace(db, a, w, "Acme Trading", fresh())).toEqual({ ok: true });
    expect((await resolveContext(db, a)).kind).toBe("none");
    expect(await getMembership(db, a.userId, w)).toBeNull();
  });

  it("technical limits stop runaway workspace creation", async () => {
    const a = user("a@x.ae");
    await saveLimits(db, { ...DEFAULT_LIMITS, workspacesCreatedPerDayPerPerson: 2 }, { email: "admin@uaegtm.com" });
    expect((await createWorkspace(db, a, input("One"))).ok).toBe(true);
    expect((await createWorkspace(db, a, input("Two"))).ok).toBe(true);
    expect(await createWorkspace(db, a, input("Three"))).toMatchObject({ ok: false, status: 429 });
  });
});

describe("members, roles and the last-owner rule", () => {
  it("admins manage members but can't touch owners or create owners", async () => {
    const o = user("owner@x.ae");
    const ad = user("admin@x.ae");
    const m = user("member@x.ae");
    const w = await workspaceWith(o, [ad, "admin"], [m, "member"]);
    expect(await changeRole(db, ad, w, m.userId, "admin")).toEqual({ ok: true });
    expect(await changeRole(db, ad, w, m.userId, "owner")).toMatchObject({ ok: false, status: 403 });
    expect(await changeRole(db, ad, w, o.userId, "member")).toMatchObject({ ok: false, status: 403 });
    expect(await removeMember(db, ad, w, o.userId)).toMatchObject({ ok: false, status: 403 });
    expect(await changeRole(db, m, w, ad.userId, "member")).toEqual({ ok: true }); // m is now admin
    expect(await changeRole(db, ad, w, ad.userId, "admin")).toMatchObject({ ok: false }); // not your own role
  });

  it("removed members lose access immediately", async () => {
    const o = user("owner@x.ae");
    const m = user("member@x.ae");
    const w = await workspaceWith(o, [m, "member"]);
    expect((await resolveContext(db, m)).kind).toBe("ok");
    expect(await removeMember(db, o, w, m.userId)).toEqual({ ok: true });
    expect((await resolveContext(db, m)).kind).toBe("none");
    expect(await authorize(db, m, w, "workspace.view")).toMatchObject({ ok: false, status: 404 });
  });

  it("the last owner can't leave or be demoted, enforced by the database even when requests race", async () => {
    const o = user("owner@x.ae");
    const o2 = user("owner2@x.ae");
    const w = await workspaceWith(o);
    expect(await leaveWorkspace(db, o, w)).toMatchObject({ ok: false, status: 409 });
    expect(() => db.raw.prepare("DELETE FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").run(w)).toThrow(/last_owner/);
    expect(() => db.raw.prepare("UPDATE workspace_members SET role = 'member' WHERE workspace_id = ?").run(w)).toThrow(/last_owner/);
    // Two owners both try to leave at once: exactly one succeeds.
    db.raw.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)").run(w, o2.userId, fresh());
    const results = await Promise.all([leaveWorkspace(db, o, w), leaveWorkspace(db, o2, w)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(db.raw.prepare("SELECT COUNT(*) n FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").get(w)).toEqual({ n: 1 });
  });

  it("ownership transfer: owner only, confirmed, recent sign-in; old owner becomes admin", async () => {
    const o = user("owner@x.ae");
    const ad = user("admin@x.ae");
    const w = await workspaceWith(o, [ad, "admin"]);
    expect(await transferOwnership(db, ad, w, ad.userId, true, fresh())).toMatchObject({ ok: false, status: 403 });
    expect(await transferOwnership(db, o, w, ad.userId, false, fresh())).toMatchObject({ ok: false, status: 400 });
    expect(await transferOwnership(db, o, w, ad.userId, true, stale())).toMatchObject({ ok: false, status: 403 });
    expect(await transferOwnership(db, o, w, ad.userId, true, fresh())).toEqual({ ok: true });
    expect((await getMembership(db, ad.userId, w))?.role).toBe("owner");
    expect((await getMembership(db, o.userId, w))?.role).toBe("admin");
  });
});

describe("invitations", () => {
  const token = (r: unknown) => (r as { token: string }).token;

  it("single use, bound to the verified invited address", async () => {
    const o = user("owner@x.ae");
    const w = await workspaceWith(o);
    const t = token(await inviteToWorkspace(db, o, w, "New.Person@Agency.ae", "member"));
    const other = user("someone@else.ae");
    expect(await acceptInvitation(db, other, { token: t })).toMatchObject({ ok: false, status: 403 });
    const unverified = user("new.person@agency.ae", false);
    expect(await acceptInvitation(db, unverified, { token: t })).toMatchObject({ ok: false, status: 403 });
    db.raw.prepare(`UPDATE "user" SET emailVerified = 1 WHERE id = ?`).run(unverified.userId);
    const invitee = { ...unverified, emailVerified: true };
    expect(await acceptInvitation(db, invitee, { token: t })).toEqual({ ok: true, workspaceId: w });
    expect((await getMembership(db, invitee.userId, w))?.role).toBe("member");
    expect(await acceptInvitation(db, invitee, { token: t })).toMatchObject({ ok: false, status: 409 });
  });

  it("concurrent acceptance creates one membership", async () => {
    const o = user("owner@x.ae");
    const w = await workspaceWith(o);
    const t = token(await inviteToWorkspace(db, o, w, "p@x.ae", "admin"));
    const p = user("p@x.ae");
    const rs = await Promise.all([acceptInvitation(db, p, { token: t }), acceptInvitation(db, p, { token: t }), acceptInvitation(db, p, { token: t })]);
    expect(rs.filter((r) => r.ok).length).toBeGreaterThanOrEqual(1);
    expect(db.raw.prepare("SELECT COUNT(*) n FROM workspace_members WHERE workspace_id = ? AND user_id = ?").get(w, p.userId)).toEqual({ n: 1 });
    expect(db.raw.prepare("SELECT status FROM invitations").get()).toEqual({ status: "accepted" });
  });

  it("revoked, expired and resent (old link) invitations don't work", async () => {
    const o = user("owner@x.ae");
    const w = await workspaceWith(o);
    const p = user("p@x.ae");
    const r1 = (await inviteToWorkspace(db, o, w, "p@x.ae", "member")) as { token: string; invitation: { id: string } };
    expect(await revokeWorkspaceInvitation(db, o, w, r1.invitation.id)).toEqual({ ok: true });
    expect(await acceptInvitation(db, p, { token: r1.token })).toMatchObject({ ok: false, status: 404 });

    const r2 = (await inviteToWorkspace(db, o, w, "p@x.ae", "member")) as { token: string; invitation: { id: string } };
    expect(await resendWorkspaceInvitation(db, o, w, r2.invitation.id)).toMatchObject({ ok: false, status: 429 }); // cool-down
    db.raw.prepare("UPDATE invitations SET last_sent_at = ? WHERE id = ?").run(stale(), r2.invitation.id);
    const r3 = (await resendWorkspaceInvitation(db, o, w, r2.invitation.id)) as { token: string };
    expect(await findByToken(db, r2.token)).toBeNull(); // the old link stops working
    db.raw.prepare("UPDATE invitations SET expires_at = ? WHERE id = ?").run(stale(), r2.invitation.id);
    expect(await acceptInvitation(db, p, { token: r3.token })).toMatchObject({ ok: false, status: 409 });
  });

  it("members can't invite; admins can't invite owners; duplicates and members refused; rate limits apply", async () => {
    const o = user("owner@x.ae");
    const m = user("member@x.ae");
    const w = await workspaceWith(o, [m, "member"]);
    expect(await inviteToWorkspace(db, m, w, "x@x.ae", "member")).toMatchObject({ ok: false, status: 403 });
    expect(await inviteToWorkspace(db, o, w, "x@x.ae", "owner")).toMatchObject({ ok: false, status: 403 });
    expect(await inviteToWorkspace(db, o, w, "member@x.ae", "member")).toMatchObject({ ok: false, status: 409 });
    expect((await inviteToWorkspace(db, o, w, "x@x.ae", "member")).ok).toBe(true);
    expect(await inviteToWorkspace(db, o, w, "x@x.ae", "member")).toMatchObject({ ok: false, status: 409 });
    await saveLimits(db, { ...DEFAULT_LIMITS, invitationsPerHourPerWorkspace: 2 }, { email: "admin@uaegtm.com" });
    expect((await inviteToWorkspace(db, o, w, "y@x.ae", "member")).ok).toBe(true);
    expect(await inviteToWorkspace(db, o, w, "z@x.ae", "member")).toMatchObject({ ok: false, status: 429 });
    expect(((await listWorkspaceInvitations(db, o, w)) as { invitations: unknown[] }).invitations).toHaveLength(2);
  });

  it("onboarding can accept by id, still bound to the address", async () => {
    const o = user("owner@x.ae");
    const w = await workspaceWith(o);
    await inviteToWorkspace(db, o, w, "p@x.ae", "member");
    const p = user("p@x.ae");
    const [pending] = await pendingForEmail(db, "P@x.ae");
    expect(pending.workspace_name).toBe("Acme Trading");
    expect(await acceptInvitation(db, user("q@x.ae"), { id: pending.id })).toMatchObject({ ok: false, status: 403 });
    expect(await acceptInvitation(db, p, { id: pending.id })).toEqual({ ok: true, workspaceId: w });
  });
});

describe("invitations and launch controls", () => {
  const beta: LaunchControls = { status: "private_beta", ...PRESETS.private_beta, googleSignIn: true, magicLinkSignIn: true, maintenance: false };
  const open: LaunchControls = { status: "public", ...PRESETS.public, googleSignIn: true, magicLinkSignIn: true, maintenance: false };

  it("a workspace invitation lets someone in to join that workspace, but never to create their own", async () => {
    const o = user("owner@x.ae");
    const w = await workspaceWith(o);
    expect(await hasAnyAccess(db, "guest@x.ae")).toBe(false);
    await inviteToWorkspace(db, o, w, "guest@x.ae", "member");
    expect(await hasAnyAccess(db, "guest@x.ae")).toBe(true);
    expect(await hasPlatformAccess(db, "guest@x.ae")).toBe(false);
    expect(await canCreateWorkspace(db, beta, "guest@x.ae")).toBe(false);
    expect(await canCreateWorkspace(db, open, "guest@x.ae")).toBe(true);
    expect(await canCreateWorkspace(db, { ...open, customerSignIn: false }, "guest@x.ae")).toBe(false); // shutdown wins
    // Suspending the workspace withdraws the invitation's access.
    db.raw.prepare("UPDATE workspaces SET status = 'suspended' WHERE id = ?").run(w);
    expect(await hasAnyAccess(db, "guest@x.ae")).toBe(false);
  });

  it("platform (beta) invitations grant platform access once accepted, single use", async () => {
    const r = await invitePlatform(db, { email: "support@munchreach.com" }, "Agency@Partner.ae");
    expect(r.ok).toBe(true);
    expect(await hasAnyAccess(db, "agency@partner.ae")).toBe(true); // may sign in to accept
    expect(await canCreateWorkspace(db, beta, "agency@partner.ae")).toBe(false); // not until accepted
    const p = user("agency@partner.ae");
    const t = (r as { token: string }).token;
    expect(await acceptInvitation(db, p, { token: t })).toEqual({ ok: true, workspaceId: null });
    expect(await canCreateWorkspace(db, beta, "agency@partner.ae")).toBe(true);
    expect(await acceptInvitation(db, p, { token: t })).toMatchObject({ ok: false, status: 409 });
    expect(db.raw.prepare("SELECT action FROM admin_audit_log").all()).toEqual([{ action: "invitation.platform_sent" }]);
  });
});
