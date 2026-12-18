// Habibi (C-70): turns a customer's sentence into filters for the EXISTING searches (People,
// Companies, Local businesses). Pure, no I/O: the prompt we send, the JSON schema the provider must
// answer in, and the strict server-side validation of that answer.
//
// The model only proposes a filter state. Everything it says is checked here against the values the
// search APIs actually accept (docs/product/habibi-filters.md); anything else is dropped and reported
// back as "ignored", never applied. The result is a URL query string in the same format as the search
// pages (src/lib/search/url-state.ts), so the existing search runs it and filters stay shareable.
// The model never sees records, counts, contact data or who the customer is.
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";
import { COMPANY_FLAGS, PEOPLE_FLAGS } from "@/lib/search/b2b-index";
import { list, parseRange } from "@/lib/search/url-state";

export const PRODUCTS = ["people", "companies", "local"] as const;
export type Product = (typeof PRODUCTS)[number];
export const LOCAL_FLAGS = ["website", "email", "phone", "whatsapp", "instagram", "facebook", "linkedin", "x", "youtube", "tiktok", "pinterest", "snapchat", "telegram"] as const;

export type Option = { id: string; label: string };
/** The values the searches accept right now (emirates, industries and categories come from the databases). */
export type Vocabulary = { emirates: Option[]; industries: string[]; categories: Option[] };

const FACETS = ["seniority", "function", "emirate", "industry", "size", "category"] as const;
type Facet = (typeof FACETS)[number];
/** Which URL facets each search reads (same keys as the search pages). */
const PRODUCT_FACETS: Record<Product, readonly Facet[]> = {
  people: ["seniority", "function", "emirate", "industry", "size"],
  companies: ["emirate", "industry", "size"],
  local: ["emirate", "category"],
};
const PRODUCT_FLAGS: Record<Product, readonly string[]> = { people: PEOPLE_FLAGS, companies: COMPANY_FLAGS, local: LOCAL_FLAGS };
const ALL_FLAGS = [...new Set([...PEOPLE_FLAGS, ...COMPANY_FLAGS, ...LOCAL_FLAGS])];

export const MAX_MESSAGE = 500;
export const MAX_TURNS = 6;
const MAX_VALUES = 12;

export type Turn = { role: "user" | "habibi"; text: string };
export type Proposal = {
  action: "search" | "clarify" | "unsupported";
  product: Product;
  reply: string;
  keywords: string;
  include: Record<Facet, string[]>;
  exclude: Record<Facet, string[]>;
  has: string[];
  employees_min: number | null;
  employees_max: number | null;
  founded_min: number | null;
  founded_max: number | null;
  unsupported: string[];
};

// ---------- what the provider must answer with ----------

const strArr = (items: Record<string, unknown> = { type: "string" }) => ({ type: "array", items, maxItems: MAX_VALUES });
const facetObj = () => ({ type: "object", properties: Object.fromEntries(FACETS.map((f) => [f, strArr()])), required: [...FACETS], additionalProperties: false });
const nullableInt = { type: ["integer", "null"] };

/** JSON schema shared by both providers (OpenAI strict mode: every property required, no extras). */
export function responseSchema(): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      action: { type: "string", enum: ["search", "clarify", "unsupported"] },
      product: { type: "string", enum: [...PRODUCTS] },
      reply: { type: "string" },
      keywords: { type: "string" },
      include: facetObj(),
      exclude: facetObj(),
      has: strArr({ type: "string", enum: ALL_FLAGS }),
      employees_min: nullableInt,
      employees_max: nullableInt,
      founded_min: nullableInt,
      founded_max: nullableInt,
      unsupported: strArr(),
    },
    required: ["action", "product", "reply", "keywords", "include", "exclude", "has", "employees_min", "employees_max", "founded_min", "founded_max", "unsupported"],
    additionalProperties: false,
  };
}

