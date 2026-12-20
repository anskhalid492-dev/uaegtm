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

/**
 * What else the customer asked for, beyond filters (C-79). The model only names the task and its
 * arguments (a company or list name as the customer typed it); the server runs the task with its own
 * validated tools, on its own data, under the customer's permissions (src/lib/habibi/tools.ts).
 */
export const TASKS = ["none", "lookalike", "research", "list_analyze", "list_create", "list_rename", "list_add_selected", "list_show", "compare", "gaps", "export_prep", "lead_update", "lead_show"] as const;
export const LEAD_STATUSES = ["new", "contacted", "replied", "meeting", "won", "lost"] as const;
export const LEAD_VIEWS = ["overdue", "today", "week"] as const;
export type Task = (typeof TASKS)[number];

export const MAX_MESSAGE = 500;
/** The minimums the Local business search offers (same steps as its filter). */
export const RATING_STEPS = [3, 3.5, 4, 4.5] as const;
export const REVIEW_STEPS = [10, 50, 100, 500, 1000] as const;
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
  /** Local businesses only (Opportunity Finder): details the business must NOT have on file. */
  has_not: string[];
  /** Local businesses only: minimum average rating (0–5) and minimum number of reviews. */
  rating_min: number | null;
  reviews_min: number | null;
  employees_min: number | null;
  employees_max: number | null;
  founded_min: number | null;
  founded_max: number | null;
  unsupported: string[];
  task: Task;
  target: string;
  new_name: string;
  titles: string[];
  compare_include: Record<Facet, string[]>;
  compare_employees_min: number | null;
  compare_employees_max: number | null;
  fields: string[];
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
      has_not: strArr({ type: "string", enum: [...LOCAL_FLAGS] }),
      rating_min: { type: ["number", "null"] },
      reviews_min: nullableInt,
      employees_min: nullableInt,
      employees_max: nullableInt,
      founded_min: nullableInt,
      founded_max: nullableInt,
      unsupported: strArr(),
      task: { type: "string", enum: [...TASKS] },
      target: { type: "string" },
      new_name: { type: "string" },
      titles: strArr(),
      compare_include: facetObj(),
      compare_employees_min: nullableInt,
      compare_employees_max: nullableInt,
      fields: strArr(),
      lead_status: { type: "string", enum: ["", ...LEAD_STATUSES] },
      follow_up: { type: "string" },
      lead_view: { type: "string", enum: ["", ...LEAD_VIEWS] },
    },
    required: ["action", "product", "reply", "keywords", "include", "exclude", "has", "has_not", "rating_min", "reviews_min", "employees_min", "employees_max", "founded_min", "founded_max", "unsupported", "task", "target", "new_name", "titles", "compare_include", "compare_employees_min", "compare_employees_max", "fields", "lead_status", "follow_up", "lead_view"],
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
    "- people: decision-makers. Filters: titles (job titles, ANY of up to 5 short phrases, e.g. ['cfo','chief financial officer']; use for specific roles like CFO or marketing director), keywords (name or job title, every word must match; prefer titles), seniority, function, emirate, industry (of their company), size (company size band), employees_min/max (their company's exact headcount), has.",
    "- companies: Filters: keywords (company name or domain), emirate (headquarters), industry, size, employees_min/max, founded_min/max (year), has.",
    "- local: local businesses (shops, restaurants, gyms, clinics…). Filters: keywords (name or category), emirate, category, has, has_not (details the business must NOT have on file, e.g. 'restaurants without a website' = has_not ['website']; 'no social media' = has_not instagram, facebook, tiktok, x, linkedin, youtube, snapchat, pinterest). Areas within an emirate can't be set by you: put them in unsupported. has_not is for local only; leave it empty for people and companies. rating_min (minimum average rating, one of 3, 3.5, 4, 4.5) and reviews_min (minimum number of reviews, one of 10, 50, 100, 500, 1000: round a request down to the nearest, e.g. 'with 50 reviews' = 50, 'at least 200 reviews' = 100) are local only; otherwise null.",
    `Allowed seniority ids: ${ids(SENIORITY)}.`,
    `Allowed function ids: ${ids(FUNCTIONS)}.`,
    `Allowed emirate ids: ${ids(v.emirates)}. "UAE" or "the Emirates" means no emirate filter.`,
    `Allowed size ids: ${SIZE_BANDS.map((s) => s.id).join(", ")}.`,
    `Allowed industry values (copy exactly): ${v.industries.length ? v.industries.join(" | ") : "none available"}.`,
    `Allowed local category ids: ${v.categories.length ? ids(v.categories) : "none available"}.`,
    `Allowed has values: people: ${PEOPLE_FLAGS.join(", ")}; companies: ${COMPANY_FLAGS.join(", ")}; local: ${LOCAL_FLAGS.join(", ")}.`,
    "Rules: use only the ids and values listed above; leave a list empty rather than guess. Prefer seniority/function over keywords for roles (CEO, founder, managing director = c_suite or founder/owner; several different titles = seniority and function, not keywords). 'IT' means function information_technology for people, and the closest allowed industry for companies. Use include for wanted values and exclude for 'not'/'except'. Put anything you cannot express with these filters in unsupported (short phrases) and say so in reply, suggesting the closest thing you can do.",
    "task: what else the user wants, besides filters (default none). lookalike = companies similar to a named company (target = that name as typed; set product companies, leave filters empty: the server builds them from the company's record). research = a summary of a named company (target = name). list_analyze = analyse one of the user's saved lists (target = list name as typed, or empty for 'this list'). list_create = create a list (new_name). list_rename = rename a list (target = current name, new_name). list_add_selected = add the records the user selected to a list (target = list name). list_show = show the user's lists. compare = compare the current/requested segment (the filters) with a second one: compare_include holds ONLY the facets that differ in the second segment (e.g. emirate ['AE-AZ']), compare_employees_* a different headcount range. gaps = what data is missing or can't be filtered; fields = the fields asked about in a few words (e.g. 'revenue', 'verified email', 'website'). export_prep = the user wants to export or download. lead_update = change the lead status, owner or follow-up date of the records the user selected ('mark these as contacted', 'assign these leads to Ali', 'add a follow-up for next Monday'): lead_status = the new status or empty; target = the teammate's name as typed, 'me', or 'nobody' to unassign, or empty; follow_up = the date as YYYY-MM-DD using TODAY from CURRENT_STATE, or 'clear', or empty. lead_show = show leads on the pipeline ('show my overdue follow-ups', 'leads in Meeting'): lead_status, lead_view (overdue, today, week) and target ('me' for my leads) as asked. Leads never change without the user confirming. For any task other than none, keep the current filters unless the user changes them, and keep reply short: the server writes the answer from real data. Never invent names, numbers or company facts.",
    "action: search when the filters express the request; clarify when it is too vague to search (ask one short question, keep the current filters); unsupported when nothing in it can be searched (explain and suggest an alternative). The search cannot sort by anything but name and cannot search by revenue in words, technologies, funding, hiring or news.",
  ].join("\n");
}

