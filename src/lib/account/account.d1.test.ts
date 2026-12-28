// Personal settings, first-time setup and member spending limits on the real D1 engine, through the
// same action entry point the app uses (POST /api/app/actions). Run: npm run test:d1.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { defaultControls } from "@/lib/launch/controls";
import { runAction, type ActionDeps } from "@/lib/workspaces/actions";
import type { Actor } from "@/lib/workspaces/model";
import { getPreferences } from "./preferences";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-acct-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>;
let db: Db;
let n = 0;
const deps: ActionDeps = {
  controls: { ...defaultControls({ APP_ENV: "development" }), customerSignIn: true, registration: "open", privateBeta: false, maintenance: false },
  sessionCreatedAt: new Date(),
  sendInvitation: async () => undefined,
};

async function person(name = "Tester"): Promise<Actor> {
  const id = `u${++n}`;
  const at = new Date().toISOString();
  await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).bind(id, name, `${id}@example.com`, at, at).run();
  return { userId: id, email: `${id}@example.com`, emailVerified: true };
}
const act = (a: Actor, body: Record<string, unknown>) => runAction(db, a, body, deps);
const join_ = async (ws: string, a: Actor, role: "admin" | "member") => {
  await db.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)").bind(ws, a.userId, role, new Date().toISOString()).run();
};

beforeAll(async () => {
  const cfg = join(dir, "wrangler.json");
  writeFileSync(cfg, JSON.stringify({ name: "uaegtm-account-d1-test", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "account-d1-test", database_id: "00000000-0000-4000-8000-000000000003", migrations_dir: join(ROOT, "migrations/core") }] }));
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: "pipe" });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  db = (proxy.env as { DB: unknown }).DB as Db;
}, 120_000);
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("first-time setup (v2)", () => {
  it("saves each step, resumes, never creates a second workspace, and finishes only with a workspace", async () => {
    const a = await person("");
    expect(await act(a, { action: "onboarding.complete" })).toMatchObject({ ok: false });
    expect(await act(a, { action: "onboarding.skip" })).toMatchObject({ ok: false }); // no workspace yet
    // The Terms and Privacy Policy must be accepted first; the acceptance is recorded once, on the server.
    expect(await act(a, { action: "onboarding.profile", fullName: "Amal Ahmed", jobTitle: "Head of Sales", phone: "" })).toMatchObject({ ok: false, error: expect.stringContaining("Terms of Service") });
    expect(await act(a, { action: "onboarding.profile", fullName: "Amal Ahmed", jobTitle: "Head of Sales", phone: "", acceptTerms: true })).toMatchObject({ ok: true });
    expect(await db.prepare("SELECT method FROM terms_acceptances WHERE user_id = ?").bind(a.userId).all()).toMatchObject({ results: [{ method: "onboarding" }] });
    expect((await getPreferences(db, a.userId)).onboardingStep).toBe(2);
    const first = await act(a, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "Amal Trading", website: "amal.ae", industry: "Real estate", companySize: null, primaryUse: null } });
    expect(first).toMatchObject({ ok: true, created: true });
    // Asking again (Back, refresh, double click) updates the same workspace instead of creating another.
    const again = await act(a, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "Amal Trading FZ", website: "amal.ae", industry: "Real estate", companySize: null, primaryUse: null } });
    expect(again).toMatchObject({ ok: true, created: false, workspaceId: (first as unknown as { workspaceId: string }).workspaceId });
    const spaces = await db.prepare("SELECT COUNT(*) AS n FROM workspace_members WHERE user_id = ?").bind(a.userId).first<{ n: number }>();
    expect(spaces?.n).toBe(1);
    expect(await act(a, { action: "onboarding.market", targetEmirates: ["AE-DU", "ALL"] })).toMatchObject({ ok: true });
    expect(await act(a, { action: "onboarding.preferences", businessTypes: ["Real estate"], contactLevels: ["owner"], keywords: ["villas"] })).toMatchObject({ ok: true });
    let p = await getPreferences(db, a.userId);
    expect(p).toMatchObject({ jobTitle: "Head of Sales", companyRole: "Sales", onboardingStep: 5, onboardingCompletedAt: null });
    const wp = await db.prepare("SELECT target_emirates, keywords FROM workspace_preferences WHERE workspace_id = ?").bind((first as unknown as { workspaceId: string }).workspaceId).first();
    expect(wp).toEqual({ target_emirates: '["ALL"]', keywords: '["villas"]' });
    // Going back to an earlier step never moves the resume point backwards.
    await act(a, { action: "onboarding.profile", fullName: "Amal Ahmed", jobTitle: "Head of Sales" });
    expect((await getPreferences(db, a.userId)).onboardingStep).toBe(5);
    expect(await act(a, { action: "onboarding.complete" })).toMatchObject({ ok: true });
    p = await getPreferences(db, a.userId);
    expect(p.onboardingCompletedAt).not.toBeNull();
    const ws = await db.prepare("SELECT name, website FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id WHERE m.user_id = ?").bind(a.userId).first<{ name: string; website: string }>();
    expect(ws).toEqual({ name: "Amal Trading FZ", website: "https://amal.ae" });
  });

  it("rejects bad answers with clear errors", async () => {
    const a = await person();
    expect(await act(a, { action: "onboarding.workspace", companyRole: "Wizard", workspace: { name: "X Co", industry: "Real estate" } })).toMatchObject({ ok: false, status: 400 });
    expect(await act(a, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "X Co" } })).toMatchObject({ ok: false, status: 400 });
    await act(a, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "X Co", industry: "Real estate" } });
    expect(await act(a, { action: "onboarding.market", targetEmirates: ["XX"] })).toMatchObject({ ok: false, status: 400 });
    expect(await act(a, { action: "onboarding.preferences", contactLevels: ["emperor"] })).toMatchObject({ ok: false, status: 400 });
    expect(await act(a, { action: "profile.update", fullName: "Ok Name", phone: "12" })).toMatchObject({ ok: false, status: 400 });
  });
});

