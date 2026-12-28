import { saveLaunchControls } from "@/lib/launch/controls";
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { changePrice } from "@/lib/credits/prices";
import { sweepCredits } from "@/lib/credits/ledger";
import { DEFAULT_TRIAL, saveTrialSettings } from "@/lib/credits/settings";
import { readinessChecks } from "./readiness";
import { loadPrivacyKeys, testPrivacyKeys } from "@/lib/privacy/keys";
import { memoryJournal } from "@/lib/privacy/journal";
import { applySuppression } from "@/lib/privacy/suppression";

const admin = { email: "a@example.com" };
const byKey = (cs: Awaited<ReturnType<typeof readinessChecks>>) => Object.fromEntries(cs.map((c) => [c.key, c]));

describe("launch readiness checks", () => {
  it("a fresh production database passes: sign-in closed, prices disabled test values, trials off, accounts reconciled", async () => {
    const db = createTestDb("core");
    await sweepCredits(db, { graceMinutes: 5 });
    const c = byKey(await readinessChecks(db, "production"));
    expect(c.signin).toMatchObject({ ok: true, detail: expect.stringContaining("Sign-in off") });
    // C-150: a public launch passes; sign-in left on under a pre-launch status doesn't.
    await saveLaunchControls(db, { status: "public", customerSignIn: true, registration: "open", googleSignIn: true, magicLinkSignIn: true, privateBeta: false, maintenance: false }, admin);
    expect(byKey(await readinessChecks(db, "production")).signin.ok).toBe(true);
    await saveLaunchControls(db, { status: "prelaunch", customerSignIn: true, registration: "open", googleSignIn: true, magicLinkSignIn: true, privateBeta: false, maintenance: false }, admin);
    expect(byKey(await readinessChecks(db, "production")).signin.ok).toBe(false);
    expect(c.prices).toMatchObject({ ok: true, detail: "11 actions: 0 enabled, 0 marked as real prices" });
    expect(c.trials).toMatchObject({ ok: true, detail: "Off" });
    expect(c.sweep).toMatchObject({ ok: true });
    expect(c.reconciliation.ok).toBe(true);
  });

  it("flags an enabled test price, trials turned on, and a missing sweep", async () => {
    const db = createTestDb("core");
    await changePrice(db, admin, "b2b.email_reveal", { credits: 2, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "test" });
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true }, admin, "test");
    const c = byKey(await readinessChecks(db, "production"));
    expect(c.prices).toMatchObject({ ok: false, detail: "11 actions: 1 enabled, 0 marked as real prices, 1 enabled test values" });
    expect(c.trials.ok).toBe(false);
    // C-150: an enabled real price is what launch looks like, so it passes.
    await changePrice(db, admin, "b2b.email_reveal", { credits: 1, description: "Launch price", enabled: true, isTest: false, effectiveAt: "", reason: "launch" });
    expect(byKey(await readinessChecks(db, "production")).prices).toMatchObject({ ok: true, detail: "11 actions: 1 enabled, 1 marked as real prices" });
    expect(c.sweep.ok).toBe(false);
  });

  it("reports the privacy key and fails closed when it is missing", async () => {
    const db = createTestDb("core");
    expect(byKey(await readinessChecks(db, "production", new Date(), await loadPrivacyKeys({}))).privacy_keys).toMatchObject({ ok: false, detail: expect.stringContaining("not set") });
    const keys = await testPrivacyKeys();
    await applySuppression({ core: db, keys, journal: memoryJournal() }, { target: { kind: "email", value: "x@example.test" }, effect: "suppress", basis: "opt_out", reason: "Synthetic" }, "t");
    const c = byKey(await readinessChecks(db, "production", new Date(), { ok: true, keys, versions: [1] }));
    expect(c.privacy_keys).toMatchObject({ ok: true });
    expect(c.suppressions.detail).toBe("1 active entries");
    expect(byKey(await readinessChecks(db, "production", new Date(), { ok: true, keys: { ...keys, current: 2 }, versions: [2] })).privacy_keys.ok).toBe(false);
  });
});
