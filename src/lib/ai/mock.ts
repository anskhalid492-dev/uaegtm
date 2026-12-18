// Deterministic stand-in for the OpenAI and Gemini HTTP APIs, used ONLY by the local end-to-end tests
// (e2eLocal: E2E_MODE=local + non-production APP_ENV + a localhost URL), so tests never spend paid
// API credits. It speaks each provider's wire format and understands a handful of phrases. It is not a
// fallback provider and is never reachable in a deployed environment.
//
// Keys containing "invalid" are refused (401). Messages containing "[timeout]" time out, "[garbage]"
// returns non-JSON content.
import type { Fetcher } from "./providers";

type State = { product: string | null; filters: string };
const EMIRATES: [RegExp, string][] = [
  [/abu dhabi/i, "AE-AZ"],
  [/dubai/i, "AE-DU"],
  [/sharjah/i, "AE-SH"],
  [/ajman/i, "AE-AJ"],
  [/umm al quwain/i, "AE-UQ"],
  [/ras al khaimah/i, "AE-RK"],
  [/fujairah/i, "AE-FU"],
];

function answer(system: string, user: string): Record<string, unknown> | "garbage" | "timeout" {
  const msg = /LATEST_MESSAGE: ([\s\S]*)$/.exec(user)?.[1] ?? "";
  if (msg.includes("[timeout]")) return "timeout";
  if (msg.includes("[garbage]")) return "garbage";
  const state = JSON.parse(/CURRENT_STATE: (.*)/.exec(user)?.[1] ?? "{}") as State;
  const prev = new URLSearchParams(state.filters ?? "");
  const m = msg.toLowerCase();
  const empty = () => ({ seniority: [] as string[], function: [] as string[], emirate: [] as string[], industry: [] as string[], size: [] as string[], category: [] as string[] });
  const out = {
    action: "search",
    product: (state.product as string) ?? "people",
    reply: "",
    keywords: prev.get("q") ?? "",
    include: empty(),
    exclude: empty(),
    has: (prev.get("has") ?? "").split(",").filter(Boolean),
    employees_min: null,
    employees_max: null,
    founded_min: null,
    founded_max: null,
    unsupported: [] as string[],
  };
  // Keep the previous state (multi-turn refinement).
  for (const k of Object.keys(out.include) as (keyof ReturnType<typeof empty>)[]) {
    out.include[k] = (prev.get(k) ?? "").split(",").filter(Boolean);
    out.exclude[k] = (prev.get(`${k}_not`) ?? "").split(",").filter(Boolean);
  }
  if (/weather|joke|poem|stock price/.test(m)) return { ...out, action: "unsupported", reply: "I can only search people, companies and local businesses in the UAE. Try \"Find CEOs in Dubai\".", unsupported: ["non-search request"] };
  if (/^(hi|hello|help)\b/.test(m)) return { ...out, action: "clarify", reply: "Who are you looking for? For example: CEOs in Dubai, or IT companies in Abu Dhabi." };
  if (/\bpeople\b|ceo|manager|director|founder|head of/.test(m)) out.product = "people";
  if (/compan/.test(m)) out.product = "companies";
  if (/restaurant|gym|salon|cafe|local business/.test(m)) out.product = "local";
  if (out.product !== state.product) {
    out.include = empty();
    out.exclude = empty();
    out.has = [];
    out.keywords = "";
  }
  if (/\bceos?\b/.test(m)) out.include.seniority = [...new Set([...out.include.seniority, "c_suite"])];
  if (/\bdirectors?\b/.test(m)) out.include.seniority = [...new Set([...out.include.seniority, "director"])];
  if (/\bmanagers?\b/.test(m)) out.include.seniority = [...new Set([...out.include.seniority, "manager"])];
  if (/\bsales\b/.test(m)) out.include.function = [...new Set([...out.include.function, "sales"])];
  if (/marketing/.test(m)) out.include.function = [...new Set([...out.include.function, "marketing"])];
  if (out.product === "people" && /\bit\b/.test(m)) out.include.function = [...new Set([...out.include.function, "information_technology"])];
  const negated = /(not in|except|excluding|exclude)\s+([a-z ]+)/.exec(m)?.[2] ?? "";
  for (const [re, code] of EMIRATES) {
    if (negated && re.test(negated)) {
      out.exclude.emirate = [...new Set([...out.exclude.emirate, code])];
      out.include.emirate = out.include.emirate.filter((x) => x !== code);
    } else if (re.test(m)) out.include.emirate = [...new Set([...out.include.emirate, code])];
  }
  if (/only (in )?dubai/.test(m)) out.include.emirate = ["AE-DU"];
  if (/with (an )?email/.test(m)) out.has = [...new Set([...out.has, "email"])];
  // Industries and categories: only values the prompt lists, matched by name.
  const industries = (/Allowed industry values \(copy exactly\): (.*)\./.exec(system)?.[1] ?? "").split(" | ").filter((x) => x && x !== "none available");
  for (const i of industries) if (m.includes(i)) out.include.industry = [...new Set([...out.include.industry, i])];
  if (out.product === "companies" && /\bit\b/.test(m)) {
    const it = industries.find((i) => /information technology/.test(i));
    if (it) out.include.industry = [...new Set([...out.include.industry, it])];
    else out.unsupported.push("IT industry (no matching industry value)");
  }
  if (/insurance/.test(m) && !industries.includes("insurance")) out.include.industry.push("insurance");
  if (/martian/.test(m)) out.include.industry.push("martian mining"); // never allowed: must be rejected
  if (/revenue/.test(m)) out.unsupported.push("revenue in words");
  out.reply = out.unsupported.length ? `I've applied what I could; I can't filter by ${out.unsupported.join(", ")}.` : "Here are the filters I applied.";
  return out;
}

export const mockAiFetch: Fetcher = async (url, init) => {
  const headers = new Headers(init.headers);
  const key = headers.get("authorization")?.replace(/^Bearer /, "") ?? headers.get("x-goog-api-key") ?? "";
  const gemini = url.includes("generativelanguage");
  if (key.includes("invalid")) return new Response(JSON.stringify({ error: { message: gemini ? "API key not valid." : "Incorrect API key provided", code: "invalid_api_key" } }), { status: gemini ? 400 : 401 });
  if (init.method === "GET") return Response.json(gemini ? { models: [{ name: "models/mock-gemini", supportedGenerationMethods: ["generateContent"] }] } : { data: [{ id: "mock-gpt" }] });
  const body = JSON.parse(String(init.body)) as Record<string, unknown>;
  const system = gemini ? (body.systemInstruction as { parts: { text: string }[] }).parts[0].text : (body.messages as { content: string }[])[0].content;
  const user = gemini ? (body.contents as { parts: { text: string }[] }[])[0].parts[0].text : (body.messages as { content: string }[])[1].content;
  const a = answer(system, user);
  if (a === "timeout") throw Object.assign(new Error("aborted"), { name: "AbortError" });
  const text = a === "garbage" ? "this is not json" : JSON.stringify(a);
  return Response.json(gemini ? { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] } : { choices: [{ message: { content: text, refusal: null }, finish_reason: "stop" }] });
};
