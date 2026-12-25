// Security policies, Slack and notifications (C-81) on a fresh core database.
import { beforeEach, describe, expect, it } from "vitest";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences, updateNotifications, updateTimePrefs } from "@/lib/account/preferences";
import { grant } from "@/lib/credits/ledger";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { runNotifications } from "@/lib/notifications/job";
import { setWorkspaceStatus } from "./admin";
import { acceptInvitation, inviteToWorkspace } from "./invitations";
import type { Actor } from "./model";
import { actionAllowed, connectSlack, getPolicy, inviteAllowed, postToSlack, testSlack, updatePolicy } from "./policies";
import { runAction } from "./actions";
import { createWorkspace } from "./service";

const b64 = (n: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(n)));
const env = { AI_CONFIG_KEY_1: b64(5) };
const HOOK = "https://hooks.slack.com/services/T000/B000/abcDEF123";
let db: ReturnType<typeof createTestDb>;
function user(email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}
let owner: Actor, admin: Actor, member: Actor, ws: string;
const policy = (over: Record<string, unknown> = {}) => ({ inviteDomains: [], exportsAdminsOnly: false, revealsAdminsOnly: false, lowCreditThreshold: 20, ...over });

beforeEach(async () => {
  db = createTestDb("core");
  owner = user("owner@acme.ae");
  admin = user("admin@acme.ae");
  member = user("member@acme.ae");
  const w = await createWorkspace(db, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error();
  ws = w.workspace.id;
  for (const [a, role] of [[admin, "admin"], [member, "member"]] as const) {
    const inv = await inviteToWorkspace(db, owner, ws, a.email, role);
    if (!inv.ok) throw new Error(JSON.stringify(inv));
    await acceptInvitation(db, a, { id: inv.invitation.id });
  }
});

describe("security policies", () => {
  it("pure rules", () => {
    expect(inviteAllowed({ inviteDomains: [] }, "x@gmail.com")).toBe(true);
    expect(inviteAllowed({ inviteDomains: ["acme.ae"] }, "x@sales.acme.ae")).toBe(true);
    expect(inviteAllowed({ inviteDomains: ["acme.ae"] }, "x@notacme.ae")).toBe(false);
    expect(actionAllowed({ exportsAdminsOnly: true, revealsAdminsOnly: false }, "member", "export")).toBe(false);
    expect(actionAllowed({ exportsAdminsOnly: true, revealsAdminsOnly: false }, "admin", "export")).toBe(true);
    expect(actionAllowed({ exportsAdminsOnly: true, revealsAdminsOnly: false }, "member", "reveal")).toBe(true);
  });
  it("only the owner changes them; bad domains and locking yourself out are refused; changes are logged", async () => {
    expect(await updatePolicy(db, admin, ws, policy())).toMatchObject({ ok: false, status: 403 });
    expect(await updatePolicy(db, member, ws, policy())).toMatchObject({ ok: false, status: 403 });
    expect(await updatePolicy(db, owner, ws, policy({ inviteDomains: ["not a domain"] }))).toMatchObject({ ok: false });
    expect(await updatePolicy(db, owner, ws, policy({ inviteDomains: ["other.com"] }))).toMatchObject({ ok: false, error: expect.stringContaining("acme.ae") });
    expect(await updatePolicy(db, owner, ws, policy({ inviteDomains: ["@ACME.ae", "acme.ae"], revealsAdminsOnly: true }))).toEqual({ ok: true });
    expect(await getPolicy(db, ws)).toMatchObject({ inviteDomains: ["acme.ae"], revealsAdminsOnly: true });
    const ev = await db.prepare("SELECT action FROM workspace_events WHERE workspace_id = ? AND action = 'workspace.policy_changed'").bind(ws).all();
    expect(ev.results.length).toBe(1);
  });
  it("invitations outside the allowed domains are refused on the server", async () => {
    await updatePolicy(db, owner, ws, policy({ inviteDomains: ["acme.ae"] }));
    expect(await inviteToWorkspace(db, owner, ws, "someone@gmail.com", "member")).toMatchObject({ ok: false, status: 403 });
    expect(await inviteToWorkspace(db, owner, ws, "new@acme.ae", "member")).toMatchObject({ ok: true });
  });
  it("a policy added after an invitation still applies when it's accepted", async () => {
    const outsider = user("guest@gmail.com");
    const inv = await inviteToWorkspace(db, owner, ws, outsider.email, "member");
    if (!inv.ok) throw new Error();
    await updatePolicy(db, owner, ws, policy({ inviteDomains: ["acme.ae"] }));
    expect(await acceptInvitation(db, outsider, { id: inv.invitation.id })).toMatchObject({ ok: false, status: 403 });
  });
  it("reveals limited to owners and admins: a member is refused before anything else runs", async () => {
    await updatePolicy(db, owner, ws, policy({ revealsAdminsOnly: true }));
    const deps = { controls: {} as never, sessionCreatedAt: new Date(), sendInvitation: async () => undefined, revealDeps: async () => { throw new Error("must not be reached"); } };
    expect(await runAction(db, member, { action: "reveal.preview", workspaceId: ws, refs: ["b2b:ct_000000000000000000000001"], fields: ["email"] }, deps)).toMatchObject({ ok: false, status: 403 });
  });
});

describe("Slack", () => {
  it("owner only; only real Slack webhook addresses; the address is stored encrypted and never returned", async () => {
    expect(await connectSlack(db, env, admin, ws, HOOK, ["team"])).toMatchObject({ ok: false, status: 403 });
    expect(await connectSlack(db, env, owner, ws, "https://evil.example/hook", ["team"])).toMatchObject({ ok: false });
    expect(await connectSlack(db, env, owner, ws, HOOK, ["team"])).toEqual({ ok: true });
    const raw = await db.prepare("SELECT * FROM workspace_policies WHERE workspace_id = ?").bind(ws).first<Record<string, unknown>>();
    expect(JSON.stringify(raw)).not.toContain("hooks.slack.com");
    expect(JSON.stringify(await getPolicy(db, ws))).not.toContain("hooks.slack.com");
    let posted = "";
    expect(await postToSlack(db, env, ws, "hello", async (url) => ((posted = url), new Response("ok")))).toBe("sent");
    expect(posted).toBe(HOOK);
    expect(await testSlack(db, env, owner, ws, async () => new Response("no", { status: 404 }))).toMatchObject({ ok: false, error: expect.stringContaining("no longer exists") });
  });
});

describe("notifications", () => {
  it("low balance and team changes reach owners and admins who keep them on, once", async () => {
    const sent: string[] = [];
    const send = async (_e: unknown, m: { to: string | string[]; subject: string }) => (sent.push(`${m.to}|${m.subject}`), { ok: true as const, id: "x" });
    await updateNotifications(db, admin.userId, { lowCredits: false, team: true, purchases: true });
    // A workspace that has had credits and is below its threshold.
    await grant(db, { workspaceId: ws, source: "admin_grant", credits: 5, expiresAt: null, actor: { type: "admin", id: "a@example.com" }, reason: "Test grant", idempotencyKey: "k-0123456789abcdef", audit: { email: "a@example.com" } });
    const r = await runNotifications({ core: db, env: { ...env, APP_ENV: "production" }, send: send as never });
    expect(r.lowCredits).toBe(1);
    const low = sent.filter((s) => s.includes("credits left"));
    expect(low).toEqual([expect.stringContaining("owner@acme.ae")]);
    // Team: the admin and member joined (events in beforeEach); the person who joined isn't told about themselves.
    expect(sent.some((s) => s.startsWith("member@acme.ae"))).toBe(false);
    // Running again sends nothing new.
    const before = sent.length;
    await runNotifications({ core: db, env: { ...env, APP_ENV: "production" }, send: send as never });
    expect(sent.length).toBe(before);
  });
});

describe("required emails to owners and expiring credits (C-140)", () => {
  it("status changes reach owners once, whatever their preferences; expiring credits warn once per lot", async () => {
    const sent: string[] = [];
    const send = async (_e: unknown, m: { to: string | string[]; subject: string }) => (sent.push(`${m.to}|${m.subject}`), { ok: true as const, id: "x" });
    await updateNotifications(db, owner.userId, { lowCredits: true, team: false, purchases: false });
    await setWorkspaceStatus(db, { email: "ops@uaegtm.com", ip: null } as never, ws, "suspended", "Testing the status emails");
    await setWorkspaceStatus(db, { email: "ops@uaegtm.com", ip: null } as never, ws, "active", "Testing the status emails");
    await grant(db, { workspaceId: ws, source: "admin_grant", credits: 500, expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(), actor: { type: "admin", id: "a@example.com" }, reason: "Test grant", idempotencyKey: "k-expiring-0123456789", audit: { email: "a@example.com" } });
    const r = await runNotifications({ core: db, env: { ...env, APP_ENV: "production" }, send: send as never });
    expect(r.status).toBe(2);
    expect(sent.filter((x) => x.startsWith("owner@acme.ae") && /suspended|active again/.test(x))).toHaveLength(2);
    expect(sent.some((x) => x.startsWith("member@acme.ae"))).toBe(false);
    expect(sent.filter((x) => x.includes("credits expire on")).map((x) => x.split("|")[0]).sort()).toEqual(["admin@acme.ae", "owner@acme.ae"]);
    const n = sent.length;
    await runNotifications({ core: db, env: { ...env, APP_ENV: "production" }, send: send as never });
    expect(sent).toHaveLength(n);
  });
});

describe("time preferences", () => {
  it("formats in the person's zone and format; invalid choices are refused", async () => {
    const iso = "2026-12-18T10:05:00.000Z";
    expect(formatTimeFor(iso)).toBe("18 Dec 2026, 14:05");
    expect(formatTimeFor(iso, { timezone: "Asia/Karachi", dateFormat: "yyyy_mm_dd", timeFormat: "12h" })).toBe("2026-12-18, 3:05 pm");
    expect(await updateTimePrefs(db, member.userId, { timezone: "Mars/Olympus", dateFormat: "d_mon_y", timeFormat: "24h" })).toMatchObject({ ok: false });
    expect(await updateTimePrefs(db, member.userId, { timezone: "Asia/Karachi", dateFormat: "dd_mm_yyyy", timeFormat: "12h" })).toEqual({ ok: true });
    expect((await getPreferences(db, member.userId)).time).toEqual({ timezone: "Asia/Karachi", dateFormat: "dd_mm_yyyy", timeFormat: "12h" });
  });
});