/** The system instructions: the searches, their allowed values and the rules. No customer data. */
export function systemPrompt(v: Vocabulary): string {
  const ids = (o: Option[]) => o.map((x) => `${x.id} (${x.label})`).join(", ");
  return [
    "You are Habibi, the search assistant of UAEGTM, a UAE B2B data platform. You turn a user's request into filters for one of three existing searches. You never see or invent records, counts, names, emails or phone numbers. Reply in plain, friendly English, in one or two short sentences, and never claim how many results there are.",
    "Return the COMPLETE filter state after the user's latest message: keep earlier filters unless the user changes or removes them; start fresh only when they ask for something unrelated.",
    "Searches:",
    "- people: decision-makers. Filters: keywords (matched against the person's name and job title; EVERY word must match, so use at most one title phrase, e.g. 'marketing manager'), seniority, function, emirate, industry (of their company), size (company size band), has.",
    "- companies: Filters: keywords (company name or domain), emirate (headquarters), industry, size, employees_min/max, founded_min/max (year), has.",
    "- local: local businesses (shops, restaurants, gyms, clinics…). Filters: keywords (name or category), emirate, category, has.",
    `Allowed seniority ids: ${ids(SENIORITY)}.`,
    `Allowed function ids: ${ids(FUNCTIONS)}.`,
    `Allowed emirate ids: ${ids(v.emirates)}. "UAE" or "the Emirates" means no emirate filter.`,
    `Allowed size ids: ${SIZE_BANDS.map((s) => s.id).join(", ")}.`,
    `Allowed industry values (copy exactly): ${v.industries.length ? v.industries.join(" | ") : "none available"}.`,
    `Allowed local category ids: ${v.categories.length ? ids(v.categories) : "none available"}.`,
    `Allowed has values: people: ${PEOPLE_FLAGS.join(", ")}; companies: ${COMPANY_FLAGS.join(", ")}; local: ${LOCAL_FLAGS.join(", ")}.`,
    "Rules: use only the ids and values listed above; leave a list empty rather than guess. Prefer seniority/function over keywords for roles (CEO, founder, managing director = c_suite or founder/owner; several different titles = seniority and function, not keywords). 'IT' means function information_technology for people, and the closest allowed industry for companies. Use include for wanted values and exclude for 'not'/'except'. Put anything you cannot express with these filters in unsupported (short phrases) and say so in reply, suggesting the closest thing you can do.",
    "action: search when the filters express the request; clarify when it is too vague to search (ask one short question, keep the current filters); unsupported when nothing in it can be searched (explain and suggest an alternative). The search cannot sort by anything but name and cannot search by revenue in words, technologies, funding, hiring or news.",
  ].join("\n");
}

/** The user part: the current state (from the URL) and the recent conversation. Nothing else. */
export function userPrompt(state: { product: Product | null; params: string }, turns: Turn[], message: string): string {
  const history = turns
    .slice(-MAX_TURNS)
    .map((t) => `${t.role === "user" ? "User" : "Habibi"}: ${t.text.slice(0, MAX_MESSAGE)}`)
    .join("\n");
  return [`CURRENT_STATE: ${JSON.stringify({ product: state.product, filters: state.params })}`, history ? `CONVERSATION:\n${history}` : "CONVERSATION: (none)", `LATEST_MESSAGE: ${message}`].join("\n\n");
}

// ---------- strict validation of the provider's answer ----------

