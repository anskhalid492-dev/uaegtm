import { describe, expect, it } from "vitest";
import { createTestDb } from "../db/sqlite-d1.testutil";
import { dayRange, parseRange, readTrends, total, uaeDay } from "./trends";

const NOW = new Date("2026-12-17T21:30:00Z"); // 01:30 on 18 December in the UAE

describe("dashboard trends", () => {
  it("uses UAE calendar days", () => {
    expect(uaeDay(NOW)).toBe("2026-12-18");
    expect(dayRange(NOW, 3)).toEqual(["2026-12-16", "2026-12-17", "2026-12-18"]);
  });

  it("accepts only the offered ranges", () => {
    expect(parseRange("7")).toBe(7);
    expect(parseRange("90")).toBe(90);
    expect(parseRange("365")).toBe(30);
    expect(parseRange(undefined)).toBe(30);
  });

  it("is all zeros on an empty database (never estimated)", async () => {
    const t = await readTrends(createTestDb(), NOW, 7);
    expect(t.workspacesCreated).toHaveLength(7);
    expect(total(t.workspacesCreated) + total(t.creditsUsed) + total(t.importsStarted) + total(t.ordersCreated)).toBe(0);
  });

  it("counts rows on the UAE day they happened and ignores older rows", async () => {
    const db = createTestDb();
    // 20:30 UTC on 17 Dec is 00:30 on 18 Dec in the UAE; 2 Dec is outside a 7-day range.
    db.raw.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u1','A','a@example.com',1,'2026-12-01T00:00:00Z','2026-12-01T00:00:00Z')`);
    db.raw.exec(`INSERT INTO workspaces (id, name, slug, status, created_by, created_at, updated_at) VALUES
      ('w1','One','one','active','u1','2026-12-17T20:30:00.000Z','2026-12-17T20:30:00.000Z'),
      ('w2','Two','two','active','u1','2026-12-17T10:00:00.000Z','2026-12-17T10:00:00.000Z'),
      ('w3','Old','old','active','u1','2026-12-02T10:00:00.000Z','2026-12-02T10:00:00.000Z')`);
    const t = await readTrends(db, NOW, 7);
    expect(t.workspacesCreated.slice(-2)).toEqual([
      { day: "2026-12-17", value: 1 },
      { day: "2026-12-18", value: 1 },
    ]);
    expect(total(t.workspacesCreated)).toBe(2);
  });
});
