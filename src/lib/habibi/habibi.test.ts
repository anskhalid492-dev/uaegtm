import { beforeEach, describe, expect, it } from "vitest";
import { mockAiFetch } from "@/lib/ai/mock";
import { callJson, testConnection, type Fetcher } from "@/lib/ai/providers";
import { changeAi } from "@/lib/ai/settings";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { currentParams, responseSchema, systemPrompt, userPrompt, validate, type Vocabulary } from "./interpret";
import { interpret, parseRequest, resetHabibiMemory, uaeDay, type CounterKv, type HabibiRequest } from "./service";

const vocab: Vocabulary = {
  emirates: [
    { id: "AE-AZ", label: "Abu Dhabi" },
    { id: "AE-DU", label: "Dubai" },
    { id: "AE-SH", label: "Sharjah" },
  ],
  industries: ["insurance", "information technology & services"],
  categories: [{ id: "cat_restaurant", label: "Restaurant" }],
};
const proposal = (over: Record<string, unknown> = {}) => {
  const facets = () => ({ seniority: [], function: [], emirate: [], industry: [], size: [], category: [] });
  return { action: "search", product: "people", reply: "Done.", keywords: "", include: facets(), exclude: facets(), has: [], employees_min: null, employees_max: null, founded_min: null, founded_max: null, unsupported: [], ...over };
};
const OPENAI_KEY = "sk-test-0123456789abcdefghijklmnop";

describe("providers (mocked HTTP, no paid calls)", () => {
  const schema = responseSchema();
  it("OpenAI: sends Structured Outputs and reads the JSON answer", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const f: Fetcher = async (url, init) => {
      sent = { url, init };
      return Response.json({ choices: [{ message: { content: JSON.stringify({ a: 1 }), refusal: null } }] });
    };
    expect(await callJson("openai", { apiKey: OPENAI_KEY, model: "m", system: "s", user: "u", schema, fetcher: f })).toEqual({ ok: true, json: { a: 1 } });
    expect(sent!.url).toBe("https://api.openai.com/v1/chat/completions");
    const body = JSON.parse(String(sent!.init.body));
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
    expect(new Headers(sent!.init.headers).get("authorization")).toBe(`Bearer ${OPENAI_KEY}`);
  });
  it("Gemini: sends a JSON response schema and reads the JSON answer", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const f: Fetcher = async (url, init) => {
      sent = { url, init };
      return Response.json({ candidates: [{ content: { parts: [{ text: '{"b":2}' }] }, finishReason: "STOP" }] });
    };
    expect(await callJson("gemini", { apiKey: "AIzaKEY0123456789abcdef", model: "gem-x", system: "s", user: "u", schema, fetcher: f })).toEqual({ ok: true, json: { b: 2 } });
    expect(sent!.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gem-x:generateContent");
    expect(JSON.parse(String(sent!.init.body)).generationConfig.responseFormat.text.mimeType).toBe("APPLICATION_JSON"); // the API's enum value, never the IANA string
    expect(new Headers(sent!.init.headers).get("x-goog-api-key")).toBe("AIzaKEY0123456789abcdef");
    expect(sent!.url).not.toContain("AIza"); // never in the URL (logs)
  });
  it("maps failures to plain codes", async () => {
    const status = (s: number, body = "{}"): Fetcher => async () => new Response(body, { status: s });
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: status(401) })).toMatchObject({ ok: false, code: "invalid_key" });
    expect(await callJson("gemini", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: status(400, '{"error":{"message":"API key not valid."}}') })).toMatchObject({ ok: false, code: "invalid_key" });
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: status(429) })).toMatchObject({ ok: false, code: "rate_limited" });
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: status(500, '{"error":{"status":"UNAVAILABLE","message":"The model is overloaded. key AIzaSyFAKE0123456789"}}'), retryDelayMs: 1 })).toEqual({ ok: false, code: "unavailable", detail: "HTTP 500: UNAVAILABLE: The model is overloaded. key [key]" });
    // A busy provider gets one retry; a success the second time is a success.
    let n = 0;
    const flaky: Fetcher = async () => (n++ === 0 ? new Response("{}", { status: 503 }) : Response.json({ choices: [{ message: { content: '{"a":1}' } }] }));
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: flaky, retryDelayMs: 1 })).toEqual({ ok: true, json: { a: 1 } });
    const garbage: Fetcher = async () => Response.json({ choices: [{ message: { content: "not json" } }] });
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: garbage })).toMatchObject({ ok: false, code: "malformed" });
    const refusal: Fetcher = async () => Response.json({ choices: [{ message: { content: null, refusal: "no" } }] });
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: refusal })).toMatchObject({ ok: false, code: "refused" });
    const network: Fetcher = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await callJson("gemini", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: network })).toMatchObject({ ok: false, code: "unavailable" });
  });
  it("times out", async () => {
    const hang: Fetcher = (_u, init) => new Promise((_r, reject) => init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
    expect(await callJson("openai", { apiKey: "k", model: "m", system: "", user: "", schema, fetcher: hang, timeoutMs: 20 })).toMatchObject({ ok: false, code: "timeout" });
  });
  it("tests a connection by listing models (no tokens spent)", async () => {
    expect(await testConnection("openai", { apiKey: OPENAI_KEY, model: "mock-gpt", fetcher: mockAiFetch })).toMatchObject({ ok: true });
    expect(await testConnection("openai", { apiKey: OPENAI_KEY, model: "other", fetcher: mockAiFetch })).toMatchObject({ ok: false, message: expect.stringContaining("isn't available") });
    expect(await testConnection("gemini", { apiKey: "AIza-invalid-0123456789", model: "mock-gemini", fetcher: mockAiFetch })).toMatchObject({ ok: false, message: "The provider refused the API key." });
    expect(await testConnection("gemini", { apiKey: "AIza-0123456789abcdef", model: "mock-gemini", fetcher: mockAiFetch })).toMatchObject({ ok: true });
  });
});

