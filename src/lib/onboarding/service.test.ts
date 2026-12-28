import { beforeEach, describe, expect, it } from "vitest";
import { completeOnboarding, getPreferences, skipOnboarding } from "@/lib/account/preferences";
import { grant, sweepCredits } from "@/lib/credits/ledger";
import { creditSummary } from "@/lib/credits/reports";
import { DEFAULT_TRIAL, expiryFor, getPolicies, saveTrialSettings } from "@/lib/credits/settings";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { LaunchControls } from "@/lib/launch/controls";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import { getWorkspacePreferences, saveWorkspacePreferences } from "@/lib/workspaces/preferences";
import { listMemberships } from "@/lib/workspaces/service";
import { savePreferencesStep, saveProfileStep, saveWorkspaceStep, trialState } from "./service";

let db: ReturnType<typeof createTestDb>;
let n = 0;
const ADMIN = { email: "support@munchreach.com", ip: "203.0.113.9" };
const OPEN: LaunchControls = { status: "public", customerSignIn: true, registration: "open", googleSignIn: true, magicLinkSignIn: true, privateBeta: false, maintenance: false };
const WS = { name: "Beige Leads", website: "beigeleads.com", industry: "Marketing and advertising", companySize: "11–50", primaryUse: null };

function person(domain = `co${++n}.example`) {
  const id = `ob-${++n}`;
  const email = `${id}@${domain}`;
  const at = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, '', ?, 1, ?, ?)`).run(id, email, at, at);
  return { userId: id, email, emailVerified: true };
}
const trialLots = (ws: string) => (db.raw.prepare("SELECT COUNT(*) AS c FROM credit_lots WHERE workspace_id = ? AND source = 'trial'").get(ws) as { c: number }).c;

beforeEach(() => {
  db = createTestDb();
});

describe("onboarding v2", () => {
  it("new signup: profile, one workspace, trial once (when trials are on), preferences on the workspace", async () => {
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true }, ADMIN, "Enable in test");
    const me = person();
    // Without accepting the Terms and Privacy Policy nothing is saved; acceptance is recorded once.
    expect(await saveProfileStep(db, me, { fullName: "Anus Khan" })).toMatchObject({ ok: false, status: 400 });
    expect((await saveProfileStep(db, me, { acceptTerms: true, fullName: "Anus Khan", jobTitle: "Founder", phone: "050 123 4567" })).ok).toBe(true);
    expect((await saveProfileStep(db, me, { fullName: "Anus Khan", jobTitle: "Founder", phone: "050 123 4567" })).ok).toBe(true); // already accepted
    expect(await db.prepare("SELECT COUNT(*) AS n FROM terms_acceptances WHERE user_id = ?").bind(me.userId).first()).toEqual({ n: 1 });
    expect((await getPreferences(db, me.userId)).phone).toBe("+971501234567");
    expect((await saveWorkspaceStep(db, me, { companyRole: "Founder or owner", workspace: { ...WS, industry: "" } }, OPEN)).ok).toBe(false); // industry required
    expect((await saveWorkspaceStep(db, me, { companyRole: "Nope", workspace: WS }, OPEN)).ok).toBe(false);
    const r = await saveWorkspaceStep(db, me, { companyRole: "Founder or owner", workspace: WS }, OPEN);
    if (!r.ok) throw new Error(r.error);
    expect(r.created).toBe(true);
    const ws = String(r.workspaceId);
    // The bug fixed on 2026-12-20: onboarding-created workspaces now get the trial check.
    const t = await trialState(db, ws);
    expect(t).toMatchObject({ credits: 25, remaining: 25, status: "active" });
    const days = (Date.parse(t!.expiresAt!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);

    // Back and Continue again: same workspace, updated details, no second trial.
    const again = await saveWorkspaceStep(db, me, { companyRole: "Sales", workspace: { ...WS, name: "Beige Leads FZ" } }, OPEN);
    expect(again).toMatchObject({ ok: true, workspaceId: ws, created: false });
    expect((await listMemberships(db, me.userId)).map((m) => m.workspace.name)).toEqual(["Beige Leads FZ"]);
    expect(trialLots(ws)).toBe(1);

    expect((await savePreferencesStep(db, me, 3, { targetEmirates: [] })).ok).toBe(false);
    expect((await savePreferencesStep(db, me, 3, { targetEmirates: ["AE-DU", "AE-AZ"] })).ok).toBe(true);
    expect((await savePreferencesStep(db, me, 4, { businessTypes: ["Real estate"], contactLevels: ["founder", "c_suite"], keywords: ["real estate", "healthcare"] })).ok).toBe(true);
    expect(await getWorkspacePreferences(db, ws)).toMatchObject({ targetEmirates: ["AE-DU", "AE-AZ"], businessTypes: ["Real estate"], contactLevels: ["founder", "c_suite"], keywords: ["real estate", "healthcare"] });
    const p = await getPreferences(db, me.userId);
    expect(p).toMatchObject({ onboardingStep: 5, companyRole: "Sales" });

    // Going back to step 1 never moves the resume point back.
    await saveProfileStep(db, me, { acceptTerms: true, fullName: "Anus Khan", jobTitle: "CEO" });
    expect((await getPreferences(db, me.userId)).onboardingStep).toBe(5);

    expect((await completeOnboarding(db, me.userId)).ok).toBe(true);
    expect(trialLots(ws)).toBe(1);
    expect((await creditSummary(db, ws)).available).toBe(25);
  });

  it("trials off (the default): no credits, and Finish has nothing to claim", async () => {
    const me = person();
    await saveProfileStep(db, me, { acceptTerms: true, fullName: "Off Trial" });
    const r = await saveWorkspaceStep(db, me, { companyRole: "Sales", workspace: WS }, OPEN);
    if (!r.ok) throw new Error(r.error);
    expect(await trialState(db, String(r.workspaceId))).toBeNull();
    expect((await creditSummary(db, String(r.workspaceId))).available).toBe(0);
  });

  it("invited member joins the existing workspace, never creates one, can't change its preferences, can skip", async () => {
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true }, ADMIN, "Enable in test");
    const owner = person("team.example");
    await saveProfileStep(db, owner, { acceptTerms: true, fullName: "Owner One" });
    const o = await saveWorkspaceStep(db, owner, { companyRole: "Founder or owner", workspace: WS }, OPEN);
    if (!o.ok) throw new Error(o.error);
    const ws = String(o.workspaceId);
    await savePreferencesStep(db, owner, 3, { targetEmirates: ["ALL"] });

    const member = person("team.example");
    const inv = await inviteToWorkspace(db, owner, ws, member.email, "member");
    if (!inv.ok) throw new Error(inv.error);
    expect((await acceptInvitation(db, member, { id: inv.invitation.id })).ok).toBe(true);

    await saveProfileStep(db, member, { acceptTerms: true, fullName: "Member Two" });
    // Sending company details anyway changes nothing and creates nothing.
    const r = await saveWorkspaceStep(db, member, { companyRole: "Sales", workspace: { ...WS, name: "Hijack" } }, OPEN);
    expect(r).toMatchObject({ ok: true, workspaceId: ws, created: false });
    expect((await listMemberships(db, member.userId)).map((m) => m.workspace.name)).toEqual(["Beige Leads"]);
    expect((await savePreferencesStep(db, member, 3, { targetEmirates: ["AE-SH"] })).ok).toBe(true);
    expect((await getWorkspacePreferences(db, ws)).targetEmirates).toEqual(["ALL"]);
    expect((await saveWorkspacePreferences(db, member, ws, { targetEmirates: ["AE-SH"] })).ok).toBe(false);
    expect(trialLots(ws)).toBe(1); // only the owner's creation

    expect((await skipOnboarding(db, member.userId)).ok).toBe(true);
    expect((await getPreferences(db, member.userId)).onboardingSkippedAt).not.toBeNull();
  });

  it("skipping needs a workspace, keeps progress, and grants nothing", async () => {
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true }, ADMIN, "Enable in test");
    const me = person();
    await saveProfileStep(db, me, { acceptTerms: true, fullName: "Skip Per" });
    expect((await skipOnboarding(db, me.userId)).ok).toBe(false);
    const r = await saveWorkspaceStep(db, me, { companyRole: "Marketing", workspace: WS }, OPEN);
    if (!r.ok) throw new Error(r.error);
    expect((await skipOnboarding(db, me.userId)).ok).toBe(true);
    expect((await skipOnboarding(db, me.userId)).ok).toBe(true);
    const p = await getPreferences(db, me.userId);
    expect(p).toMatchObject({ onboardingStep: 3, onboardingCompletedAt: null });
    // Finishing later.
    await savePreferencesStep(db, me, 3, { targetEmirates: ["AE-DU"] });
    await savePreferencesStep(db, me, 4, {});
    expect((await completeOnboarding(db, me.userId)).ok).toBe(true);
    expect(trialLots(String(r.workspaceId))).toBe(1);
  });

  it("workspace preferences stay inside their workspace", async () => {
    const a = person();
    const b = person();
    await saveProfileStep(db, a, { acceptTerms: true, fullName: "Aa Owner" });
    await saveProfileStep(db, b, { acceptTerms: true, fullName: "Bb Owner" });
    const wa = await saveWorkspaceStep(db, a, { companyRole: "Sales", workspace: WS }, OPEN);
    const wb = await saveWorkspaceStep(db, b, { companyRole: "Sales", workspace: { ...WS, name: "Other Co" } }, OPEN);
    if (!wa.ok || !wb.ok) throw new Error("setup");
    expect((await saveWorkspacePreferences(db, a, String(wb.workspaceId), { keywords: ["sneaky"] })).ok).toBe(false);
    expect((await getWorkspacePreferences(db, String(wb.workspaceId))).keywords).toEqual([]);
    expect((await saveWorkspacePreferences(db, a, String(wa.workspaceId), { keywords: ["mine"] })).ok).toBe(true);
    const ev = db.raw.prepare("SELECT action FROM workspace_events WHERE workspace_id = ? AND action = 'workspace.preferences_changed'").all(String(wa.workspaceId));
    expect(ev.length).toBe(1);
  });
});

describe("trial and purchased credit expiry", () => {
  it("purchased credits never expire by default; expiring the trial never touches them", async () => {
    expect(expiryFor((await getPolicies(db)).sources.purchase.expiry)).toBeNull();
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true }, ADMIN, "Enable in test");
    const me = person();
    await saveProfileStep(db, me, { acceptTerms: true, fullName: "Mixed Credits" });
    const r = await saveWorkspaceStep(db, me, { companyRole: "Sales", workspace: WS }, OPEN);
    if (!r.ok) throw new Error(r.error);
    const ws = String(r.workspaceId);
    const p = await grant(db, { workspaceId: ws, source: "purchase", credits: 2000, expiresAt: null, actor: { type: "billing", id: null }, reason: "Order ord_test", idempotencyKey: "billing:test-1" });
    if (!p.ok) throw new Error("grant");
    expect((await creditSummary(db, ws)).available).toBe(2025);
    // The trial ends.
    db.raw.prepare("UPDATE credit_lots SET expires_at = ? WHERE workspace_id = ? AND source = 'trial'").run(new Date(Date.now() - 1000).toISOString(), ws);
    await sweepCredits(db, { graceMinutes: 0 });
    expect((await creditSummary(db, ws)).available).toBe(2000);
    expect(db.raw.prepare("SELECT status, remaining FROM credit_lots WHERE id = ?").get(p.lotId)).toEqual({ status: "active", remaining: 2000 });
    expect(db.raw.prepare("SELECT status, remaining FROM credit_lots WHERE workspace_id = ? AND source = 'trial'").get(ws)).toEqual({ status: "expired", remaining: 0 });
    // Recorded in the ledger, never silently.
    expect(db.raw.prepare("SELECT amount FROM credit_ledger WHERE workspace_id = ? AND type = 'expire'").all(ws)).toEqual([{ amount: -25 }]);
  });
});