/** The user part: the current state (from the URL) and the recent conversation. Nothing else. */
export function userPrompt(state: { product: Product | null; params: string; today?: string }, turns: Turn[], message: string): string {
  const history = turns
    .slice(-MAX_TURNS)
    .map((t) => `${t.role === "user" ? "User" : "Habibi"}: ${t.text.slice(0, MAX_MESSAGE)}`)
    .join("\n");
  return [`CURRENT_STATE: ${JSON.stringify({ product: state.product, filters: state.params, ...(state.today ? { today: state.today } : {}) })}`, history ? `CONVERSATION:\n${history}` : "CONVERSATION: (none)", `LATEST_MESSAGE: ${message}`].join("\n\n");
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
  task: Task;
  /** A company or list name exactly as the customer typed it (resolved by the server, never trusted). */
  target: string;
  newName: string;
  fields: string[];
  /** compare: the second segment's URL query (the first one's filters with the differences applied). */
  compareParams: string;
  /** lead_update / lead_show: what to change or show (validated again by the server tools). */
  lead: { status: (typeof LEAD_STATUSES)[number] | null; followUp: string; view: (typeof LEAD_VIEWS)[number] | null };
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
  const task: Task = TASKS.includes(raw.task as Task) ? (raw.task as Task) : "none";
  const titles = strs(raw.titles) ?? [];
  const fieldsAsked = (strs(raw.fields) ?? []).map((f) => cleanText(f, 40)).filter(Boolean).slice(0, 8);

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
  const titleList = [...new Set(titles.map((t) => cleanText(t, 60).replace(/[^\p{L}\p{N}\s.&'-]/gu, "").trim().toLowerCase()).filter(Boolean))].slice(0, 5);
  if (titleList.length) {
    if (p === "people") params.set("title", titleList.join(","));
    else ignored.push("job titles (people only)");
  }

  const keepFor = (f: Facet, vals: string[], note = true) => {
    const used = PRODUCT_FACETS[p].includes(f);
    const out: string[] = [];
    for (const val of vals.slice(0, MAX_VALUES)) {
      if (!used) {
        if (note) ignored.push(`${f} filter (not available for ${p === "local" ? "local businesses" : p})`);
      } else if (!allowed[f].has(val)) {
        if (note) ignored.push(`${f} "${cleanText(val, 40)}"`);
      } else if (!out.includes(val)) out.push(val);
    }
    return out;
  };
  for (const f of FACETS) {
    const inc = strs(raw.include[f]);
    const exc = strs(raw.exclude[f]);
    if (!inc || !exc) return null;
    const keep = (vals: string[]) => keepFor(f, vals);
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
  // "Doesn't have" (Opportunity Finder, founder 2026-12-20): local businesses only. A detail asked for
  // as both "has" and "doesn't have" can't match anything, so "has" wins and the other is reported.
  const missing: string[] = [];
  for (const h of strs(raw.has_not) ?? []) {
    if (p !== "local" || !(LOCAL_FLAGS as readonly string[]).includes(h)) ignored.push(`"doesn't have ${cleanText(h, 30)}" (local businesses only)`);
    else if (flags.includes(h)) ignored.push(`"doesn't have ${cleanText(h, 30)}" (also asked to have it)`);
    else if (!missing.includes(h)) missing.push(h);
  }
  if (missing.length) params.set("has_not", missing.join(","));
  // Rating and reviews (local only): the nearest offered step at or below what was asked.
  const step = (v: unknown, steps: readonly number[], what: string) => {
    if (v === null || v === undefined) return;
    if (p !== "local") return void ignored.push(`${what} (local businesses only)`);
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return void ignored.push(what);
    const s = [...steps].reverse().find((x) => x <= v);
    if (s === undefined) return void ignored.push(`${what} below ${steps[0]}`);
    params.set(what === "minimum rating" ? "rating_min" : "reviews_min", String(s));
  };
  step(raw.rating_min, RATING_STEPS, "minimum rating");
  step(raw.reviews_min, REVIEW_STEPS, "minimum reviews");

  const range = (key: "employees" | "founded", lo: unknown, hi: unknown, limits: [number, number]) => {
    const ok = (x: unknown) => x === null || (typeof x === "number" && Number.isInteger(x) && x >= limits[0] && x <= limits[1]);
    if (!ok(lo) || !ok(hi)) return void ignored.push(`${key} range`);
    if (lo === null && hi === null) return;
    if (p === "local" || (key === "founded" && p !== "companies")) return void ignored.push(`${key} range (${key === "founded" ? "companies" : "people and companies"} only)`);
    let [a, b] = [lo as number | null, hi as number | null];
    if (a !== null && b !== null && a > b) [a, b] = [b, a];
    params.set(key, `${a ?? ""}-${b ?? ""}`);
  };
  range("employees", raw.employees_min, raw.employees_max, [0, 10_000_000]);
  range("founded", raw.founded_min, raw.founded_max, [1800, new Date().getUTCFullYear()]);

  // compare: segment B = segment A with the facets that differ replaced (validated the same way).
  let compareParams = "";
  if (task === "compare") {
    const b = new URLSearchParams(params);
    const ci = isObj(raw.compare_include) ? raw.compare_include : {};
    let changed = false;
    for (const f of FACETS) {
      const vals = keepFor(f, strs(ci[f]) ?? [], false);
      if (vals.length) {
        b.set(f, vals.join(","));
        b.delete(`${f}_not`);
        changed = true;
      }
    }
    const ok = (x: unknown) => x === null || x === undefined || (typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 10_000_000);
    const lo = raw.compare_employees_min, hi = raw.compare_employees_max;
    if (p !== "local" && ok(lo) && ok(hi) && (typeof lo === "number" || typeof hi === "number")) {
      b.set("employees", `${typeof lo === "number" ? lo : ""}-${typeof hi === "number" ? hi : ""}`);
      changed = true;
    }
    compareParams = changed ? b.toString() : "";
  }

  const reply = cleanText(raw.reply, 400) || (action === "search" ? "Here's what I found." : "Could you tell me a bit more?");
  return {
    action,
    product: p,
    reply,
    params: action === "unsupported" ? "" : params.toString(),
    ignored: [...new Set(ignored)].slice(0, 10),
    task: action === "unsupported" ? "none" : task,
    target: typeof raw.target === "string" ? cleanText(raw.target, 80) : "",
    newName: typeof raw.new_name === "string" ? cleanText(raw.new_name, 80) : "",
    fields: fieldsAsked,
    compareParams,
    lead: {
      status: LEAD_STATUSES.includes(raw.lead_status as (typeof LEAD_STATUSES)[number]) ? (raw.lead_status as (typeof LEAD_STATUSES)[number]) : null,
      followUp: typeof raw.follow_up === "string" ? cleanText(raw.follow_up, 40) : "",
      view: LEAD_VIEWS.includes(raw.lead_view as (typeof LEAD_VIEWS)[number]) ? (raw.lead_view as (typeof LEAD_VIEWS)[number]) : null,
    },
  };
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
  if (product === "local") {
    for (const [k, steps] of [["rating_min", RATING_STEPS], ["reviews_min", REVIEW_STEPS]] as const) {
      const v = p.get(k);
      if (v && (steps as readonly number[]).map(String).includes(v)) out.set(k, v);
    }
    const hasNot = list(p.get("has_not")).filter((h) => (LOCAL_FLAGS as readonly string[]).includes(h) && !has.includes(h));
    if (hasNot.length) out.set("has_not", hasNot.join(","));
  }
  if (product === "people") {
    const titles = list(p.get("title")).slice(0, 5);
    if (titles.length) out.set("title", titles.join(","));
    const r = parseRange(p.get("employees"));
    if (r) out.set("employees", `${r.min ?? ""}-${r.max ?? ""}`);
  }
  if (product === "companies")
    for (const k of ["employees", "founded"]) {
      const r = parseRange(p.get(k));
      if (r) out.set(k, `${r.min ?? ""}-${r.max ?? ""}`);
    }
  return out.toString();
}