describe("interpretation: strict validation", () => {
  it("builds the same URL filters as the search pages", () => {
    const r = validate(proposal({ include: { seniority: ["c_suite", "director"], function: [], emirate: ["AE-DU", "AE-AZ"], industry: ["insurance"], size: [], category: [] }, has: ["email"] }), vocab);
    expect(r).toMatchObject({ action: "search", product: "people", ignored: [] });
    expect(Object.fromEntries(new URLSearchParams(r!.params))).toEqual({ seniority: "c_suite,director", emirate: "AE-DU,AE-AZ", industry: "insurance", has: "email" });
  });
  it("include/exclude: a value is never in both", () => {
    const r = validate(proposal({ include: { seniority: [], function: [], emirate: ["AE-DU"], industry: [], size: [], category: [] }, exclude: { seniority: [], function: [], emirate: ["AE-DU", "AE-SH"], industry: [], size: [], category: [] } }), vocab);
    expect(Object.fromEntries(new URLSearchParams(r!.params))).toEqual({ emirate: "AE-DU", emirate_not: "AE-SH" });
  });
  it("never applies invented values or fields", () => {
    const r = validate(
      proposal({
        product: "companies",
        include: { seniority: ["c_suite"], function: [], emirate: ["Mars"], industry: ["martian mining", "insurance"], size: ["1-10", "huge"], category: [] },
        has: ["email", "website"],
        employees_min: 10,
        employees_max: 5,
        unsupported: ["revenue in words"],
      }),
      vocab,
    );
    const p = Object.fromEntries(new URLSearchParams(r!.params));
    expect(p).toEqual({ industry: "insurance", size: "1-10", has: "website", employees: "5-10" });
    expect(r!.ignored.join(" | ")).toMatch(/revenue in words.*seniority filter.*emirate "Mars".*industry "martian mining".*size "huge".*has email/);
  });
  it("local businesses use categories; ranges are companies only", () => {
    const r = validate(proposal({ product: "local", include: { seniority: [], function: [], emirate: ["AE-SH"], industry: [], size: [], category: ["cat_restaurant", "cat_x"] }, founded_min: 2000 }), vocab);
    expect(Object.fromEntries(new URLSearchParams(r!.params))).toEqual({ emirate: "AE-SH", category: "cat_restaurant" });
    expect(r!.ignored).toEqual(expect.arrayContaining(['category "cat_x"', "founded range (companies only)"]));
  });
  it("cleans keywords and replies", () => {
    const r = validate(proposal({ keywords: "marketing manager'; DROP TABLE x;--", reply: "  ok\u0000 " }), vocab);
    expect(new URLSearchParams(r!.params).get("q")).toBe("marketing manager' DROP TABLE x--") // only bounded text: the search binds it as a parameter;
    expect(r!.reply).toBe("ok");
  });
  it("unsupported requests apply nothing", () => {
    const r = validate(proposal({ action: "unsupported", include: { seniority: ["c_suite"], function: [], emirate: [], industry: [], size: [], category: [] } }), vocab);
    expect(r).toMatchObject({ action: "unsupported", params: "" });
  });
  it("rejects malformed answers", () => {
    expect(validate(null, vocab)).toBeNull();
    expect(validate("text", vocab)).toBeNull();
    expect(validate(proposal({ action: "delete" }), vocab)).toBeNull();
    expect(validate(proposal({ product: "admins" }), vocab)).toBeNull();
    expect(validate(proposal({ include: { seniority: "c_suite" } }), vocab)).toBeNull();
    expect(validate(proposal({ has: [1] }), vocab)).toBeNull();
    expect(validate(proposal({ employees_min: "10" }), vocab)?.params).toBe("");
  });
  it("the prompt holds allowed values and state, never anything else", () => {
    const sys = systemPrompt(vocab);
    expect(sys).toContain("AE-DU (Dubai)");
    expect(sys).toContain("insurance | information technology & services");
    const u = userPrompt({ product: "people", params: "seniority=c_suite" }, [{ role: "user", text: "Find CEOs" }], "only Dubai");
    expect(u).toContain('"filters":"seniority=c_suite"');
    expect(u).toContain("LATEST_MESSAGE: only Dubai");
  });
  it("reduces the current URL to what the search reads", () => {
    // People read the employer's headcount and job titles too (C-79).
    expect(currentParams("people", "seniority=c_suite&category=x&has=email,phone&employees=1-5&tab=1&title=cfo")).toBe("seniority=c_suite&has=email&title=cfo&employees=1-5");
    expect(currentParams("companies", "employees=10-&has=website")).toBe("has=website&employees=10-");
    expect(currentParams(null, "seniority=c_suite")).toBe("");
  });
  it("multi-condition: titles (OR), location and headcount for people", () => {
    const r = validate(proposal({ titles: ["CFO", "Chief Financial Officer", "cfo"], include: { seniority: [], function: [], emirate: ["AE-DU"], industry: [], size: [], category: [] }, employees_min: 100 }), vocab);
    expect(r).toMatchObject({ task: "none", ignored: [] });
    expect(new URLSearchParams(r!.params).get("title")).toBe("cfo,chief financial officer");
    expect(new URLSearchParams(r!.params).get("employees")).toBe("100-");
    expect(new URLSearchParams(r!.params).get("emirate")).toBe("AE-DU");
    // titles are people only, founded is companies only: reported, never applied silently.
    const c = validate(proposal({ product: "local", titles: ["ceo"], founded_min: 2000 }), vocab);
    expect(c!.params).toBe("");
    expect(c!.ignored.join(" ")).toMatch(/job titles/);
    expect(c!.ignored.join(" ")).toMatch(/founded range/);
  });
  it("tasks: names only, validated; compare builds segment B from A with the differences", () => {
    const facets = (e: string[]) => ({ seniority: [], function: [], emirate: e, industry: [], size: [], category: [] });
    const r = validate(proposal({ task: "compare", include: facets(["AE-DU"]), compare_include: facets(["AE-AZ", "AE-XX"]), seniority: undefined }), vocab)!;
    expect(r.task).toBe("compare");
    expect(new URLSearchParams(r.compareParams).get("emirate")).toBe("AE-AZ");
    expect(validate(proposal({ task: "drop_tables" }), vocab)!.task).toBe("none");
    const t = validate(proposal({ task: "research", target: "Careem\u0000 <script>" }), vocab)!;
    expect(t.target).not.toMatch(/\u0000/);
    // An unsupported request never runs a task.
    expect(validate(proposal({ action: "unsupported", task: "list_create", new_name: "x" }), vocab)!.task).toBe("none");
  });
  it("parses and bounds requests", () => {
    expect(parseRequest({ workspaceId: "w", message: "hi", selected: ["b2b:ct_abc123", "drop", "local:loc_x1y2z3"] })!.selected).toEqual(["b2b:ct_abc123", "local:loc_x1y2z3"]);
    expect(parseRequest({ workspaceId: "w", message: "" })).toBeNull();
    expect(parseRequest({ workspaceId: "w", message: "x".repeat(501) })).toBeNull();
    const r = parseRequest({ workspaceId: "w", message: " Find   CEOs ", product: "evil", params: "seniority=c_suite", turns: [...Array(20)].map(() => ({ role: "user", text: "y".repeat(900) })).concat([{ role: "system", text: "x" } as never]) });
    expect(r).toMatchObject({ message: "Find CEOs", product: null, params: "" });
    expect(r!.turns).toHaveLength(6);
    expect(r!.turns[0].text).toHaveLength(500);
  });
});

