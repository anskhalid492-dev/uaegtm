import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { hasAnyAccess } from "./access";
import { cleanDirectoryFilter, workspaceDirectory } from "./admin-manage";
import { addNote, getCustomer, getWorkspaceAdmin, listNotes, listPlatformInvitations, revokePlatformInvitation, searchCustomers, setWorkspaceStatus } from "./admin";
import { acceptInvitation, invitePlatform, inviteToWorkspace } from "./invitations";
import type { Actor } from "./model";
import { authorize, createWorkspace, resolveContext } from "./service";

let db: ReturnType<typeof createTestDb>;
const admin = { email: "support@munchreach.com", ip: "203.0.113.1" };
function user(email: string, name = ""): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`; // like real ids: letters and digits
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, name, email, now, now);
  return { userId: id, email, emailVerified: true };
}
const audit = () => db.raw.prepare("SELECT actor, action, target_type, target_id, detail FROM admin_audit_log ORDER BY id").all() as { action: string; detail: string | null }[];

beforeEach(() => {
  db = createTestDb("core");
});

describe("admin: workspaces", () => {
  it("suspension blocks members and invitations in the backend, needs a reason, and is audit-logged", async () => {
    const o = user("o@x.ae", "Omar");
    const w = await createWorkspace(db, o, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w.ok) throw new Error();
    await inviteToWorkspace(db, o, w.workspace.id, "guest@x.ae", "member");
    expect(await hasAnyAccess(db, "guest@x.ae")).toBe(true);

    expect(await setWorkspaceStatus(db, admin, w.workspace.id, "suspended", "")).toMatchObject({ ok: false, status: 400 });
    expect(await setWorkspaceStatus(db, admin, w.workspace.id, "suspended", "Chargeback under review")).toEqual({ ok: true });
    expect(await authorize(db, o, w.workspace.id, "workspace.view")).toMatchObject({ ok: false, status: 403 });
    expect((await resolveContext(db, o)).kind).toBe("suspended");
    expect(await hasAnyAccess(db, "guest@x.ae")).toBe(false);
    expect(await hasAnyAccess(db, "o@x.ae")).toBe(false);

    expect(await setWorkspaceStatus(db, admin, w.workspace.id, "active", null)).toMatchObject({ ok: false, status: 400 });
    expect(await setWorkspaceStatus(db, admin, w.workspace.id, "active", "Chargeback resolved in our favour")).toEqual({ ok: true });
    expect((await resolveContext(db, o)).kind).toBe("ok");
    expect(audit().map((a) => a.action)).toEqual(["workspace.suspended", "workspace.reactivated"]);
    const p = await getWorkspaceAdmin(db, w.workspace.id);
    expect(p?.activity.map((e) => e.action)).toEqual(expect.arrayContaining(["workspace.suspended", "workspace.reactivated", "invitation.created", "workspace.created"]));
    expect(await setWorkspaceStatus(db, admin, "missing", "suspended", "A valid reason here")).toMatchObject({ ok: false, status: 404 });
  });

  it("search finds by name, slug or member email and filters by status; wildcards are literal", async () => {
    const o = user("owner@trading.ae");
    await createWorkspace(db, o, { name: "Acme Trading", website: null, industry: null, companySize: null, primaryUse: "sales" });
    await createWorkspace(db, o, { name: "Gulf 100% Realty", website: null, industry: null, companySize: null, primaryUse: "sales" });
    const dir = (q: string, status = "") => workspaceDirectory(db, cleanDirectoryFilter({ q, status }));
    expect((await dir("acme")).map((r) => r.name)).toEqual(["Acme Trading"]);
    expect((await dir("owner@trading")).length).toBe(2);
    expect((await dir("%")).map((r) => r.name)).toEqual(["Gulf 100% Realty"]);
    expect((await dir("", "suspended")).length).toBe(0);
    expect((await dir("", "active"))[0]).toMatchObject({ members: 1, owner_email: "owner@trading.ae" });
  });
});

describe("admin: customers, notes and beta invitations", () => {
  it("customer profile shows workspaces, invitations and access; notes are audited without their text", async () => {
    const c = user("c@x.ae", "Chen");
    expect((await searchCustomers(db, "chen")).map((r) => r.email)).toEqual(["c@x.ae"]);
    expect(await addNote(db, admin, "customer", c.userId, "Asked about agency pricing on a call")).toEqual({ ok: true });
    expect(await addNote(db, admin, "customer", "nobody", "x")).toMatchObject({ ok: false, status: 404 });
    expect(await addNote(db, admin, "user", c.userId, "x")).toMatchObject({ ok: false, status: 400 });
    expect((await listNotes(db, "customer", c.userId)).map((n) => n.body)).toEqual(["Asked about agency pricing on a call"]);
    expect(JSON.stringify(audit())).not.toContain("agency pricing");
    const prof = await getCustomer(db, c.userId);
    expect(prof).toMatchObject({ user: { email: "c@x.ae" }, workspaces: [], platformAccess: null });
  });

  it("beta invitations: sent, listed, revocable once, and accepting adds the address to the access list", async () => {
    const r1 = await invitePlatform(db, admin, "a@partner.ae");
    expect(r1.ok).toBe(true);
    const [inv] = await listPlatformInvitations(db);
    expect(await revokePlatformInvitation(db, admin, inv.id)).toEqual({ ok: true });
    expect(await revokePlatformInvitation(db, admin, inv.id)).toMatchObject({ ok: false, status: 404 });
    const r2 = (await invitePlatform(db, admin, "a@partner.ae")) as { token: string };
    const a = user("a@partner.ae");
    expect(await acceptInvitation(db, a, { token: r2.token })).toMatchObject({ ok: true });
    expect((await getCustomer(db, a.userId))?.platformAccess).toMatchObject({ source: "invitation" });
    expect(audit().map((x) => x.action)).toEqual(["invitation.platform_sent", "invitation.platform_revoked", "invitation.platform_sent"]);
  });
});