export type Interpretation = {
  action: Proposal["action"];
  product: Product;
  reply: string;
  /** URL query string for the existing search page of `product` ("" = no filters). */
  params: string;
  /** Things the user asked for that weren't applied (unsupported, or values the search doesn't accept). */
  ignored: string[];
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strs = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : null);
const cleanText = (s: string, max: number) =>
  s
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * Validates the provider's JSON. Returns null when it isn't the agreed shape at all (the caller tells
 * the customer it couldn't understand and applies nothing). Unknown values are dropped one by one.
 */
export function validate(raw: unknown, v: Vocabulary): Interpretation | null {
  if (!isObj(raw)) return null;
  const action = raw.action;
  const product = raw.product;
  if (action !== "search" && action !== "clarify" && action !== "unsupported") return null;
  if (!PRODUCTS.includes(product as Product)) return null;
  if (typeof raw.reply !== "string" || typeof raw.keywords !== "string" || !isObj(raw.include) || !isObj(raw.exclude)) return null;
  const has = strs(raw.has);
  const unsupported = strs(raw.unsupported);
  if (!has || !unsupported) return null;
  const p = product as Product;
  const ignored = unsupported.map((u) => cleanText(u, 80)).filter(Boolean);

  const allowed: Record<Facet, Map<string, string>> = {
    seniority: new Map(SENIORITY.map((o) => [o.id, o.label])),
    function: new Map(FUNCTIONS.map((o) => [o.id, o.label])),
    emirate: new Map(v.emirates.map((o) => [o.id, o.label])),
    industry: new Map(v.industries.map((x) => [x, x])),
    size: new Map(SIZE_BANDS.map((o) => [o.id, o.label])),
    category: new Map(v.categories.map((o) => [o.id, o.label])),
  };
  const params = new URLSearchParams();
  const keywords = cleanText(raw.keywords, 80).replace(/[^\p{L}\p{N}\s.&'-]/gu, "").trim();
  if (keywords) params.set("q", keywords);

  for (const f of FACETS) {
    const inc = strs(raw.include[f]);
    const exc = strs(raw.exclude[f]);
    if (!inc || !exc) return null;
    const used = PRODUCT_FACETS[p].includes(f);
    const keep = (vals: string[]) => {
      const out: string[] = [];
      for (const val of vals.slice(0, MAX_VALUES)) {
        if (!used) ignored.push(`${f} filter (not available for ${p === "local" ? "local businesses" : p})`);
        else if (!allowed[f].has(val)) ignored.push(`${f} "${cleanText(val, 40)}"`);
        else if (!out.includes(val)) out.push(val);
      }
      return out;
    };
    const i = keep(inc);
    const e = keep(exc).filter((x) => !i.includes(x));
    if (i.length) params.set(f, i.join(","));
    if (e.length) params.set(`${f}_not`, e.join(","));
  }

  const flags: string[] = [];
  for (const h of has) {
    if (PRODUCT_FLAGS[p].includes(h)) {
      if (!flags.includes(h)) flags.push(h);
    } else ignored.push(`"has ${cleanText(h, 30)}" (not available here)`);
  }
  if (flags.length) params.set("has", flags.join(","));

  const range = (key: "employees" | "founded", lo: unknown, hi: unknown, limits: [number, number]) => {
    const ok = (x: unknown) => x === null || (typeof x === "number" && Number.isInteger(x) && x >= limits[0] && x <= limits[1]);
    if (!ok(lo) || !ok(hi)) return void ignored.push(`${key} range`);
    if (lo === null && hi === null) return;
    if (p !== "companies") return void ignored.push(`${key} range (companies only)`);
    let [a, b] = [lo as number | null, hi as number | null];
    if (a !== null && b !== null && a > b) [a, b] = [b, a];
    params.set(key, `${a ?? ""}-${b ?? ""}`);
  };
  range("employees", raw.employees_min, raw.employees_max, [0, 10_000_000]);
  range("founded", raw.founded_min, raw.founded_max, [1800, new Date().getUTCFullYear()]);

  const reply = cleanText(raw.reply, 400) || (action === "search" ? "Here's what I found." : "Could you tell me a bit more?");
  return { action, product: p, reply, params: action === "unsupported" ? "" : params.toString(), ignored: [...new Set(ignored)].slice(0, 10) };
}

/** The current filters, reduced to what the given search reads (anything else in the URL is dropped). */
export function currentParams(product: Product | null, raw: string): string {
  if (!product) return "";
  const p = new URLSearchParams(raw);
  const out = new URLSearchParams();
  const q = p.get("q")?.trim();
  if (q) out.set("q", q.slice(0, 80));
  for (const f of PRODUCT_FACETS[product])
    for (const k of [f, `${f}_not`]) {
      const vals = list(p.get(k)).slice(0, MAX_VALUES);
      if (vals.length) out.set(k, vals.join(","));
    }
  const has = list(p.get("has")).filter((h) => PRODUCT_FLAGS[product].includes(h));
  if (has.length) out.set("has", has.join(","));
  if (product === "companies")
    for (const k of ["employees", "founded"]) {
      const r = parseRange(p.get(k));
      if (r) out.set(k, `${r.min ?? ""}-${r.max ?? ""}`);
    }
  return out.toString();
}
