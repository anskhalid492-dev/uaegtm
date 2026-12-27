import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import {
  DEFAULT_ACCESS,
  gate,
  getAccess,
  PRODUCTION_ACTIVATION_APPROVED,
  saveAccess,
  validateAccess,
} from "./settings";

let db: ReturnType<typeof createTestDb>;
const admin = { email: "admin@example.com", ip: "203.0.113.1" };

beforeEach(() => {
  db = createTestDb("core");
});

describe("reveal and export settings", () => {
  it("default to off and fall back to defaults when the stored value is unreadable", async () => {
    expect(await getAccess(db)).toEqual(DEFAULT_ACCESS);
    expect(DEFAULT_ACCESS.revealsEnabled || DEFAULT_ACCESS.exportsEnabled).toBe(
      false,
    );
    // The table refuses invalid JSON outright; valid JSON with bad values must still fall back to defaults.
    db.raw
      .prepare(
        "INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES ('data_access', ?, 'x', 'x')",
      )
      .run(
        JSON.stringify({ revealsEnabled: "yes", maxExportRecords: 999_999 }),
      );
    expect(await getAccess(db)).toEqual(DEFAULT_ACCESS);
  });

  it("reject out-of-range limits, including exports above the measured 10,000 maximum", () => {
    expect(
      validateAccess({ ...DEFAULT_ACCESS, maxExportRecords: 10_001 }),
    ).toMatch(/10,000/);
    expect(
      validateAccess({ ...DEFAULT_ACCESS, maxBulkRevealRecords: 0 }),
    ).toMatch(/Bulk/);
    expect(
      validateAccess({ ...DEFAULT_ACCESS, revealsEnabled: "yes" }),
    ).toMatch(/Choose/);
    expect(validateAccess({ ...DEFAULT_ACCESS, extra: 1 })).toEqual(
      DEFAULT_ACCESS,
    ); // unknown keys dropped
  });

  it("save audit-logs the before and after values", async () => {
    const r = await saveAccess(
      db,
      { ...DEFAULT_ACCESS, revealsEnabled: true, maxBulkRevealRecords: 50 },
      admin,
    );
    expect(r.ok).toBe(true);
    expect((await getAccess(db)).maxBulkRevealRecords).toBe(50);
    const log = db.raw
      .prepare("SELECT actor, action, detail FROM admin_audit_log")
      .all() as { actor: string; action: string; detail: string }[];
    expect(log).toHaveLength(1);
    expect(log[0].action).toBe("settings.data_access_changed");
    const d = JSON.parse(log[0].detail) as {
      from: { revealsEnabled: boolean };
      to: { revealsEnabled: boolean };
    };
    expect([d.from.revealsEnabled, d.to.revealsEnabled]).toEqual([false, true]);
    expect(
      (
        await saveAccess(
          db,
          { ...DEFAULT_ACCESS, maxExportRecords: 50_000 },
          admin,
        )
      ).ok,
    ).toBe(false);
  });

  it("a saved switch opens production only after approval, and never an unknown environment", () => {
    const on = {
      ...DEFAULT_ACCESS,
      revealsEnabled: true,
      exportsEnabled: true,
    };
    // C-148: production runs once its admin switch is on; an unknown environment never does.
    expect(PRODUCTION_ACTIVATION_APPROVED).toBe(true);
    expect(gate("reveals", on, "production").ok).toBe(true);
    expect(gate("exports", DEFAULT_ACCESS, "production")).toMatchObject({ ok: false, code: "disabled" });
    for (const env of [undefined, "prod", ""]) {
      expect(gate("reveals", on, env)).toMatchObject({ ok: false, code: "production_locked" });
      expect(gate("exports", on, env)).toMatchObject({ ok: false, code: "production_locked" });
    }
    expect(gate("reveals", on, "staging").ok).toBe(true);
    expect(gate("exports", DEFAULT_ACCESS, "staging")).toMatchObject({
      ok: false,
      code: "disabled",
    });
  });
});