function memKv(): CounterKv & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, get: async (k) => data.get(k) ?? null, put: async (k, v) => void data.set(k, v) };
}

describe("Habibi service", () => {
  const env = { AI_CONFIG_KEY_1: btoa(String.fromCharCode(...new Uint8Array(32).fill(3))) };
  const admin = { email: "a@example.com" };
  const req = (message: string, over: Partial<HabibiRequest> = {}): HabibiRequest => ({ workspaceId: "ws_1", message, product: null, params: "", turns: [], selected: [], ...over });
  beforeEach(() => resetHabibiMemory());

  async function ready(provider: "openai" | "gemini" = "openai") {
    const db = createTestDb();
    await changeAi(db, env, admin, { action: "set_key", provider, apiKey: provider === "openai" ? OPENAI_KEY : "AIzaKEY0123456789abcdefghij" });
    await changeAi(db, env, admin, { action: "provider", provider, enabled: true, model: provider === "openai" ? "mock-gpt" : "mock-gemini" });
    await changeAi(db, env, admin, { action: "activate", provider });
    return db;
  }
  const deps = (db: ReturnType<typeof createTestDb>, kv = memKv(), userId = "u_1") => ({ core: db, env, kv, vocabulary: async () => vocab, userId, fetcher: mockAiFetch });

  it("is off until a provider is configured", async () => {
    expect(await interpret(req("Find CEOs in Dubai"), deps(createTestDb()))).toMatchObject({ ok: false, status: 503, error: "not_configured" });
  });

  for (const provider of ["openai", "gemini"] as const)
    it(`${provider}: CEOs in Dubai → people filters`, async () => {
      const out = await interpret(req("Find CEOs in Dubai"), deps(await ready(provider)));
      expect(out).toMatchObject({ ok: true, result: { action: "search", product: "people" } });
      if (out.ok) expect(Object.fromEntries(new URLSearchParams(out.result.params))).toEqual({ seniority: "c_suite", emirate: "AE-DU" });
    });

  it("refines over several turns, keeping earlier filters", async () => {
    const d = deps(await ready());
    const one = await interpret(req("Find marketing managers in Abu Dhabi"), d);
    if (!one.ok) throw new Error(one.message);
    expect(Object.fromEntries(new URLSearchParams(one.result.params))).toEqual({ seniority: "manager", function: "marketing", emirate: "AE-AZ" });
    const two = await interpret(req("also directors, with email, but not in Sharjah", { product: "people", params: one.result.params, turns: [{ role: "user", text: "Find marketing managers in Abu Dhabi" }] }), d);
    if (!two.ok) throw new Error(two.message);
    expect(Object.fromEntries(new URLSearchParams(two.result.params))).toEqual({ seniority: "manager,director", function: "marketing", emirate: "AE-AZ", emirate_not: "AE-SH", has: "email" });
  });

  it("handles unsupported, malformed, timeout and invalid keys", async () => {
    const d = deps(await ready());
    expect(await interpret(req("tell me a joke"), d)).toMatchObject({ ok: true, result: { action: "unsupported", params: "" } });
    expect(await interpret(req("CEOs [garbage]"), d)).toMatchObject({ ok: false, status: 422, error: "malformed" });
    expect(await interpret(req("CEOs [timeout]"), d)).toMatchObject({ ok: false, status: 503, error: "timeout" });
    const bad = createTestDb();
    await changeAi(bad, env, admin, { action: "set_key", provider: "openai", apiKey: "sk-invalid-0123456789abcdef" });
    await changeAi(bad, env, admin, { action: "provider", provider: "openai", enabled: true, model: "mock-gpt" });
    await changeAi(bad, env, admin, { action: "activate", provider: "openai" });
    expect(await interpret(req("Find CEOs"), deps(bad))).toMatchObject({ ok: false, error: "invalid_key" });
  });

  it("is off when the provider is switched off (no fallback to the other one)", async () => {
    const db = await ready("openai");
    await changeAi(db, env, admin, { action: "set_key", provider: "gemini", apiKey: "AIzaKEY0123456789abcdefghij" });
    await changeAi(db, env, admin, { action: "provider", provider: "gemini", enabled: true, model: "mock-gemini" });
    await changeAi(db, env, admin, { action: "provider", provider: "openai", enabled: false, model: "mock-gpt" });
    expect(await interpret(req("Find CEOs"), deps(db))).toMatchObject({ ok: false, error: "not_configured" });
  });

  it("enforces daily limits per person and per workspace, and caches repeats", async () => {
    const db = await ready();
    await changeAi(db, env, admin, { action: "limits", perUserPerDay: 2, perWorkspacePerDay: 3 });
    const kv = memKv();
    expect((await interpret(req("CEOs in Dubai"), deps(db, kv))).ok).toBe(true);
    expect(await interpret(req("CEOs in Dubai"), deps(db, kv))).toMatchObject({ ok: true, cached: true }); // free
    expect((await interpret(req("CEOs in Sharjah"), deps(db, kv))).ok).toBe(true);
    expect(await interpret(req("CEOs in Abu Dhabi"), deps(db, kv))).toMatchObject({ ok: false, status: 429, error: "limit_user" });
    expect((await interpret(req("CEOs in Abu Dhabi"), deps(db, kv, "u_2"))).ok).toBe(true);
    expect(await interpret(req("directors in Abu Dhabi"), deps(db, kv, "u_3"))).toMatchObject({ ok: false, error: "limit_workspace" });
    // Another workspace has its own count.
    expect((await interpret(req("directors in Abu Dhabi", { workspaceId: "ws_2" }), deps(db, kv, "u_3"))).ok).toBe(true);
    expect(kv.data.get(`habibi:w:ws_1:${uaeDay()}`)).toBe("3");
  });

  it("limits bursts per person (per instance)", async () => {
    const d = deps(await ready());
    for (let i = 0; i < 12; i++) expect((await interpret(req(`CEOs number ${i}`), d)).ok).toBe(true);
    expect(await interpret(req("CEOs once more"), d)).toMatchObject({ ok: false, status: 429, error: "busy" });
  });

  it("fails closed without the counter store", async () => {
    expect(await interpret(req("Find CEOs"), { ...deps(await ready()), kv: undefined })).toMatchObject({ ok: false, error: "not_configured" });
  });

  it("UAE day boundary is midnight in Dubai", () => {
    expect(uaeDay(Date.parse("2026-12-18T19:59:00Z"))).toBe("2026-12-18");
    expect(uaeDay(Date.parse("2026-12-18T20:00:00Z"))).toBe("2026-12-19");
  });
});

