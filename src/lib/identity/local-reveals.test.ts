// Local business ratings/reviews (C-93) and email/phone reveals (founder, 2026-12-20), on synthetic data:
// normalised, published as a staging preview, searched and revealed through the same services as B2B.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { normalizeChunk, startNormalize } from "@/lib/normalize/batch";
import { publicationReadiness, publishBatch } from "@/lib/normalize/publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { applySuppression } from "@/lib/privacy/suppression";
import { D1LocalSearch } from "@/lib/search/d1-local";
import { confirmReveal, contactFieldViews, previewReveal, type RevealDeps } from "@/lib/b2b/reveals";
import { DEFAULT_ACCESS, saveAccess } from "@/lib/access/settings";
import { grant } from "@/lib/credits/ledger";
import { changePrice } from "@/lib/credits/prices";
import { createWorkspace } from "@/lib/workspaces/service";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "./crypto";

const CSV = [
  "Name,Category,Emirate,Area,Phone,Email,Website,Place ID,Average Rating,Reviews Count",
  "Gym One,Gym,Dubai,Al Barsha,+971505550101,info@gym-one.example,https://gym-one.example,SYN-1,4.6,120",
  "Yoga House,Yoga studio,Dubai,Al Barsha,+971505550102,hello@yoga.example,,SYN-3,3.8,45",
  "Quiet Studio,Gym,Sharjah,Al Nahda,+97165550103,,,SYN-4,,",
  "Odd Place,Gym,Ajman,,,,,SYN-5,seven,many",
].join("\n");
const ADMIN = { email: "admin@example.com" };

async function setup() {
  const imp = await importCsvForTest(CSV);
  const identity = createTestDb("identity");
  const contactKeys = await testContactKeys();
  const deps = { core: imp.core, local: imp.intake, identity, contactKeys, privacy: imp.privacy, history: memoryHistory(), actor: "t" };
  const s = await startNormalize(deps, imp.jobId, "t");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 20; i++) if ((await normalizeChunk(deps, s.batchId)).done) break;
  const ready = await publicationReadiness({ ...deps, appEnv: "staging" }, s.batchId);
  expect(await publishBatch(deps, s.batchId, "t", ready)).toMatchObject({ ok: true });
  return { ...deps, imp };
}
const search = (local: Db) => new D1LocalSearch(local, (async () => new Set<string>()) as never);

describe("ratings and review counts (C-93)", () => {
  it("are kept as the source states them, never guessed, and can be filtered as minimums", async () => {
    const d = await setup();
    const { results } = await d.local.prepare("SELECT name, rating, reviews_count FROM locations ORDER BY name").all<{ name: string; rating: number | null; reviews_count: number | null }>();
    expect(results).toEqual([
      { name: "Gym One", rating: 4.6, reviews_count: 120 },
      { name: "Odd Place", rating: null, reviews_count: null },
      { name: "Quiet Studio", rating: null, reviews_count: null },
      { name: "Yoga House", rating: 3.8, reviews_count: 45 },
    ]);
    const s = search(d.local);
    expect((await s.search({ ratingMin: 4 })).items.map((h) => h.name)).toEqual(["Gym One"]);
    expect((await s.search({ reviewsMin: 50 })).items.map((h) => [h.name, h.rating, h.reviews])).toEqual([["Gym One", 4.6, 120]]);
    expect((await s.search({ ratingMin: 3.5, reviewsMin: 10 })).items.map((h) => h.name)).toEqual(["Gym One", "Yoga House"]);
    // The business's own website is returned with the hit; contact values never are.
    const gym = (await s.search({ ratingMin: 4 })).items[0];
    expect(gym.website).toBe("https://gym-one.example");
    expect(JSON.stringify(await s.search({}))).not.toMatch(/@|\+971/);
  });
});

describe("local sorts (C-71 bounded)", () => {
  it("best match, highest rated and most reviews, with paging; refused above the limit", async () => {
    const d = await setup();
    const s = search(d.local);
    const names = async (q: Parameters<typeof s.search>[0]) => (await s.search(q)).items.map((h) => h.name);
    // Unknown ratings and review counts sort last; ties break on name.
    expect(await names({ sort: "rating_desc" })).toEqual(["Gym One", "Yoga House", "Odd Place", "Quiet Studio"]);
    expect(await names({ sort: "reviews_desc" })).toEqual(["Gym One", "Yoga House", "Odd Place", "Quiet Studio"]);
    // Best match: names that start with the words before businesses that only match by category.
    const node = (await d.local.prepare("SELECT primary_node_id AS n FROM search_local WHERE name = 'Gym One'").first<{ n: string }>())!.n;
    const withCategories = new D1LocalSearch(d.local, (async () => new Set<string>()) as never, async (w: string) => (w === "gym" ? [node] : []));
    expect((await withCategories.search({ text: "gym", sort: "relevance" })).items.map((h) => h.name)).toEqual(["Gym One", "Odd Place", "Quiet Studio"]);
    expect(await names({ text: "yoga house", sort: "relevance" })).toEqual(["Yoga House"]);
    // Without keywords, best match is name order.
    expect(await names({ sort: "relevance" })).toEqual(await names({}));
    // Paging continues in the same order with no repeats.
    const p1 = await s.search({ sort: "rating_desc", limit: 2 });
    const p2 = await s.search({ sort: "rating_desc", limit: 2, cursor: p1.nextCursor! });
    expect([...p1.items, ...p2.items].map((h) => h.name)).toEqual(["Gym One", "Yoga House", "Odd Place", "Quiet Studio"]);
    expect(p2.nextCursor).toBeNull();
    // Unknown sorts are rejected; too many matches are refused, never sorted partially.
    await expect(s.search({ sort: "nope" })).rejects.toThrow(/Unknown sort/);
    const small = new D1LocalSearch(d.local, (async () => new Set<string>()) as never, undefined, { limits: { resultsWindow: 3 } });
    await expect(small.search({ sort: "rating_desc" })).rejects.toThrow(/works when a search has/);
  });
});

