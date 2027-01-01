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

describe("local business exports (C-163)", () => {
  it("hold every field; email and phone are quoted, charged once and filled in; unticked = free", async () => {
    const { confirmExport, previewExport, startDownload } = await import("@/lib/b2b/exports");
    const d = await setup();
    await saveAccess(d.core, { ...DEFAULT_ACCESS, revealsEnabled: true, exportsEnabled: true, exportRequestsPerMinute: 60, exportsPerUserPerDay: 100 }, ADMIN);
    for (const [k, c] of [["b2b.email_reveal", 1], ["b2b.phone_reveal", 3]] as const)
      await changePrice(d.core, ADMIN, k, { credits: c, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
    const now = new Date().toISOString();
    (d.core as Db & { raw: { prepare(s: string): { run(...a: unknown[]): unknown } } }).raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u2', 'B', 'b@example.com', 1, ?, ?)`).run(now, now);
    const actor = { userId: "u2", email: "b@example.com", emailVerified: true };
    const w = await createWorkspace(d.core, actor, { name: "Beta", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w.ok) throw new Error();
    const ws = w.workspace.id;
    await grant(d.core, { workspaceId: ws, source: "admin_grant", credits: 50, expiresAt: null, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: crypto.randomUUID().replace(/-/g, ""), audit: ADMIN });
    const ed = { core: d.core, b2b: createTestDb("b2b"), local: d.local, identity: d.identity, contactKeys: d.contactKeys, privacy: d.privacy, appEnv: "staging" };
    const { results } = await d.local.prepare("SELECT id, name FROM locations WHERE name IN ('Gym One', 'Yoga House') ORDER BY name").all<{ id: string; name: string }>();
    const sel = { kind: "businesses", refs: results.map((r) => `local:${r.id}`), fields: ["email", "phone"] };
    const p = await previewExport(ed, actor, ws, sel);
    if (!p.ok) throw new Error(p.message);
    expect(p.preview.quote.total).toBe(8); // 2 emails × 1 + 2 phones × 3
    const c = await confirmExport(ed, actor, ws, sel, p.preview.quote.token, crypto.randomUUID().replace(/-/g, ""));
    if (!c.ok) throw new Error(c.message);
    const dl = await startDownload(ed, actor, c.export.id);
    if (!dl.ok) throw new Error(dl.message);
    const lines = (await new Response(dl.stream).text()).replace(/^\uFEFF/, "").trim().split("\r\n");
    const head = lines[0].split(",");
    expect(head).toEqual(expect.arrayContaining(["UAEGTM ID", "Name", "Category", "All Categories", "Full Address", "Average Rating", "Reviews Count", "Hours", "Instagram", "Meta Description", "Place ID", "GMB URL", "Timezone", "UAEGTM category", "Email", "Phone"]));
    const gym = lines.find((l) => l.includes("Gym One"))!.split(",");
    expect(gym[head.indexOf("Email")]).toBe("info@gym-one.example");
    expect(gym[head.indexOf("Phone")]).toBe("+971505550101");
    expect(gym[head.indexOf("Average Rating")]).toBe("4.6");
    expect(gym[head.indexOf("Website")]).toBe("https://gym-one.example");
    // Without contact fields the same export is free and has no contact columns.
    const free = await previewExport(ed, actor, ws, { ...sel, fields: [] });
    if (!free.ok) throw new Error(free.message);
    expect(free.preview.quote.total).toBe(0);
  });
});

describe("custom categories and keywords (C-163)", () => {
  it("a typed category finds businesses in matching categories; one that names none searches names", async () => {
    const d = await setup();
    const { results } = await d.local.prepare("SELECT name, primary_node_id AS n FROM search_local ORDER BY name").all<{ name: string; n: string }>();
    const gymNode = results.find((r) => r.name === "Gym One")!.n;
    const yogaNode = results.find((r) => r.name === "Yoga House")!.n;
    // A small taxonomy: "Gyms and fitness centres" and "Yoga studios".
    const words: Record<string, string[]> = { gyms: [gymNode], fitness: [gymNode], centres: [gymNode], yoga: [yogaNode], studios: [yogaNode] };
    const s = new D1LocalSearch(d.local, (async () => new Set<string>()) as never, async (w: string) => Object.entries(words).filter(([k]) => k.startsWith(w)).flatMap(([, v]) => v));
    const names = async (q: Parameters<typeof s.search>[0]) => (await s.search(q)).items.map((h) => h.name);
    expect(await names({ categoryText: ["fitness"] })).toEqual(["Gym One", "Odd Place", "Quiet Studio"]);
    // Any of several typed categories; every word of one phrase must fit the same category.
    expect(await names({ categoryText: ["fitness", "yoga"] })).toEqual(["Gym One", "Odd Place", "Quiet Studio", "Yoga House"]);
    expect(await names({ categoryText: ["yoga gyms"] })).toEqual([]); // no category has both words: searched as keywords, nothing matches
    // A phrase naming no category searches business names instead.
    expect(await names({ categoryText: ["quiet"] })).toEqual(["Quiet Studio"]);
    // Combined with other filters, and counted the same way.
    expect(await names({ categoryText: ["fitness"], emirates: { in: ["AE-SH"] } })).toEqual(["Quiet Studio"]);
    expect((await s.counts({ categoryText: ["fitness"] }, [])).total.value).toBe(3);
    // Keywords from the sidebar are just more keywords: every one must match.
    expect(await names({ text: "gym one" })).toEqual(["Gym One"]);
  });
});

describe("source read (C-164)", () => {
  it("stores every non-contact column, adds the files' own categories, sets email types, and re-indexes", async () => {
    const { sourceReadBegin, sourceReadStep } = await import("@/lib/normalize/source-read");
    const d = await setup();
    const rd = { core: d.core, local: d.local, identity: d.identity, bucket: d.imp.bucket };
    let cur = await sourceReadBegin(d.core);
    expect(cur.jobs).toEqual([d.imp.jobId]);
    for (let i = 0; i < 10; i++) {
      const r = await sourceReadStep(rd, cur);
      cur = r.cursor;
      if (r.done) break;
    }
    expect(cur.stats).toMatchObject({ rows: 4, matched: 4, notFound: 0 });
    // Columns kept as the file gave them; contact values never.
    const gym = (await d.local.prepare("SELECT l.id, r.columns FROM locations l JOIN location_source_rows r ON r.location_id = l.id WHERE l.name = 'Gym One'").first<{ id: string; columns: string }>())!;
    const cols = new Map(JSON.parse(gym.columns) as [string, string][]);
    expect(cols.get("Place ID")).toBe("SYN-1");
    expect(cols.get("Category")).toBe("Gym");
    expect(gym.columns).not.toMatch(/@|\+971/);
    // Terms an admin already mapped keep that mapping ("Yoga studio" → Yoga); new terms get their own category.
    const yoga = await d.core.prepare("SELECT n.name_en FROM category_mappings m JOIN taxonomy_nodes n ON n.id = m.node_id WHERE m.term_normalized = 'yoga studio'").first<{ name_en: string }>();
    expect(yoga).toEqual({ name_en: "Yoga" });
    const { ensureSourceCategories, industryFor } = await import("@/lib/normalize/source-categories");
    const idx = await ensureSourceCategories(d.core, ["BMW dealer", "bmw  DEALER", "Gym"]);
    const bmw = await d.core.prepare("SELECT n.name_en, n.parent_id, n.kind FROM taxonomy_nodes n WHERE n.id = ?").bind(idx.get("bmw dealer")!.nodeId).first();
    expect(bmw).toEqual({ name_en: "BMW dealer", parent_id: "ind-automotive", kind: "category" });
    expect((await d.core.prepare("SELECT COUNT(*) AS n FROM category_mappings WHERE term_normalized = 'bmw dealer'").first<{ n: number }>())!.n).toBe(1);
    const { isCategoryTerm, retireJunkCategories } = await import("@/lib/normalize/source-categories");
    expect(["Bar & grill", "Handyman/Handywoman/Handyperson", "Vitamin & supplements store", "مطعم"].every(isCategoryTerm)).toBe(true);
    expect(["/help/currency_disclaimer.html", "2ahUKEwin6c2zt7eYAxWaGoYAHcUkHuAQ33IoAXoFCBkQ4gM", "https://x.example", "12345", "a"].some(isCategoryTerm)).toBe(false);
    // Junk never becomes a category; one made before the check is retired with its links.
    const j1 = await ensureSourceCategories(d.core, ["/help/currency_disclaimer.html"]);
    expect(j1.has("/help/currency_disclaimer.html")).toBe(false);
    const at = new Date().toISOString();
    await d.core.prepare("INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, slug, sort_order, created_at, created_by, updated_at, updated_by) VALUES ('src-junk', 'ind-other', 'category', '2ahUKEwin6c2zt7eYAxWaGoY', 'junk-1', 1000, ?, 't', ?, 't')").bind(at, at).run();
    const gymId = (await d.local.prepare("SELECT id FROM locations WHERE name = 'Gym One'").first<{ id: string }>())!.id;
    await d.local.prepare("INSERT INTO location_categories (location_id, node_id, is_primary, source_term) VALUES (?, 'src-junk', 0, 'junk')").bind(gymId).run();
    expect(await retireJunkCategories(d.core, d.local)).toEqual([gymId]);
    expect((await d.local.prepare("SELECT COUNT(*) AS n FROM location_categories WHERE node_id = 'src-junk'").first<{ n: number }>())!.n).toBe(0);
    expect((await d.core.prepare("SELECT status FROM taxonomy_nodes WHERE id = 'src-junk'").first<{ status: string }>())!.status).toBe("inactive");
    expect([industryFor("Used car dealer"), industryFor("Dental clinic"), industryFor("Coffee shop"), industryFor("Law firm"), industryFor("Warehouse"), industryFor("Something odd")]).toEqual(["ind-automotive", "ind-healthcare", "ind-hospitality", "ind-professional", "ind-logistics", "ind-other"]);
    const cats = await d.local.prepare("SELECT l.name, c.is_primary FROM location_categories c JOIN locations l ON l.id = c.location_id ORDER BY l.name").all<{ name: string; is_primary: number }>();
    expect(cats.results.map((r) => r.name)).toEqual(["Gym One", "Odd Place", "Quiet Studio", "Yoga House"]);
    expect(cats.results.every((r) => r.is_primary === 1)).toBe(true);
    // Search: categories and email types (the gym's main email is on a company domain).
    const s = search(d.local);
    const node = (await d.local.prepare("SELECT primary_node_id AS n FROM search_local WHERE name = 'Yoga House'").first<{ n: string }>())!.n;
    expect((await s.search({ categories: { in: [node] } })).items.map((h) => h.name)).toEqual(["Yoga House"]);
    expect((await s.search({ flags: { any: ["email_company"] } })).items.map((h) => h.name)).toEqual(["Gym One", "Yoga House"]);
    expect((await s.search({ flags: { any: ["email_gmail"] } })).items).toEqual([]);
    // Running it again writes nothing new.
    let again = await sourceReadBegin(d.core);
    for (let i = 0; i < 10; i++) {
      const r = await sourceReadStep(rd, again);
      again = r.cursor;
      if (r.done) break;
    }
    expect(again.stats.categoriesCreated).toBe(0);
  });
});
