import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { PRESETS, type LaunchControls } from "@/lib/launch/controls";
import { runAction, type ActionDeps } from "./actions";
import type { Actor } from "./model";
import { getMembership } from "./service";

let db: ReturnType<typeof createTestDb>;
const beta: LaunchControls = { status: "private_beta", ...PRESETS.private_beta, googleSignIn: true, magicLinkSignIn: true, maintenance: false };
const open: LaunchControls = { status: "public", ...PRESETS.public, googleSignIn: true, magicLinkSignIn: true, maintenance: false };
const ws = { name: "Acme Trading", website: "acme.ae", industry: "Real estate", companySize: "11–50", primaryUse: "sales" };

function user(email: string): Actor {
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, '', ?, 1, ?, ?)`).run(`u-${email}`, email, now, now);
  return { userId: `u-${email}`, email, emailVerified: true };
}
const deps = (controls: LaunchControls, send = vi.fn(async () => {})): ActionDeps => ({ controls, sessionCreatedAt: new Date().toISOString(), sendInvitation: send });

beforeEach(() => {
  db = createTestDb("core");
});

describe("customer workspace actions", () => {
  it("onboarding sets the name and creates a workspace only for people allowed to create one", async () => {
    const a = user("a@x.ae");
    expect(await runAction(db, a, { action: "onboard", fullName: "Aisha Khan", workspace: ws }, deps(beta))).toMatchObject({ ok: false, status: 403 });
    expect(db.raw.prepare(`SELECT name FROM "user" WHERE id = ?`).get(a.userId)).toEqual({ name: "Aisha Khan" });
    const r = await runAction(db, a, { action: "onboard", fullName: "Aisha Khan", workspace: ws }, deps(open));
    expect(r).toMatchObject({ ok: true });
    const w = await getMembership(db, a.userId, (r as unknown as { workspaceId: string }).workspaceId);
    expect(w?.role).toBe("owner");
    expect(w?.workspace).toMatchObject({ name: "Acme Trading", website: "https://acme.ae", industry: "Real estate", company_size: "11–50", primary_use: "sales" });
    expect(await runAction(db, a, { action: "onboard", fullName: "A", workspace: ws }, deps(open))).toMatchObject({ ok: false, status: 400 });
  });

  it("optional fields never block; the main use is required when creating", async () => {
    const a = user("a@x.ae");
    expect(await runAction(db, a, { action: "create_workspace", workspace: { name: "Solo" } }, deps(open))).toMatchObject({ ok: false, status: 400 });
    expect(await runAction(db, a, { action: "create_workspace", workspace: { name: "Solo", primaryUse: "other" } }, deps(open))).toMatchObject({ ok: true });
  });

  it("invitations are emailed through the injected sender, and only by people allowed to invite", async () => {
    const o = user("o@x.ae");
    const r = (await runAction(db, o, { action: "create_workspace", workspace: ws }, deps(open))) as unknown as { workspaceId: string };
    const send = vi.fn(async () => {});
    expect(await runAction(db, o, { action: "invite", workspaceId: r.workspaceId, email: "new@x.ae", role: "admin" }, deps(open, send))).toMatchObject({ ok: true });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]).toMatchObject([{ email: "new@x.ae", role: "admin" }, expect.any(String), "Acme Trading", null]);
    expect(await runAction(db, o, { action: "invite", workspaceId: r.workspaceId, email: "x@x.ae", role: "owner" }, deps(open, send))).toMatchObject({ ok: false, status: 400 });
    const stranger = user("s@y.ae");
    expect(await runAction(db, stranger, { action: "invite", workspaceId: r.workspaceId, email: "x@x.ae", role: "member" }, deps(open, send))).toMatchObject({ ok: false, status: 404 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed bodies and unknown actions", async () => {
    const a = user("a@x.ae");
    expect(await runAction(db, a, null, deps(open))).toMatchObject({ ok: false, status: 400 });
    expect(await runAction(db, a, { action: "impersonate" }, deps(open))).toMatchObject({ ok: false, status: 400 });
    expect(await runAction(db, a, { action: "switch_workspace", workspaceId: "'; DROP TABLE workspaces; --" }, deps(open))).toMatchObject({ ok: false, status: 404 });
    expect(await runAction(db, a, { action: "accept_invitation" }, deps(open))).toMatchObject({ ok: false, status: 400 });
  });
});
