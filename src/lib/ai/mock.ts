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

/** Habibi research (RESEARCH_MODE): a fixed set of audiences per product, using only listed categories. */
function research(system: string, msg: string): Record<string, unknown> {
  const m = msg.toLowerCase();
  const base = { kind: "report", question: "", product: "", purpose: "", audiences: [] as Record<string, string>[], emirates: [] as string[], characteristics: [] as string[], roles: [] as Record<string, unknown>[], next_steps: [] as string[], unsupported: [] as string[] };
  if (/^(hi|hello|help)\b/.test(m) || m.split(" ").length < 2) return { ...base, kind: "clarify", question: "What do you sell, and to which kind of business?" };
  if (/weather|joke|poem/.test(m)) return { ...base, kind: "unsupported", question: "I can help you find UAE business customers for what you sell." };
  const cats = (/Allowed local business category ids \(id=label\): (.*)\./.exec(system)?.[1] ?? "").split(" | ").filter((x) => x.includes("=")).map((x) => x.split("="));
  const cat = (word: RegExp) => cats.find(([, l]) => word.test(l.toLowerCase()))?.[0] ?? "";
  const emirates = EMIRATES.filter(([re]) => re.test(m)).map(([, c]) => c);
  if (/pos|point of sale/.test(m))
    return {
      ...base, product: "POS software", purpose: "Taking orders and payments at the counter.", emirates,
      audiences: [
        { name: "Restaurants", why: "Restaurants may use point-of-sale systems for orders and payments.", category: cat(/restaurant/), industry: "", keywords: "restaurant" },
        { name: "Cafés", why: "Coffee shops often take many small payments each day.", category: cat(/caf/), industry: "", keywords: "cafe" },
        { name: "Retail stores", why: "Shops that process in-store purchases could use a POS.", category: cat(/retail|shop/), industry: "", keywords: "store" },
        { name: "Bakeries", why: "Food retailers that may use transaction systems.", category: "martian-bakeries", industry: "", keywords: "bakery" },
      ],
      characteristics: ["Takes payments in person", "Several staff at the counter"],
      roles: [{ title: "Owner", why: "In small food businesses the owner often chooses the till.", seniority: ["owner", "made_up"], function: "" }],
      next_steps: ["Review the suggested audiences", "Build the target audience", "Save the businesses that fit to a list"],
      unsupported: /budget/.test(m) ? ["budget"] : [],
    };
  return { ...base, product: msg.slice(0, 60), purpose: "General business use.", emirates, audiences: [{ name: "Small businesses", why: "Small businesses could use this.", category: "", industry: "", keywords: "trading" }], next_steps: ["Refine what you sell"] };
}