describe("doesn't have (Opportunity Finder, local businesses only)", () => {
  it("turns has_not into local search params; refused for people and companies", () => {
    const local = validate(proposal({ product: "local", has_not: ["website", "instagram"] }), vocab)!;
    expect(new URLSearchParams(local.params).get("has_not")).toBe("website,instagram");
    const people = validate(proposal({ product: "people", has_not: ["website"] }), vocab)!;
    expect(new URLSearchParams(people.params).get("has_not")).toBeNull();
    expect(people.ignored.join(" ")).toMatch(/local businesses only/);
    // Asking to have and not have the same detail can't match anything: "has" wins and it's reported.
    const both = validate(proposal({ product: "local", has: ["website"], has_not: ["website", "email"] }), vocab)!;
    expect(new URLSearchParams(both.params).get("has_not")).toBe("email");
    expect(both.ignored.join(" ")).toMatch(/also asked to have it/);
    // Unknown values are dropped.
    expect(new URLSearchParams(validate(proposal({ product: "local", has_not: ["rating"] }), vocab)!.params).get("has_not")).toBeNull();
  });

  it("keeps has_not in the current state for local only, and lists it in the schema", () => {
    expect(currentParams("local", "has_not=website,bogus&has=phone")).toBe("has=phone&has_not=website");
    expect(currentParams("companies", "has_not=website")).toBe("");
    expect(JSON.stringify(responseSchema())).toContain("has_not");
  });
});

describe("rating and reviews (local businesses only)", () => {
  it("rounds down to the offered minimums; refused for people and companies", () => {
    const local = validate(proposal({ product: "local", rating_min: 4.2, reviews_min: 50 }), vocab)!;
    expect(new URLSearchParams(local.params).get("rating_min")).toBe("4");
    expect(new URLSearchParams(local.params).get("reviews_min")).toBe("50");
    expect(new URLSearchParams(validate(proposal({ product: "local", reviews_min: 200 }), vocab)!.params).get("reviews_min")).toBe("100");
    const low = validate(proposal({ product: "local", reviews_min: 5 }), vocab)!;
    expect(new URLSearchParams(low.params).get("reviews_min")).toBeNull();
    expect(low.ignored.join(" ")).toMatch(/below 10/);
    const people = validate(proposal({ product: "people", rating_min: 4 }), vocab)!;
    expect(new URLSearchParams(people.params).get("rating_min")).toBeNull();
    expect(currentParams("local", "rating_min=4&reviews_min=33")).toBe("rating_min=4");
  });
});