describe("local business reveals", () => {
  it("quote first, charge once, then the value; masked before; suppressed values never", async () => {
    const d = await setup();
    await saveAccess(d.core, { ...DEFAULT_ACCESS, revealsEnabled: true }, ADMIN);
    for (const [k, c] of [["b2b.email_reveal", 1], ["b2b.phone_reveal", 3]] as const)
      await changePrice(d.core, ADMIN, k, { credits: c, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
    const now = new Date().toISOString();
    (d.core as Db & { raw: { prepare(s: string): { run(...a: unknown[]): unknown } } }).raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u1', 'A', 'a@example.com', 1, ?, ?)`).run(now, now);
    const w = await createWorkspace(d.core, { userId: "u1", email: "a@example.com", emailVerified: true }, { name: "Alpha", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w.ok) throw new Error();
    const ws = w.workspace.id;
    await grant(d.core, { workspaceId: ws, source: "admin_grant", credits: 50, expiresAt: null, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: crypto.randomUUID().replace(/-/g, ""), audit: ADMIN });
    const rd: RevealDeps = { core: d.core, b2b: createTestDb("b2b"), local: d.local, identity: d.identity, contactKeys: d.contactKeys, privacy: d.privacy, appEnv: "staging" };
    const gym = (await d.local.prepare("SELECT id FROM locations WHERE name = 'Gym One'").first<{ id: string }>())!;
    const ref = `local:${gym.id}`;
    // Masked before any reveal.
    const before = await contactFieldViews(rd, ws, ref);
    expect(before.map((v) => [v.field, v.state])).toEqual([["email", "locked"], ["phone", "locked"]]);
    expect(JSON.stringify(before)).not.toContain("info@gym-one.example");
    const p = await previewReveal(rd, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    expect(p.preview.quote.total).toBe(1);
    const key = crypto.randomUUID().replace(/-/g, "");
    expect(await confirmReveal(rd, ws, "u1", { refs: [ref], fields: ["email"] }, p.preview.quote.token, key)).toMatchObject({ ok: true, charged: 1 });
    // A repeat never charges again.
    await confirmReveal(rd, ws, "u1", { refs: [ref], fields: ["email"] }, p.preview.quote.token, key);
    expect((await d.core.prepare("SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ?").bind(ws).first<{ n: number }>())!.n).toBe(49);
    const after = await contactFieldViews(rd, ws, ref);
    expect(after.find((v) => v.field === "email")).toEqual({ field: "email", state: "unlocked", value: "info@gym-one.example", verification: "unverified" });
    expect(after.find((v) => v.field === "phone")?.state).toBe("locked");
    // A removal hides the value again; nothing new can be charged for it.
    await applySuppression(d.privacy, { target: { kind: "email", value: "info@gym-one.example" }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    expect((await contactFieldViews(rd, ws, ref)).some((v) => v.field === "email")).toBe(false);
  });
});

describe("migration local/0012 backfill", () => {
  it("restores ratings and review counts of already-normalised businesses from their staged records", async () => {
    const d = await setup();
    await d.local.prepare("UPDATE locations SET rating = NULL, reviews_count = NULL").run();
    await d.local.prepare("UPDATE search_local SET rating = NULL, reviews = NULL").run();
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("migrations/local/0012_ratings_reviews.sql", "utf8");
    const updates = sql.slice(sql.indexOf("UPDATE locations SET"));
    for (const stmt of updates.split(/;\s*\n/).map((x) => x.trim()).filter(Boolean)) await d.local.prepare(stmt).run();
    const { results } = await d.local.prepare("SELECT l.name, l.rating, l.reviews_count, s.rating AS sr, s.reviews AS sv FROM locations l JOIN search_local s ON s.location_id = l.id ORDER BY l.name").all();
    expect(results).toEqual([
      { name: "Gym One", rating: 4.6, reviews_count: 120, sr: 4.6, sv: 120 },
      { name: "Odd Place", rating: null, reviews_count: null, sr: null, sv: null },
      { name: "Quiet Studio", rating: null, reviews_count: null, sr: null, sv: null },
      { name: "Yoga House", rating: 3.8, reviews_count: 45, sr: 3.8, sv: 45 },
    ]);
  });
});
