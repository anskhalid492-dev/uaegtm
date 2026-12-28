import { describe, expect, it } from "vitest";
import { createTestDb } from "../db/sqlite-d1.testutil";
import { acceptedFromSignUp, hasAccepted, recordAcceptance, TERMS_VERSION } from "./acceptance";

describe("terms acceptance", () => {
  it("records once per person and version, and is append-only", async () => {
    const db = createTestDb();
    db.raw.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u1','A','a@example.com',1,'2026-12-01T00:00:00Z','2026-12-01T00:00:00Z')`);
    expect(await hasAccepted(db, "u1")).toBe(false);
    await recordAcceptance(db, "u1", "sign_up", new Date("2026-12-28T10:00:00Z"));
    await recordAcceptance(db, "u1", "onboarding", new Date("2026-12-28T11:00:00Z"));
    expect(await hasAccepted(db, "u1")).toBe(true);
    expect(await hasAccepted(db, "u1", "2099-01-01")).toBe(false); // a new text needs a new acceptance
    expect(await db.prepare("SELECT method, accepted_at FROM terms_acceptances").all()).toMatchObject({ results: [{ method: "sign_up", accepted_at: "2026-12-28T10:00:00.000Z" }] });
    expect(() => db.raw.exec("UPDATE terms_acceptances SET method = 'onboarding'")).toThrow(/append-only/);
  });

  it("takes the sign-up version only when it is exactly the current one", () => {
    expect(acceptedFromSignUp(TERMS_VERSION)).toBe(true);
    expect(acceptedFromSignUp(["x", TERMS_VERSION])).toBe(true);
    expect(acceptedFromSignUp("2020-01-01")).toBe(false);
    expect(acceptedFromSignUp(undefined)).toBe(false);
  });
});
