import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { createPack, listPacks, perCredit, setPackPrice, updatePack } from "./packs";

let core: ReturnType<typeof createTestDb>;
const ADMIN = { email: "admin@example.com" };
const audits = (action: string) => (core.raw.prepare("SELECT COUNT(*) AS n FROM admin_audit_log WHERE action = ?").get(action) as { n: number }).n;

beforeEach(() => {
  core = createTestDb("core");
});

describe("pay-as-you-go pack catalog", () => {
  it("ships the founder's packs: three main (Business best value) on sale; six distinct top-ups stored but off until approved", async () => {
    const all = await listPacks(core, { activeOnly: true });
    const main = all.filter((p) => p.catalog === "main").map((p) => [p.name, p.credits, p.price?.amountMinor, p.bestValue]);
    expect(main).toEqual([
      ["Starter", 2000, 9900, false],
      ["Growth", 5000, 24900, false],
      ["Business", 20000, 49900, true],
    ]);
    // No top-up is on sale until the founder approves its price (2026-12-20).
    expect(all.filter((p) => p.catalog === "topup")).toEqual([]);
    const everything = await listPacks(core);
    const topups = everything.filter((p) => p.catalog === "topup");
    expect(topups.filter((p) => ![2000, 5000, 20000].includes(p.credits)).map((p) => [p.credits, p.price?.amountMinor])).toEqual([
      [500, 3500],
      [1000, 5900],
      [3000, 15900],
      [7500, 29900],
      [10000, 34900],
      [15000, 44900],
    ]);
    // The old top-ups that repeated a main package are kept (orders may point at them) but stay off.
    expect(topups.filter((p) => [2000, 5000, 20000].includes(p.credits)).every((p) => !p.active)).toBe(true);
    const mainCredits = new Set(main.map((m) => m[1]));
    expect(topups.filter((p) => !p.active && !mainCredits.has(p.credits)).length).toBe(6);
    expect(all.every((p) => p.price?.currency === "AED")).toBe(true);
    expect(all.some((p) => p.id === "pack_100")).toBe(false);
    expect(perCredit(all.find((p) => p.name === "Business")!)).toBeCloseTo(2.495);
  });

  it("admins create, change and reprice packs; every change is audited; prices are versioned", async () => {
    const c = await createPack(core, ADMIN, { name: "Agency", credits: 50000, catalog: "main", amountMinor: 99900, bestValue: true, reason: "New tier test" });
    if (!c.ok) throw new Error(c.error);
    let packs = await listPacks(core);
    expect(packs.filter((p) => p.catalog === "main" && p.bestValue).map((p) => p.name)).toEqual(["Agency"]); // one best value per group
    expect(await updatePack(core, ADMIN, c.id, { active: false, reason: "Pause" })).toEqual({ ok: true });
    expect((await listPacks(core, { activeOnly: true })).some((p) => p.id === c.id)).toBe(false);
    expect(await setPackPrice(core, ADMIN, "pack_starter", 8900, "Promo test")).toEqual({ ok: true, version: 2 });
    packs = await listPacks(core);
    expect(packs.find((p) => p.id === "pack_starter")?.price).toMatchObject({ version: 2, amountMinor: 8900 });
    // Earlier versions remain (append-only).
    expect((core.raw.prepare("SELECT COUNT(*) AS n FROM billing_prices WHERE pack_id = 'pack_starter'").get() as { n: number }).n).toBe(2);
    expect(audits("billing.pack_created")).toBe(1);
    expect(audits("billing.pack_changed")).toBe(1);
    expect(audits("billing.pack_price_changed")).toBe(1);
  });

  it("refuses bad input", async () => {
    expect(await createPack(core, ADMIN, { name: "x", credits: 10, catalog: "main", amountMinor: 1000, reason: "r1r" })).toMatchObject({ ok: false });
    expect(await createPack(core, ADMIN, { name: "Okay", credits: 0, catalog: "main", amountMinor: 1000, reason: "abc" })).toMatchObject({ ok: false });
    expect(await createPack(core, ADMIN, { name: "Okay", credits: 10, catalog: "monthly", amountMinor: 1000, reason: "abc" })).toMatchObject({ ok: false });
    expect(await setPackPrice(core, ADMIN, "pack_starter", 50, "too cheap")).toMatchObject({ ok: false });
    expect(await setPackPrice(core, ADMIN, "pack_starter", 9900, "")).toMatchObject({ ok: false });
    expect(await updatePack(core, ADMIN, "nope", { active: false, reason: "abc" })).toMatchObject({ ok: false, status: 404 });
    // The database still refuses a live price.
    expect(() => core.raw.prepare("INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, reason, created_by, created_at) VALUES ('x','pack_starter','stripe',9,100,'AED',0,1,'r','a','t')").run()).toThrow();
  });
});