function answer(system: string, user: string): Record<string, unknown> | "garbage" | "timeout" {
  const msg = /LATEST_MESSAGE: ([\s\S]*)$/.exec(user)?.[1] ?? "";
  if (msg.includes("[timeout]")) return "timeout";
  if (msg.includes("[garbage]")) return "garbage";
  if (system.startsWith("RESEARCH_MODE")) return research(system, msg);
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
    has_not: (prev.get("has_not") ?? "").split(",").filter(Boolean),
    rating_min: prev.get("rating_min") ? Number(prev.get("rating_min")) : (null as number | null),
    reviews_min: prev.get("reviews_min") ? Number(prev.get("reviews_min")) : (null as number | null),
    employees_min: null,
    employees_max: null,
    founded_min: null,
    founded_max: null,
    unsupported: [] as string[],
    task: "none",
    target: "",
    new_name: "",
    titles: (prev.get("title") ?? "").split(",").filter(Boolean),
    compare_include: empty(),
    compare_employees_min: null as number | null,
    compare_employees_max: null as number | null,
    fields: [] as string[],
    lead_status: "",
    follow_up: "",
    lead_view: "",
  };
  // Keep the previous state (multi-turn refinement).
  for (const k of Object.keys(out.include) as (keyof ReturnType<typeof empty>)[]) {
    out.include[k] = (prev.get(k) ?? "").split(",").filter(Boolean);
    out.exclude[k] = (prev.get(`${k}_not`) ?? "").split(",").filter(Boolean);
  }
  const done = (o: typeof out, reply: string) => ({ ...o, reply });
  const raw = msg.replace(/[.?!]+$/, "").trim();
  // Tasks (C-79): the mock names them the way the real model is asked to; the server does the rest.
  let t: RegExpExecArray | null;
  // Lead tasks (P-22): the real model is told today's date and writes YYYY-MM-DD; the mock passes the
  // words through so the server's date reading is exercised too.
  const STATUS = /(new|contacted|replied|meeting|won|lost)/i;
  if ((t = /^mark (?:these|them|the selected)(?: \w+)? as (\w+)$/i.exec(raw))) return done({ ...out, task: "lead_update", lead_status: t[1].toLowerCase() }, "Proposing.");
  if ((t = /^assign (?:these|them)(?: leads)? to (.+)$/i.exec(raw))) return done({ ...out, task: "lead_update", target: t[1] }, "Proposing.");
  if ((t = /^add a follow-?up (?:for |on )?(.+)$/i.exec(raw))) return done({ ...out, task: "lead_update", follow_up: t[1] }, "Proposing.");
  if (/^show my overdue follow-?ups$/i.test(raw)) return done({ ...out, task: "lead_show", lead_view: "overdue", target: "me" }, "Showing.");
  if ((t = /^show (?:all )?leads (?:currently )?in (\w+)$/i.exec(raw)) && STATUS.test(t[1])) return done({ ...out, task: "lead_show", lead_status: t[1].toLowerCase() }, "Showing.");
  if ((t = /similar to (.+)$/i.exec(raw))) return done({ ...out, task: "lookalike", target: t[1], product: "companies", keywords: "", include: empty(), exclude: empty(), has: [], titles: [] }, "Looking for similar companies.");
  if ((t = /^(?:research|summari[sz]e) (.+)$/i.exec(raw))) return done({ ...out, task: "research", target: t[1] }, "Here's what we have.");
  if ((t = /analy[sz]e (?:my )?(.+?) list$/i.exec(raw))) return done({ ...out, task: "list_analyze", target: t[1] }, "Analysing.");
  if ((t = /create a (people |compan(?:y|ies) )?list called (.+)$/i.exec(raw))) return done({ ...out, task: "list_create", new_name: t[2], product: t[1]?.startsWith("compan") ? "companies" : t[1] ? "people" : out.product }, "Creating.");
  if ((t = /rename (?:my )?(.+?) list to (.+)$/i.exec(raw))) return done({ ...out, task: "list_rename", target: t[1], new_name: t[2] }, "Renaming.");
  if ((t = /add (?:the )?selected .*? to (?:my )?(.+?) list$/i.exec(raw))) return done({ ...out, task: "list_add_selected", target: t[1] }, "Adding.");
  if (/show (?:me )?my (?:recent )?lists/i.test(raw)) return done({ ...out, task: "list_show" }, "Your lists.");
  if (/export|csv|download/i.test(raw)) return done({ ...out, task: "export_prep", target: /my (.+?) list/i.exec(raw)?.[1] ?? "" }, "Preparing.");
  if ((t = /(?:what is missing|what's missing|can i filter by|why can't i filter by|how many .* have no) ?(.*)$/i.exec(raw)) && /missing|filter by|have no/i.test(raw)) return done({ ...out, task: "gaps", fields: t[1] ? [t[1]] : [] }, "Checking.");
  if ((t = /compare (?:this |it )?with (.+)$/i.exec(raw))) {
    const ci = empty();
    for (const [re, code] of EMIRATES) if (re.test(t[1])) ci.emirate = [code];
    return done({ ...out, task: "compare", compare_include: ci }, "Comparing.");
  }
  if (/weather|joke|poem|stock price/.test(m)) return { ...out, action: "unsupported", reply: "I can only search people, companies and local businesses in the UAE. Try \"Find CEOs in Dubai\".", unsupported: ["non-search request"] };
  if (/^(hi|hello|help)\b/.test(m)) return { ...out, action: "clarify", reply: "Who are you looking for? For example: CEOs in Dubai, or IT companies in Abu Dhabi." };
  if (/\bpeople\b|ceo|cfo|manager|director|founder|head of/.test(m)) out.product = "people";
  if (/compan/.test(m) && !/\bpeople\b|ceo|cfo|manager|director|founder|head of/.test(m)) out.product = "companies";
  if (/restaurant|gym|salon|cafe|local business|without a website|no social media|reviews|stars/.test(m)) out.product = "local";
  if (out.product !== state.product) {
    out.include = empty();
    out.exclude = empty();
    out.has = [];
    out.has_not = [];
    out.keywords = "";
    out.titles = [];
    out.employees_min = null;
  }
  if (/\bcfos?\b/.test(m)) out.titles = [...new Set([...out.titles, "cfo"])];
  const atLeast = /(?:at least |more than )?(\d+)\+? employees/.exec(m);
  if (atLeast) out.employees_min = Number(atLeast[1]) as never;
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
  if (/(without|no) (a )?website/.test(m)) out.has_not = [...new Set([...out.has_not, "website"])];
  if (/(without|no) social media/.test(m)) out.has_not = [...new Set([...out.has_not, "instagram", "facebook", "tiktok", "x", "linkedin", "youtube", "snapchat", "pinterest"])];
  if (/\bin (jumeirah|deira|al barsha)\b/.test(m)) out.unsupported.push("areas within an emirate");
  const reviews = /(\d+)\+? reviews/.exec(m);
  if (reviews) out.reviews_min = Number(reviews[1]);
  const stars = /(\d(?:\.\d)?)\+? stars?/.exec(m);
  if (stars) out.rating_min = Number(stars[1]);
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
