import { describe, expect, it } from "vitest";
import { createTestDb } from "../db/sqlite-d1.testutil";
import { monthStart, overviewWarnings, readOverview, type Overview } from "./overview";

const NOW = new Date("2026-12-17T10:00:00Z");

describe("monthStart", () => {
  it("is the first instant of the UTC month", () => {
    expect(monthStart(NOW)).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("readOverview", () => {
  it("shows zeros and no warnings on an empty database", async () => {
    const db = createTestDb();
    const o = await readOverview(db, NOW);
    expect(o).toEqual({
      customers: 0,
      workspaces: { active: 0, suspended: 0 },
      members: 0,
      sources: { pending: 0, approved: 0, restricted: 0, publishable: 0 },
      credits: { outstanding: 0, held: 0, grantedThisMonth: 0, usedThisMonth: 0 },
      workspacesFlagged: { spendingBlocked: 0, review: 0 },
      billing: { pendingOrders: 0, failedEvents: 0, openReviews: 0, openDisputes: 0 },
      imports: { running: 0, failed: 0 },
      backups: { lastSucceededAt: null, failedLast7Days: 0 },
    });
    expect(overviewWarnings({ overview: o, privacyKeyOk: true, failedSafeguards: 0, now: NOW })).toEqual([]);
  });

  it("matches direct queries on synthetic rows", async () => {
    const db = createTestDb();
    const r = db.raw;
    const at = "2026-12-10T00:00:00.000Z";
    r.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES
      ('u1','A','a@example.com',1,'${at}','${at}'), ('u2','B','b@example.com',1,'${at}','${at}')`);
    r.exec(`INSERT INTO workspaces (id, name, slug, status, created_by, created_at, updated_at) VALUES
      ('w1','One','one','active','u1','${at}','${at}'), ('w2','Two','two','suspended','u2','${at}','${at}'), ('w3','Gone','gone','deleted','u2','${at}','${at}')`);
    r.exec(`INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES
      ('w1','u1','owner','${at}'), ('w2','u2','owner','${at}'), ('w2','u1','member','${at}'), ('w3','u2','owner','${at}')`);
    r.exec(`INSERT INTO backup_runs (id, database, trigger, status, started_at, finished_at, created_by) VALUES
      ('b1','core','scheduled','succeeded','2026-12-01T22:00:00Z','2026-12-01T22:05:00Z','system'),
      ('b2','b2b','manual','failed','2026-12-15T10:00:00Z',NULL,'system'),
      ('b3','local','manual','failed','2026-11-01T10:00:00Z',NULL,'system')`);

    const o = await readOverview(db, NOW);
    const q = (sql: string) => Number((r.prepare(sql).get() as { n: number | null }).n ?? 0);
    expect(o.customers).toBe(q(`SELECT COUNT(*) AS n FROM "user"`));
    expect(o.workspaces).toEqual({ active: 1, suspended: 1 });
    expect(o.members).toBe(3);
    expect(o.backups).toEqual({ lastSucceededAt: "2026-12-01T22:05:00Z", failedLast7Days: 1 });
    const warnings = overviewWarnings({ overview: o, privacyKeyOk: true, failedSafeguards: 0, now: NOW });
    expect(warnings.map((w) => w.id)).toEqual(["backups-failed"]);
  });
});

describe("overviewWarnings", () => {
  const base: Overview = {
    customers: 0,
    workspaces: { active: 0, suspended: 0 },
    members: 0,
    sources: { pending: 0, approved: 0, restricted: 0, publishable: 0 },
    credits: { outstanding: 0, held: 0, grantedThisMonth: 0, usedThisMonth: 0 },
    workspacesFlagged: { spendingBlocked: 0, review: 0 },
    billing: { pendingOrders: 0, failedEvents: 0, openReviews: 0, openDisputes: 0 },
    imports: { running: 0, failed: 0 },
    backups: { lastSucceededAt: null, failedLast7Days: 0 },
  };

  it("raises one warning per real condition", () => {
    const o: Overview = {
      ...base,
      billing: { pendingOrders: 3, failedEvents: 2, openReviews: 1, openDisputes: 1 },
      imports: { running: 1, failed: 1 },
      workspacesFlagged: { spendingBlocked: 1, review: 2 },
      backups: { lastSucceededAt: "2026-10-01T00:00:00Z", failedLast7Days: 0 },
    };
    const w = overviewWarnings({ overview: o, privacyKeyOk: false, failedSafeguards: 2, now: NOW });
    expect(w.map((x) => x.id)).toEqual([
      "privacy-key",
      "safeguards",
      "billing-reviews",
      "billing-events",
      "billing-disputes",
      "imports-failed",
      "backups-stale",
      "spending-blocked",
      "credit-review",
    ]);
    expect(w.find((x) => x.id === "billing-reviews")!.title).toBe("1 billing review is waiting for a decision");
    expect(w.find((x) => x.id === "credit-review")!.title).toBe("2 workspaces are flagged for credit review");
  });

  it("doesn't call pending orders or running imports a problem", () => {
    const o: Overview = { ...base, billing: { ...base.billing, pendingOrders: 5 }, imports: { running: 3, failed: 0 } };
    expect(overviewWarnings({ overview: o, privacyKeyOk: true, failedSafeguards: 0, now: NOW })).toEqual([]);
  });
});