describe("profile and preferences are personal", () => {
  it("updates only the caller's own row", async () => {
    const a = await person();
    const b = await person();
    expect(await act(a, { action: "profile.update", fullName: "Sara Haddad", jobTitle: "CFO", phone: "050 123 4567" })).toMatchObject({ ok: true });
    expect(await act(a, { action: "preferences.update", defaultSearch: "companies", pageSize: 25 })).toMatchObject({ ok: true });
    expect(await getPreferences(db, a.userId)).toMatchObject({ jobTitle: "CFO", phone: "+971501234567", defaultSearch: "companies", pageSize: 25 });
    expect(await getPreferences(db, b.userId)).toMatchObject({ jobTitle: null, phone: null, defaultSearch: null });
    expect(await act(a, { action: "preferences.update", defaultSearch: "admin", pageSize: 25 })).toMatchObject({ ok: false, status: 400 });
  });
});

describe("member spending limits", () => {
  it("only owners set them, only for members of their own workspace, with an activity entry", async () => {
    const owner = await person();
    const r = await act(owner, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "Limits Co", website: null, industry: "Real estate", companySize: null, primaryUse: null } });
    const ws = (r as unknown as { workspaceId: string }).workspaceId;
    const admin = await person();
    const member = await person();
    await join_(ws, admin, "admin");
    await join_(ws, member, "member");
    expect(await act(owner, { action: "credits.set_member_limit", workspaceId: ws, userId: member.userId, spendingEnabled: true, monthlyLimit: 200 })).toMatchObject({ ok: true });
    expect(await act(admin, { action: "credits.set_member_limit", workspaceId: ws, userId: member.userId, spendingEnabled: false, monthlyLimit: null })).toMatchObject({ ok: false, status: 403 });
    expect(await act(member, { action: "credits.set_member_limit", workspaceId: ws, userId: member.userId, spendingEnabled: true, monthlyLimit: null })).toMatchObject({ ok: false, status: 403 });
    // Another workspace's owner can't touch this one.
    const other = await person();
    await act(other, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "Other Co", website: null, industry: "Real estate", companySize: null, primaryUse: null } });
    expect(await act(other, { action: "credits.set_member_limit", workspaceId: ws, userId: member.userId, spendingEnabled: true, monthlyLimit: 1 })).toMatchObject({ ok: false });
    const outsider = await person();
    expect(await act(owner, { action: "credits.set_member_limit", workspaceId: ws, userId: outsider.userId, spendingEnabled: true, monthlyLimit: 1 })).toMatchObject({ ok: false, status: 404 });
    const row = await db.prepare("SELECT spending_enabled, monthly_limit FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?").bind(ws, member.userId).first<{ spending_enabled: number; monthly_limit: number }>();
    expect(row).toEqual({ spending_enabled: 1, monthly_limit: 200 });
    const ev = await db.prepare("SELECT COUNT(*) AS n FROM workspace_events WHERE workspace_id = ? AND action = 'credits.member_limit_changed'").bind(ws).first<{ n: number }>();
    expect(ev?.n).toBe(1);
  });
});
