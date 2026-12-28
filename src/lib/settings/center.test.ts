import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createTestDb } from "../db/sqlite-d1.testutil";
import { readSettingsCenter, SECTIONS, settingsHistory, sourceCounts } from "./center";

const SECRET = "sk_test_DO_NOT_SHOW_123456789";
const env = {
  APP_ENV: "staging",
  ADMIN_AUTH_MODE: "access",
  ADMIN_EMAILS: "a@example.com, b@example.com",
  RESEND_API_KEY: SECRET,
  STRIPE_SECRET_KEY: SECRET,
  CF_API_TOKEN: SECRET,
  PRIVACY_HASH_KEY_1: SECRET,
  TURNSTILE_SECRET_KEY: SECRET,
  TURNSTILE_SITE_KEY: "site",
  DB: {},
};

describe("General settings centre", () => {
  it("has every section, in order, with real values", async () => {
    const c = await readSettingsCenter(createTestDb(), env, "staging");
    expect(c.sections.map((s) => s.id)).toEqual(SECTIONS.map(([id]) => id));
    const all = c.sections.flatMap((s) => s.groups.flatMap((g) => g.items));
    expect(all.find((i) => i.label === "Support and privacy contact")).toMatchObject({ value: "hello@uaegtm.com", source: "here" });
    expect(all.find((i) => i.label === "Administrators")).toMatchObject({ value: "2 allowed emails" });
    expect(all.find((i) => i.label === "Customer sign-in")?.value).toBe("On"); // staging default
    expect(all.find((i) => i.label === "Contact reveals")?.value).toBe("Off");
  });

  it("never returns a secret's value, only whether it is set", async () => {
    const c = await readSettingsCenter(createTestDb(), env, "staging");
    expect(JSON.stringify(c)).not.toContain(SECRET);
    const all = c.sections.flatMap((s) => s.groups.flatMap((g) => g.items));
    expect(all.find((i) => i.label === "Connection")?.value).toBe("API key set");
    const empty = await readSettingsCenter(createTestDb(), { APP_ENV: "staging" }, "staging");
    expect(empty.warnings.map((w) => w.text)).toEqual(expect.arrayContaining([expect.stringContaining("suppression hashing key"), expect.stringContaining("Resend")]));
  });

  it("links only to admin pages that exist, and settings without a backend are marked unavailable", async () => {
    const c = await readSettingsCenter(createTestDb(), env, "staging");
    for (const s of c.sections)
      for (const g of s.groups)
        for (const i of g.items) {
          if (i.source === "page") expect(i.href, i.label).toBeTruthy();
          if (i.source === "none") expect(i.value, i.label).toMatch(/^Not (available|set|configurable)/);
          if (i.href) {
            const path = i.href.split("?")[0].replace(/^\/admin\/?/, "");
            const base = join(__dirname, "../../app/admin/(panel)", path);
            const ok = existsSync(join(base, "page.tsx")) || (path.startsWith("settings/") && SECTIONS.some(([id]) => `settings/${id}` === path));
            expect(ok, i.href).toBe(true);
          }
        }
    expect(sourceCounts(c.sections).none).toBeGreaterThan(0);
  });

  it("lists settings changes from the audit log only", async () => {
    const db = createTestDb();
    db.raw.exec(`INSERT INTO admin_audit_log (at, actor, action) VALUES ('2026-12-20T00:00:00Z','a@example.com','launch.controls_changed'), ('2026-12-21T00:00:00Z','a@example.com','blog.article_published')`);
    const h = await settingsHistory(db);
    expect(h.map((r) => r.action)).toEqual(["launch.controls_changed"]);
  });
});
