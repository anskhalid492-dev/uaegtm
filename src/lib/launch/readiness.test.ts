import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { changePrice } from "@/lib/credits/prices";
import { sweepCredits } from "@/lib/credits/ledger";
import { DEFAULT_TRIAL, saveTrialSettings } from "@/lib/credits/settings";
import { readinessChecks } from "./readiness";

const admin = { email: "a@example.com" };
const byKey = (cs: Awaited<ReturnType<typeof readinessChecks>>) => Object.fromEntries(cs.map((c) => [c.key, c]));

describe("launch readiness checks", () => {
  it("a fresh production database passes: sign-in closed, prices disabled test values, trials off, accounts reconciled", async () => {
    const db = createTestDb("core");
    await sweepCredits(db, { graceMinutes: 5 });
    const c = byKey(await readinessChecks(db, "production"));
    expect(c.signin).toMatchObject({ ok: true, detail: expect.stringContaining("Sign-in off") });
    expect(c.prices).toMatchObject({ ok: true, detail: "11 actions: 0 enabled, 0 marked as real prices" });
    expect(c.trials).toMatchObject({ ok: true, detail: "Off" });
    expect(c.sweep).toMatchObject({ ok: true });
    expect(c.reconciliation.ok).toBe(true);
  });

  it("flags an enabled or real price, trials turned on, and a missing sweep", async () => {
    const db = createTestDb("core");
    await changePrice(db, admin, "b2b.email_reveal", { credits: 2, description: "Real price", enabled: true, isTest: false, effectiveAt: "", reason: "test" });
    await saveTrialSettings(db, { ...DEFAULT_TRIAL, enabled: true }, admin, "test");
    const c = byKey(await readinessChecks(db, "production"));
    expect(c.prices).toMatchObject({ ok: false, detail: "11 actions: 1 enabled, 1 marked as real prices" });
    expect(c.trials.ok).toBe(false);
    expect(c.sweep.ok).toBe(false);
  });
});
