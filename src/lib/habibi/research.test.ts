import { beforeEach, describe, expect, it } from "vitest";
import { mockAiFetch } from "@/lib/ai/mock";
import type { Fetcher } from "@/lib/ai/providers";
import { changeAi } from "@/lib/ai/settings";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Vocabulary } from "./interpret";
import { parseResearchRequest, planSearches, runResearch, validateResearch, type Report } from "./research";
import { deleteResearch, getResearch, listResearch, saveProfile, saveResearch } from "./research-store";
import { interpret, resetHabibiMemory, uaeDay, type CounterKv } from "./service";

const vocab: Vocabulary = {
  emirates: [{ id: "AE-DU", label: "Dubai" }, { id: "AE-SH", label: "Sharjah" }],
  industries: ["food & beverages", "retail"],
  categories: [{ id: "cat_restaurant", label: "Restaurants" }, { id: "cat_cafe", label: "Cafés" }],
};
const memKv = (): CounterKv & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, get: async (k) => data.get(k) ?? null, put: async (k, v) => void data.set(k, v) };
};
const env = { AI_CONFIG_KEY_1: btoa(String.fromCharCode(...new Uint8Array(32).fill(3))) };
const admin = { email: "a@example.com" };
async function ready() {
  const db = createTestDb();
  await changeAi(db, env, admin, { action: "set_key", provider: "openai", apiKey: "sk-test-0123456789abcdefghijklmnop" });
  await changeAi(db, env, admin, { action: "provider", provider: "openai", enabled: true, model: "mock-gpt" });
  await changeAi(db, env, admin, { action: "activate", provider: "openai" });
  return db;
}
const deps = (db: ReturnType<typeof createTestDb>, kv = memKv(), fetcher: Fetcher = mockAiFetch) => ({ core: db, env, kv, userId: "u_1", vocabulary: async () => vocab, fetcher });
const req = (message: string) => ({ workspaceId: "ws_1", message, turns: [] });

describe("research validation: only what the searches accept", () => {
  it("keeps real categories, turns unknown ones into keyword searches and drops invented values", () => {
    const r = validateResearch(
      {
        kind: "report", question: "", product: "POS software", purpose: "Payments",
        audiences: [
          { name: "Restaurants", why: "May take card payments.", category: "cat_restaurant", industry: "food & beverages", keywords: "restaurant" },
          { name: "Bakeries", why: "Could use a till.", category: "cat_bakery_invented", industry: "martian mining", keywords: "bakery <script>" },
          { name: "Restaurants", why: "duplicate", category: "cat_restaurant", industry: "", keywords: "x" },
        ],
        emirates: ["AE-DU", "Mars"], characteristics: ["Takes payments in store"],
        roles: [{ title: "Owner", why: "Decides.", seniority: ["owner", "emperor"], function: "telepathy" }],
        next_steps: ["Build the audience"], unsupported: ["budget"],
      },
      vocab,
    );
    expect(r?.kind).toBe("report");
    const rep = (r as { report: Report }).report;
    expect(rep.audiences).toEqual([
      { name: "Restaurants", why: "May take card payments.", category: "cat_restaurant", categoryLabel: "Restaurants", industry: "food & beverages", keywords: "restaurant" },
      { name: "Bakeries", why: "Could use a till.", category: null, categoryLabel: null, industry: null, keywords: "bakery script" },
    ]);
    expect(rep.emirates).toEqual(["AE-DU"]);
    expect(rep.roles).toEqual([{ title: "Owner", why: "Decides.", seniority: ["owner"], function: null }]);
    expect(rep.unsupported).toEqual(["budget"]);
  });
  it("passes clarifications and refusals through, and rejects empty reports", () => {
    expect(validateResearch({ kind: "clarify", question: "What do you sell?" }, vocab)).toEqual({ kind: "clarify", question: "What do you sell?" });
    expect(validateResearch({ kind: "unsupported", question: "" }, vocab)?.kind).toBe("unsupported");
    expect(validateResearch({ kind: "report", audiences: [] }, vocab)).toBeNull();
    expect(validateResearch("nope", vocab)).toBeNull();
  });
  it("converts selections into real searches: categories together, keywords apart, roles as People searches", () => {
    const a = (name: string, category: string | null, industry: string | null, keywords: string) => ({ name, why: "", category, categoryLabel: category ? name : null, industry, keywords });
    const plans = planSearches({ audiences: [a("Restaurants", "cat_restaurant", "food & beverages", "restaurant"), a("Cafés", "cat_cafe", null, "cafe"), a("Bakeries", null, null, "bakery")], emirates: ["AE-DU"], roles: [{ title: "Owner", why: "", seniority: ["owner"], function: null }] });
    expect(plans.map((p) => [p.path, Object.fromEntries(new URLSearchParams(p.params)), p.basis])).toEqual([
      ["/app/search", { category: "cat_restaurant,cat_cafe", emirate: "AE-DU" }, "category"],
      ["/app/search", { q: "bakery", emirate: "AE-DU" }, "keywords"],
      ["/app/companies", { industry: "food & beverages", emirate: "AE-DU" }, "industry"],
      ["/app/people", { title: "owner", emirate: "AE-DU", seniority: "owner", industry: "food & beverages" }, "role"],
    ]);
    expect(plans[1].label).toContain("keyword match");
  });
  it("bounds the request", () => {
    expect(parseResearchRequest({ workspaceId: "w", message: "x".repeat(601) })).toBeNull();
    expect(parseResearchRequest({ workspaceId: "w", message: "  I sell   POS  " })).toEqual({ workspaceId: "w", message: "I sell POS", turns: [] });
  });
});

