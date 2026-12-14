import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { DEFAULT_CONTACT_EMAIL, getContactEmail, saveContactEmail } from "./contact";

describe("contact email setting", () => {
  it("defaults to hello@uaegtm.com, validates, saves and audits", async () => {
    const db = createTestDb("core");
    expect(await getContactEmail(db)).toBe(DEFAULT_CONTACT_EMAIL);
    expect(DEFAULT_CONTACT_EMAIL).toBe("hello@uaegtm.com");
    expect(await saveContactEmail(db, "not an email", { email: "a@example.com" })).toMatchObject({ ok: false });
    expect(await saveContactEmail(db, "x@send.uaegtm.com", { email: "a@example.com" })).toMatchObject({ ok: false });
    expect(await saveContactEmail(db, " Support@Example.com ", { email: "a@example.com" })).toEqual({ ok: true, email: "support@example.com" });
    expect(await getContactEmail(db)).toBe("support@example.com");
    const log = await db.prepare("SELECT action FROM admin_audit_log WHERE action = 'settings.contact_email_changed'").first();
    expect(log).toBeTruthy();
  });
});