describe("research service (mock provider, no paid calls)", () => {
  beforeEach(() => resetHabibiMemory());
  it("is off until Habibi is configured", async () => {
    expect(await runResearch(req("I sell POS software"), deps(createTestDb()))).toMatchObject({ ok: false, status: 503, error: "not_configured" });
  });
  it("answers a commercial scenario with supported filters only", async () => {
    const r = await runResearch(req("I sell POS software in Dubai"), deps(await ready()));
    expect(r.ok && r.answer.kind).toBe("report");
    const rep = (r as { ok: true; answer: { report: Report } }).answer.report;
    expect(rep.emirates).toEqual(["AE-DU"]);
    expect(rep.audiences.find((a) => a.name === "Restaurants")?.category).toBe("cat_restaurant");
    expect(rep.audiences.find((a) => a.name === "Bakeries")).toMatchObject({ category: null, keywords: "bakery" }); // invented category → keywords
    expect(rep.roles[0].seniority).toEqual(["owner"]);
  });
  it("asks when the request is ambiguous and declines what it isn't for", async () => {
    const db = await ready();
    expect(await runResearch(req("hello"), deps(db))).toMatchObject({ ok: true, answer: { kind: "clarify" } });
    expect(await runResearch(req("tell me a joke please"), deps(db))).toMatchObject({ ok: true, answer: { kind: "unsupported" } });
  });
  it("reports AI failures plainly", async () => {
    const db = await ready();
    expect(await runResearch(req("POS software [garbage]"), deps(db))).toMatchObject({ ok: false, status: 422, error: "malformed" });
    expect(await runResearch(req("POS software [timeout]"), { ...deps(db), timeoutMs: 50 })).toMatchObject({ ok: false, error: "timeout" });
    const down: Fetcher = async () => new Response("{}", { status: 500 });
    expect(await runResearch(req("POS software"), deps(db, memKv(), down))).toMatchObject({ ok: false, status: 503, error: "unavailable" });
  });
  it("shares Habibi's daily limits with the filter assistant", async () => {
    const db = await ready();
    const kv = memKv();
    kv.data.set(`habibi:u:u_1:${uaeDay()}`, "999");
    expect(await runResearch(req("I sell POS software"), deps(db, kv))).toMatchObject({ ok: false, status: 429, error: "limit_user" });
    kv.data.clear();
    await runResearch(req("I sell POS software"), deps(db, kv));
    expect(kv.data.get(`habibi:u:u_1:${uaeDay()}`)).toBe("1");
    await interpret({ workspaceId: "ws_1", message: "Find CEOs in Dubai", product: null, params: "", turns: [], selected: [] }, { ...deps(db, kv), vocabulary: async () => vocab });
    expect(kv.data.get(`habibi:u:u_1:${uaeDay()}`)).toBe("2");
  });
});

describe("saved research: private to its author, separate from lists", () => {
  it("saves, reopens, stores a profile and keeps workspaces and people apart", async () => {
    const db = createTestDb();
    const at = new Date().toISOString();
    await db.prepare("INSERT INTO workspaces (id, name, slug, created_by, created_at, updated_at) VALUES ('ws_1', 'One', 'one', 'u_1', ?, ?), ('ws_2', 'Two', 'two', 'u_2', ?, ?)").bind(at, at, at, at).run();
    const report = (validateResearch({ kind: "report", product: "POS software", purpose: "", audiences: [{ name: "Restaurants", why: "", category: "cat_restaurant", industry: "", keywords: "restaurant" }, { name: "Bakeries", why: "", category: "", industry: "", keywords: "bakery" }], emirates: ["AE-DU"], characteristics: [], roles: [], next_steps: [], unsupported: [] }, vocab) as { report: Report }).report;
    const s = await saveResearch(db, vocab, "ws_1", "u_1", { prompt: "I sell POS software", report });
    expect(s.ok).toBe(true);
    const id = (s as { id: string }).id;
    // A tampered report is re-validated before it's stored: the invented category is dropped.
    const t = await saveResearch(db, vocab, "ws_1", "u_1", { id, prompt: "I sell POS", report: { ...report, audiences: [{ ...report.audiences[0], category: "cat_fake" }] } });
    expect(t.ok).toBe(true);
    expect((await getResearch(db, "ws_1", "u_1", id))?.report.audiences[0]).toMatchObject({ category: null, keywords: "restaurant" });
    expect(await getResearch(db, "ws_2", "u_1", id)).toBeNull();
    expect(await getResearch(db, "ws_1", "u_2", id)).toBeNull();
    expect(await listResearch(db, "ws_1", "u_2")).toEqual([]);
    expect(await deleteResearch(db, "ws_1", "u_2", id)).toMatchObject({ ok: false, status: 404 });
    // Profile: only audiences from the saved report; edited keywords re-cleaned.
    await saveResearch(db, vocab, "ws_1", "u_1", { id, prompt: "I sell POS software", report });
    expect(await saveProfile(db, vocab, "ws_1", "u_1", id, { audiences: [{ name: "Bakeries", keywords: "bakery =cmd" }, { name: "Invented" }], emirates: ["AE-SH", "Mars"], roles: [] })).toEqual({ ok: true });
    const p = (await getResearch(db, "ws_1", "u_1", id))!.profile!;
    expect(p).toEqual({ audiences: [expect.objectContaining({ name: "Bakeries", keywords: "bakery cmd" })], emirates: ["AE-SH"], roles: [] });
    expect(await saveProfile(db, vocab, "ws_1", "u_1", id, { audiences: [], emirates: [] })).toMatchObject({ ok: false, status: 400 });
    expect(await db.prepare("SELECT COUNT(*) AS n FROM list_items").first<{ n: number }>()).toEqual({ n: 0 });
    expect(await deleteResearch(db, "ws_1", "u_1", id)).toEqual({ ok: true });
  });
});
