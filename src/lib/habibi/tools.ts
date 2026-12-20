// Habibi's server-side tools (C-79). Each one is a fixed, validated operation on UAEGTM's own data,
// run under the customer's session and workspace permissions. The AI model never runs these, never
// writes SQL and never sees their results: it only names a task and its arguments, and the server
// writes the answer from these results. Nothing here reveals contact values, exports, spends or
// reserves credits; list changes are only *proposed* here and run later through the existing list
// actions after the customer confirms.
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";
import type { Db } from "@/lib/db/types";
import { listLists, type List, type ListKind } from "@/lib/lists/service";
import { normalizeName } from "@/lib/reference/normalize";
import { COMPANY_FLAG_BITS, COMPANY_FLAGS, PEOPLE_FLAG_BITS, PEOPLE_FLAGS } from "@/lib/search/b2b-index";
import type { CompanyHit } from "@/lib/search/b2b-types";
import type { CategoryMatcher } from "@/lib/search/category-words";
import { D1CompanySearch, D1PeopleSearch } from "@/lib/search/d1-b2b";
import { D1LocalSearch, type PrivacyGuard } from "@/lib/search/d1-local";
import { FLAG_BITS as LOCAL_FLAG_BITS } from "@/lib/search/local-index";
import type { Count, LocalQuery } from "@/lib/search/types";
import { companyQueryFromParams, list, parseRange, peopleQueryFromParams, titlesOf } from "@/lib/search/url-state";
import { can } from "@/lib/workspaces/authz";
import type { Actor, Role } from "@/lib/workspaces/model";
import type { Product, Vocabulary } from "./interpret";

export type ToolCtx = {
  core: Db;
  b2b: Db;
  local: Db;
  guard: PrivacyGuard;
  categoryWords?: CategoryMatcher;
  actor: Actor;
  role: Role;
  workspaceId: string;
  vocab: Vocabulary;
  /** The person's calendar day in their time zone (lead follow-ups). */
  today?: string;
};

export type Row = { label: string; count: number; id?: string | null };
export type Segment = { label: string; params: string; total: Count; sections: { title: string; rows: Row[] }[] };
export type Card =
  | { kind: "applied"; product: Product; items: { label: string; value: string }[]; total: Count | null }
  | { kind: "suggestions"; product: Product; items: { label: string; params: string }[] }
  | { kind: "options"; title: string; items: { label: string; message: string }[] }
  | { kind: "lookalike"; company: { name: string; href: string }; exact: string[]; approximate: string[]; missing: string[]; total: Count | null }
  | { kind: "research"; company: { name: string; href: string; facts: { label: string; value: string }[]; onFile: string[] }; missing: string[] }
  | { kind: "analysis"; list: { name: string; href: string; kind: ListKind }; total: number; found: number; sections: { title: string; rows: Row[] }[]; completeness: { label: string; have: number; missing: number }[]; duplicates: string | null }
  | { kind: "compare"; product: Product; a: Segment; b: Segment; overlap: { count: Count | null; note: string } }
  | { kind: "confirm"; summary: string; confirmLabel: string; request: Record<string, unknown>; done: string }
  | { kind: "gaps"; product: Product; rows: { field: string; status: "filter" | "stored" | "claim" | "none"; note: string }[]; missing: { label: string; count: Count }[] }
  | { kind: "export"; product: Product; columns: string[]; paidFields: string[]; steps: string[]; link: { label: string; href: string } | null }
  | { kind: "lists"; items: { name: string; href: string; count: number; kind: ListKind }[] }
  | { kind: "link"; label: string; href: string };

export type ToolAnswer = { reply: string; cards: Card[]; params?: string; product?: Product };

const n = (x: number) => x.toLocaleString("en-US");
const countText = (c: Count) => `${c.kind === "at_least" ? "at least " : c.kind === "estimate" ? "about " : ""}${n(c.value)}`;
const KIND_OF: Record<Product, ListKind> = { people: "people", companies: "companies", local: "businesses" };
const PRODUCT_OF: Record<ListKind, Product> = { people: "people", companies: "companies", businesses: "local" };
const PAGE: Record<Product, string> = { people: "/app/people", companies: "/app/companies", local: "/app/search" };
const NOUN: Record<Product, string> = { people: "people", companies: "companies", local: "local businesses" };

const FLAG_LABELS: Record<string, string> = {
  email: "Email on file",
  work_email: "Business email on file",
  direct_phone: "Direct phone on file",
  linkedin: "LinkedIn on file",
  company_phone: "Company phone on file",
  email_reported_verified: "Email the source reports as verified",
  website: "Website",
  phone: "Phone",
  generic_email: "General email",
  facebook: "Facebook",
  x: "X",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  youtube: "YouTube",
  tiktok: "TikTok",
  pinterest: "Pinterest",
  snapchat: "Snapchat",
  telegram: "Telegram",
};

// ---------- labels and explanation of a filter state (pure) ----------

export function labeler(v: Vocabulary) {
  const maps: Record<string, Map<string, string>> = {
    seniority: new Map(SENIORITY.map((o) => [o.id, o.label])),
    function: new Map(FUNCTIONS.map((o) => [o.id, o.label])),
    emirate: new Map(v.emirates.map((o) => [o.id, o.label])),
    industry: new Map(v.industries.map((x) => [x, x])),
    size: new Map(SIZE_BANDS.map((o) => [o.id, o.label])),
    category: new Map(v.categories.map((o) => [o.id, o.label])),
  };
  return (facet: string, id: string | null) => (id === null ? "Not on file" : (maps[facet]?.get(id) ?? id));
}

const FACET_TITLES: Record<string, string> = { seniority: "Seniority", function: "Job function", emirate: "Emirate", industry: "Industry", size: "Company size", category: "Category" };

/** The filters a URL query really applies, in words (the explanation always comes from the params). */
export function explain(product: Product, params: string, v: Vocabulary): { label: string; value: string }[] {
  const p = new URLSearchParams(params);
  const label = labeler(v);
  const out: { label: string; value: string }[] = [];
  const q = p.get("q");
  if (q) out.push({ label: "Keywords", value: q });
  const titles = product === "people" ? titlesOf(p) : undefined;
  if (titles?.length) out.push({ label: "Job title", value: titles.join(" or ") });
  for (const f of ["seniority", "function", "emirate", "industry", "size", "category"]) {
    const inc = list(p.get(f));
    const exc = list(p.get(`${f}_not`));
    const name = f === "emirate" && product === "companies" ? "Headquarters" : f === "emirate" && product === "people" ? "Location" : FACET_TITLES[f];
    if (inc.length) out.push({ label: name, value: inc.map((x) => label(f, x)).join(" or ") });
    if (exc.length) out.push({ label: `${name} (excluded)`, value: exc.map((x) => label(f, x)).join(", ") });
  }
  for (const [k, name] of [["employees", product === "people" ? "Company headcount" : "Employees"], ["founded", "Founded"], ["revenue", "Annual revenue (AED)"]] as const) {
    const r = parseRange(p.get(k));
    if (r) out.push({ label: name, value: r.min !== undefined && r.max !== undefined ? `${n(r.min)}–${n(r.max)}` : r.min !== undefined ? `${n(r.min)}+` : `up to ${n(r.max!)}` });
  }
  const has = list(p.get("has"));
  if (has.length) out.push({ label: "Must have", value: has.map((h) => FLAG_LABELS[h] ?? h).join(" and ") });
  const hasNot = list(p.get("has_not"));
  if (hasNot.length) out.push({ label: "Doesn't have", value: hasNot.map((h) => FLAG_LABELS[h] ?? h).join(", ") });
  if (p.get("rating_min")) out.push({ label: "Rating", value: `${p.get("rating_min")}+ stars` });
  if (p.get("reviews_min")) out.push({ label: "Reviews", value: `${Number(p.get("reviews_min")).toLocaleString("en-US")}+` });
  return out;
}

// ---------- counts through the existing search services ----------

function localQuery(p: URLSearchParams): LocalQuery {
  const io = (k: string) => {
    const inc = list(p.get(k));
    const exc = list(p.get(`${k}_not`));
    return inc.length || exc.length ? { ...(inc.length ? { in: inc } : {}), ...(exc.length ? { out: exc } : {}) } : undefined;
  };
  const has = list(p.get("has")).filter((h) => h in LOCAL_FLAG_BITS);
  const hasNot = list(p.get("has_not")).filter((h) => h in LOCAL_FLAG_BITS && !has.includes(h));
  return { text: p.get("q") || undefined, categories: io("category"), emirates: io("emirate"), places: io("area"), flags: has.length || hasNot.length ? { ...(has.length ? { all: has as never } : {}), ...(hasNot.length ? { none: hasNot as never } : {}) } : undefined, ...(p.get("rating_min") ? { ratingMin: Number(p.get("rating_min")) } : {}), ...(p.get("reviews_min") ? { reviewsMin: Number(p.get("reviews_min")) } : {}) };
}

type Dist = { total: Count; facets: Record<string, Row[]> };
const FACETS_FOR: Record<Product, string[]> = { people: ["emirate", "industry", "size_band", "seniority"], companies: ["emirate", "industry", "size_band"], local: ["emirate", "category"] };
const FACET_KEY: Record<string, string> = { size_band: "size" };

/** Total and distributions for a filter state, from the same services the search pages use. */
export async function distribution(ctx: ToolCtx, product: Product, params: string, withFacets = true): Promise<Dist> {
  const p = new URLSearchParams(params);
  const label = labeler(ctx.vocab);
  const facets = withFacets ? FACETS_FOR[product] : [];
  let raw: { total: Count; facets: Partial<Record<string, { values: { value: string | null; count: number }[] }>> };
  if (product === "people") raw = await new D1PeopleSearch(ctx.b2b, ctx.guard).counts(peopleQueryFromParams(p, PEOPLE_FLAGS), facets as never);
  else if (product === "companies") raw = await new D1CompanySearch(ctx.b2b).counts(companyQueryFromParams(p, COMPANY_FLAGS), facets as never);
  else raw = (await new D1LocalSearch(ctx.local, ctx.guard, ctx.categoryWords).counts(localQuery(p), facets as never)) as never;
  const out: Record<string, Row[]> = {};
  for (const f of facets)
    out[f] = (raw.facets[f]?.values ?? [])
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((x) => ({ label: label(FACET_KEY[f] ?? f, x.value), count: x.count, id: x.value }));
  return { total: raw.total, facets: out };
}

const SECTION_TITLES: Record<string, string> = { emirate: "By emirate", industry: "By industry", size_band: "By company size", seniority: "By seniority", category: "By category" };
const sections = (d: Dist) => Object.entries(d.facets).filter(([, rows]) => rows.length).map(([f, rows]) => ({ title: SECTION_TITLES[f] ?? f, rows }));

// ---------- search explanation and suggestions ----------

export async function explainSearch(ctx: ToolCtx, product: Product, params: string, ignored: string[]): Promise<ToolAnswer> {
  const items = explain(product, params, ctx.vocab);
  const d = await distribution(ctx, product, params);
  const cards: Card[] = [{ kind: "applied", product, items, total: d.total }];
  const s = suggest(product, params, d);
  if (s.length) cards.push({ kind: "suggestions", product, items: s });
  const what = items.length ? `${items.length} ${items.length === 1 ? "filter" : "filters"} on ${NOUN[product]}` : `all ${NOUN[product]}`;
  const reply = `Applied ${what}: ${countText(d.total)} ${countText(d.total) === "1" ? "match" : "matches"}.${ignored.length ? ` Not applied: ${ignored.join("; ")}.` : ""}`;
  return { reply, cards };
}

/** Optional next filters, from the real distribution of the current results. Never applied by itself. */
export function suggest(product: Product, params: string, d: Dist): { label: string; params: string }[] {
  const p = new URLSearchParams(params);
  const out: { label: string; params: string }[] = [];
  const add = (label: string, key: string, value: string) => {
    const q = new URLSearchParams(p);
    q.set(key, value);
    out.push({ label, params: q.toString() });
  };
  const top = (f: string) => d.facets[f]?.find((r) => r.id);
  if (d.total.value === 0) return [];
  const has = list(p.get("has"));
  if (product === "people") {
    if (!has.includes("work_email")) add("Only people with a business email", "has", [...has, "work_email"].join(","));
    if (!p.get("employees") && !p.get("size")) add("Companies with 100+ employees", "employees", "100-");
    if (!p.get("industry") && top("industry")) add(`Industry: ${top("industry")!.label}`, "industry", top("industry")!.id!);
  } else if (product === "companies") {
    if (!p.get("employees") && !p.get("size")) add("50+ employees", "employees", "50-");
    if (!has.includes("website")) add("Only companies with a website", "has", [...has, "website"].join(","));
    if (!p.get("industry") && top("industry")) add(`Industry: ${top("industry")!.label}`, "industry", top("industry")!.id!);
  } else {
    if (!has.includes("website")) add("With a website", "has", [...has, "website"].join(","));
    if (!has.includes("phone")) add("With a phone number", "has", [...has, "phone"].join(","));
  }
  if (!p.get("emirate") && top("emirate")) add(`Only ${top("emirate")!.label}`, "emirate", top("emirate")!.id!);
  return out.filter((x) => !/=(&|$)/.test(x.params)).slice(0, 4);
}
// ---------- companies: find one by name, research, lookalikes ----------

const norm = (s: string) => normalizeName(s).replace(/\b(llc|l l c|fze|fzco|fz llc|dmcc|pjsc|psc|est|establishment|co|company|ltd|limited|group)\b/g, " ").replace(/\s+/g, " ").trim();

type Found = { ok: true; company: CompanyHit } | { ok: false; answer: ToolAnswer };
export async function findCompany(ctx: ToolCtx, name: string, again: (n: string) => string): Promise<Found> {
  const q = name.trim();
  if (!q) return { ok: false, answer: { reply: "Which company do you mean? Type its name as it appears in UAEGTM.", cards: [] } };
  const page = await new D1CompanySearch(ctx.b2b).search({ text: q, limit: 10 });
  const want = norm(q);
  const exact = page.items.filter((c) => norm(c.name) === want);
  const pick = exact.length === 1 ? exact[0] : page.items.length === 1 ? page.items[0] : null;
  if (pick) return { ok: true, company: pick };
  if (page.items.length === 0) return { ok: false, answer: { reply: `I couldn't find a company called "${q}" in UAEGTM's published companies. Check the spelling, or try its website domain.`, cards: [] } };
  const items = (exact.length ? exact : page.items).slice(0, 6);
  return {
    ok: false,
    answer: {
      reply: `I found ${items.length === 1 ? "one company" : "several companies"} matching "${q}". Which one do you mean?`,
      cards: [{ kind: "options", title: "Choose the company", items: items.map((c) => ({ label: `${c.name}${c.domain ? ` (${c.domain})` : ""}${c.hqEmirate ? ` · ${labeler(ctx.vocab)("emirate", c.hqEmirate)}` : ""}`, message: again(c.domain ?? c.name) })) }],
    },
  };
}

export async function research(ctx: ToolCtx, name: string): Promise<ToolAnswer> {
  const f = await findCompany(ctx, name, (x) => `Research ${x}`);
  if (!f.ok) return f.answer;
  const c = f.company;
  const label = labeler(ctx.vocab);
  const facts: { label: string; value: string }[] = [];
  const missing: string[] = [];
  const fact = (l: string, v: string | number | null | undefined, fmt?: (x: never) => string) => (v === null || v === undefined || v === "" ? missing.push(l) : facts.push({ label: l, value: fmt ? fmt(v as never) : String(v) }));
  fact("Industry", c.industry);
  fact("Headquarters", c.hqEmirate ? label("emirate", c.hqEmirate) : c.hqCountry);
  fact("Website domain", c.domain);
  fact("Employees", c.employees, (x: number) => n(x));
  fact("Company size", c.sizeBand ? label("size", c.sizeBand) : null);
  fact("Founded", c.foundedYear);
  fact("Annual revenue (AED)", c.annualRevenue, (x: number) => n(x));
  fact("Company type", c.companyType);
  facts.push({ label: "People in UAEGTM", value: n(c.people) });
  const onFile = c.flags.map((x) => (FLAG_LABELS[x] ?? x).replace(" on file", ""));
  return {
    reply: `Here's what UAEGTM has on ${c.name}. ${missing.length ? `Not on file: ${missing.join(", ")}.` : "Every summary field is on file."} This comes from our records only; nothing is looked up elsewhere.`,
    cards: [{ kind: "research", company: { name: c.name, href: `/app/companies/${c.id}`, facts, onFile }, missing }],
  };
}

const BAND_IDS = SIZE_BANDS.map((b) => b.id);
export async function lookalike(ctx: ToolCtx, name: string): Promise<ToolAnswer> {
  const f = await findCompany(ctx, name, (x) => `Find companies similar to ${x}`);
  if (!f.ok) return f.answer;
  const c = f.company;
  const label = labeler(ctx.vocab);
  const p = new URLSearchParams();
  const exact: string[] = [];
  const approximate: string[] = [];
  const missing: string[] = [];
  if (c.industry) {
    p.set("industry", c.industry);
    exact.push(`Same industry: ${c.industry}`);
  } else missing.push("industry");
  if (c.hqEmirate) {
    p.set("emirate", c.hqEmirate);
    exact.push(`Same headquarters emirate: ${label("emirate", c.hqEmirate)}`);
  } else missing.push("headquarters emirate");
  const i = c.sizeBand ? BAND_IDS.indexOf(c.sizeBand) : -1;
  if (i >= 0) {
    const bands = BAND_IDS.slice(Math.max(0, i - 1), i + 2);
    p.set("size", bands.join(","));
    approximate.push(`Similar size: ${bands.map((b) => label("size", b)).join(", ")} (its own band and the ones next to it)`);
  } else missing.push("company size");
  if (!exact.length && !approximate.length)
    return { reply: `${c.name} has no industry, location or size on file, so I can't build a similarity search from its record.`, cards: [{ kind: "lookalike", company: { name: c.name, href: `/app/companies/${c.id}` }, exact, approximate, missing, total: null }] };
  const params = p.toString();
  const d = await distribution(ctx, "companies", params, false);
  return {
    reply: `Companies like ${c.name}, matched on the attributes in its record (a rule-based match, not a trained model): ${countText(d.total)} ${d.total.value === 1 ? "company" : "companies"}, ${c.name} included.${missing.length ? ` Its record has no ${missing.join(" or ")}, so those weren't used.` : ""}`,
    cards: [{ kind: "lookalike", company: { name: c.name, href: `/app/companies/${c.id}` }, exact, approximate, missing, total: d.total }],
    params,
    product: "companies",
  };
}

// ---------- lists ----------

const LIST_KIND_WORD: Record<ListKind, string> = { people: "people", companies: "companies", businesses: "local businesses" };
async function myLists(ctx: ToolCtx): Promise<List[]> {
  const r = await listLists(ctx.core, ctx.actor, ctx.workspaceId);
  return r.ok ? r.lists : [];
}
const listName = (l: List) => (l.system === "saved" ? `Saved ${LIST_KIND_WORD[l.kind]}` : l.name);

/** Resolves a list by the name the customer typed: exact, then contains, then shared words. Never guesses between several. */
export async function resolveList(ctx: ToolCtx, typed: string, again: (name: string) => string): Promise<{ ok: true; list: List } | { ok: false; answer: ToolAnswer }> {
  const lists = await myLists(ctx);
  if (!lists.length) return { ok: false, answer: { reply: "You don't have any lists yet. Create one with \"Create a list called …\".", cards: [] } };
  const want = normalizeName(typed);
  const named = lists.map((l) => ({ l, n: normalizeName(listName(l)) }));
  let hits = want ? named.filter((x) => x.n === want) : [];
  if (!hits.length && want) hits = named.filter((x) => x.n.includes(want) || want.includes(x.n));
  if (!hits.length && want) {
    const words = want.split(" ").filter((w) => w.length > 2 && !["list", "the", "my", "and"].includes(w));
    hits = named.filter((x) => words.length > 0 && words.every((w) => x.n.includes(w)));
  }
  if (hits.length === 1) return { ok: true, list: hits[0].l };
  const choices = (hits.length ? hits.map((h) => h.l) : lists).slice(0, 6);
  return {
    ok: false,
    answer: {
      reply: hits.length ? `Several lists match "${typed}". Which one?` : want ? `I couldn't find a list called "${typed}". Which list do you mean?` : "Which list do you mean?",
      cards: [{ kind: "options", title: "Choose a list", items: choices.map((l) => ({ label: `${listName(l)} · ${n(l.itemCount)} ${LIST_KIND_WORD[l.kind]}`, message: again(listName(l)) })) }],
    },
  };
}

export async function showLists(ctx: ToolCtx): Promise<ToolAnswer> {
  const lists = await myLists(ctx);
  if (!lists.length) return { reply: "You don't have any lists yet.", cards: [] };
  const items = lists.slice(0, 10).map((l) => ({ name: listName(l), href: `/app/lists/${l.id}`, count: l.itemCount, kind: l.kind }));
  return { reply: `Your ${lists.length === 1 ? "list" : `${Math.min(lists.length, 10)} most recent lists`}:`, cards: [{ kind: "lists", items }] };
}

const CHUNK = 400;
async function chunks<T>(ids: string[], run: (part: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) out.push(...(await run(ids.slice(i, i + CHUNK))));
  return out;
}
const tally = (values: (string | null)[], label: (v: string | null) => string, top = 6): Row[] => {
  const m = new Map<string, number>();
  for (const v of values) m.set(label(v), (m.get(label(v)) ?? 0) + 1);
  return [...m].map(([l, c]) => ({ label: l, count: c })).sort((a, b) => b.count - a.count).slice(0, top);
};

/** Counts and completeness of one list, computed here from the search index (aggregates only). */
export async function analyzeList(ctx: ToolCtx, typed: string): Promise<ToolAnswer> {
  const r = await resolveList(ctx, typed, (x) => `Analyze my ${x} list`);
  if (!r.ok) return r.answer;
  const l = r.list;
  const { results } = await ctx.core.prepare("SELECT entity_ref FROM list_items WHERE list_id = ? LIMIT 10000").bind(l.id).all<{ entity_ref: string }>();
  const ids = results.map((x) => x.entity_ref.slice(x.entity_ref.indexOf(":") + 1));
  const label = labeler(ctx.vocab);
  const card: Extract<Card, { kind: "analysis" }> = { kind: "analysis", list: { name: listName(l), href: `/app/lists/${l.id}`, kind: l.kind }, total: ids.length, found: 0, sections: [], completeness: [], duplicates: null };
  const have = (rows: { flags: number }[], bit: number) => rows.filter((x) => (x.flags & bit) !== 0).length;
  if (l.kind === "people") {
    type P = { emirate: string | null; industry: string | null; size_band: string | null; seniority: string | null; title: string | null; company_id: string | null; flags: number };
    const rows = await chunks(ids, (part) => ctx.b2b.prepare("SELECT emirate, industry, size_band, seniority, title, company_id, flags FROM search_people WHERE visible = 1 AND contact_id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(part)).all<P>().then((x) => x.results));
    card.found = rows.length;
    card.sections = [
      { title: "By emirate", rows: tally(rows.map((x) => x.emirate), (v) => label("emirate", v)) },
      { title: "By industry", rows: tally(rows.map((x) => x.industry), (v) => label("industry", v)) },
      { title: "By seniority", rows: tally(rows.map((x) => x.seniority), (v) => label("seniority", v)) },
      { title: "By company size", rows: tally(rows.map((x) => x.size_band), (v) => label("size", v)) },
      { title: "Top job titles", rows: tally(rows.map((x) => x.title?.trim().toLowerCase() || null), (v) => v ?? "Not on file", 5) },
    ];
    card.completeness = [
      { label: "Email on file", have: have(rows, PEOPLE_FLAG_BITS.email), missing: rows.length - have(rows, PEOPLE_FLAG_BITS.email) },
      { label: "Business email", have: have(rows, PEOPLE_FLAG_BITS.work_email), missing: rows.length - have(rows, PEOPLE_FLAG_BITS.work_email) },
      { label: "Direct phone", have: have(rows, PEOPLE_FLAG_BITS.direct_phone), missing: rows.length - have(rows, PEOPLE_FLAG_BITS.direct_phone) },
      { label: "LinkedIn", have: have(rows, PEOPLE_FLAG_BITS.linkedin), missing: rows.length - have(rows, PEOPLE_FLAG_BITS.linkedin) },
      { label: "Industry", have: rows.filter((x) => x.industry).length, missing: rows.filter((x) => !x.industry).length },
    ];
    const companies = new Set(rows.map((x) => x.company_id).filter(Boolean)).size;
    card.duplicates = `Each person appears once (lists can't hold the same record twice). ${n(companies)} different ${companies === 1 ? "company" : "companies"}.`;
  } else if (l.kind === "companies") {
    type C = { hq_emirate: string | null; industry: string | null; size_band: string | null; employees: number | null; domain: string | null; flags: number };
    const rows = await chunks(ids, (part) => ctx.b2b.prepare("SELECT hq_emirate, industry, size_band, employees, domain, flags FROM search_companies WHERE visible = 1 AND company_id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(part)).all<C>().then((x) => x.results));
    card.found = rows.length;
    card.sections = [
      { title: "By headquarters emirate", rows: tally(rows.map((x) => x.hq_emirate), (v) => label("emirate", v)) },
      { title: "By industry", rows: tally(rows.map((x) => x.industry), (v) => label("industry", v)) },
      { title: "By company size", rows: tally(rows.map((x) => x.size_band), (v) => label("size", v)) },
    ];
    card.completeness = [
      ...(["website", "phone", "generic_email", "linkedin"] as const).map((f) => ({ label: FLAG_LABELS[f], have: have(rows, COMPANY_FLAG_BITS[f]), missing: rows.length - have(rows, COMPANY_FLAG_BITS[f]) })),
      { label: "Exact employee count", have: rows.filter((x) => x.employees !== null).length, missing: rows.filter((x) => x.employees === null).length },
    ];
    const domains = rows.map((x) => x.domain?.toLowerCase()).filter(Boolean) as string[];
    const dup = domains.length - new Set(domains).size;
    card.duplicates = dup ? `${n(dup)} ${dup === 1 ? "company shares" : "companies share"} a website domain with another company in this list (possible branches or duplicates; never merged automatically).` : "No two companies in this list share a website domain.";
  } else {
    type L = { emirate_code: string | null; primary_node_id: string | null; flags: number };
    const rows = await chunks(ids, (part) => ctx.local.prepare("SELECT emirate_code, primary_node_id, flags FROM search_local WHERE visible = 1 AND location_id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(part)).all<L>().then((x) => x.results));
    card.found = rows.length;
    card.sections = [
      { title: "By emirate", rows: tally(rows.map((x) => x.emirate_code), (v) => label("emirate", v)) },
      { title: "By category", rows: tally(rows.map((x) => x.primary_node_id), (v) => label("category", v)) },
    ];
    card.completeness = (["website", "phone", "email", "whatsapp", "instagram"] as const).map((f) => ({ label: FLAG_LABELS[f] ?? f, have: have(rows, LOCAL_FLAG_BITS[f]), missing: rows.length - have(rows, LOCAL_FLAG_BITS[f]) }));
  }
  card.sections = card.sections.filter((s) => s.rows.length);
  const gone = card.total - card.found;
  const weakest = [...card.completeness].sort((a, b) => b.missing - a.missing)[0];
  return {
    reply: `${card.list.name}: ${n(card.total)} ${LIST_KIND_WORD[l.kind]}${gone ? `, of which ${n(gone)} ${gone === 1 ? "is" : "are"} no longer available` : ""}.${weakest && weakest.missing ? ` Biggest gap: ${n(weakest.missing)} without ${weakest.label.toLowerCase().replace(" on file", "")}.` : ""}`,
    cards: [card],
  };
}

export async function proposeCreate(ctx: ToolCtx, name: string, product: Product): Promise<ToolAnswer> {
  if (!can(ctx.role, "lists.manage")) return { reply: "Your role in this workspace can't manage lists.", cards: [] };
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean) return { reply: "What should the new list be called?", cards: [] };
  const kind = KIND_OF[product];
  const same = (await myLists(ctx)).find((l) => l.kind === kind && normalizeName(l.name) === normalizeName(clean));
  if (same) return { reply: `You already have a ${LIST_KIND_WORD[kind]} list called "${same.name}", so I won't create another one.`, cards: [{ kind: "lists", items: [{ name: same.name, href: `/app/lists/${same.id}`, count: same.itemCount, kind }] }] };
  return {
    reply: `I'll create a ${LIST_KIND_WORD[kind]} list called "${clean}", visible to your whole workspace. Confirm below.`,
    cards: [{ kind: "confirm", summary: `Create the ${LIST_KIND_WORD[kind]} list "${clean}" (shared with the workspace).`, confirmLabel: "Create list", request: { action: "list.create", name: clean, kind, visibility: "workspace" }, done: `Created "${clean}".` }],
  };
}

export async function proposeRename(ctx: ToolCtx, typed: string, newName: string): Promise<ToolAnswer> {
  const r = await resolveList(ctx, typed, (x) => `Rename my ${x} list to ${newName || "…"}`);
  if (!r.ok) return r.answer;
  const clean = newName.trim().replace(/\s+/g, " ");
  if (r.list.system) return { reply: "Your Saved list can't be renamed.", cards: [] };
  if (!r.list.canManage) return { reply: `Only the person who created "${r.list.name}" or a workspace owner or admin can rename it.`, cards: [] };
  if (!clean) return { reply: `What should "${r.list.name}" be renamed to?`, cards: [] };
  return {
    reply: `Rename "${r.list.name}" to "${clean}"? Confirm below.`,
    cards: [{ kind: "confirm", summary: `Rename "${r.list.name}" to "${clean}".`, confirmLabel: "Rename list", request: { action: "list.rename", listId: r.list.id, name: clean }, done: `Renamed to "${clean}".` }],
  };
}

export async function proposeAdd(ctx: ToolCtx, typed: string, selected: string[]): Promise<ToolAnswer> {
  if (!selected.length) return { reply: "Select the records first (tick them in the results), then ask me again.", cards: [] };
  const r = await resolveList(ctx, typed, (x) => `Add the selected records to my ${x} list`);
  if (!r.ok) return r.answer;
  const prefix = r.list.kind === "people" ? "b2b:ct_" : r.list.kind === "companies" ? "b2b:co_" : "local:loc_";
  const fit = selected.filter((s) => s.startsWith(prefix));
  if (!fit.length) return { reply: `"${listName(r.list)}" holds ${LIST_KIND_WORD[r.list.kind]}, and none of your selected records are ${LIST_KIND_WORD[r.list.kind]}.`, cards: [] };
  const already = await ctx.core.prepare("SELECT COUNT(*) AS n FROM list_items WHERE list_id = ? AND entity_ref IN (SELECT value FROM json_each(?))").bind(r.list.id, JSON.stringify(fit)).first<{ n: number }>();
  const dup = already?.n ?? 0;
  if (dup === fit.length) return { reply: `All ${n(fit.length)} selected records are already in "${listName(r.list)}".`, cards: [] };
  return {
    reply: `Add ${n(fit.length - dup)} selected ${LIST_KIND_WORD[r.list.kind]} to "${listName(r.list)}"?${dup ? ` ${n(dup)} ${dup === 1 ? "is" : "are"} already in it and won't be added twice.` : ""}`,
    cards: [{ kind: "confirm", summary: `Add ${n(fit.length - dup)} ${LIST_KIND_WORD[r.list.kind]} to "${listName(r.list)}".`, confirmLabel: "Add to list", request: { action: "list.add", listId: r.list.id, refs: fit }, done: `Added to "${listName(r.list)}".` }],
  };
}

// ---------- comparison ----------

/** The records in both segments, as one filter state, or a reason it can't be expressed. */
export function intersect(a: string, b: string): { params: string } | { none: string } | { unknown: string } {
  const A = new URLSearchParams(a);
  const B = new URLSearchParams(b);
  const out = new URLSearchParams();
  const keys = new Set([...A.keys(), ...B.keys()]);
  for (const k of keys) {
    const x = A.get(k);
    const y = B.get(k);
    if (k === "q" || k === "title") {
      if (x && y && x !== y) return { unknown: "the two segments use different keywords or titles" };
      out.set(k, (x ?? y)!);
    } else if (k.endsWith("_not") || k === "has") out.set(k, [...new Set([...list(x), ...list(y)])].join(","));
    else if (["employees", "founded", "revenue"].includes(k)) {
      const r1 = parseRange(x) ?? {};
      const r2 = parseRange(y) ?? {};
      const lo = Math.max(r1.min ?? -Infinity, r2.min ?? -Infinity);
      const hi = Math.min(r1.max ?? Infinity, r2.max ?? Infinity);
      if (lo > hi) return { none: `the ${k} ranges don't overlap` };
      out.set(k, `${Number.isFinite(lo) ? lo : ""}-${Number.isFinite(hi) ? hi : ""}`);
    } else if (["sort", "per"].includes(k)) continue;
    else {
      const both = x && y ? list(x).filter((v) => list(y).includes(v)) : list(x ?? y);
      if (x && y && !both.length) return { none: `each record has one ${k === "size" ? "company size" : k}, and the two segments ask for different ones` };
      out.set(k, both.join(","));
    }
  }
  return { params: out.toString() };
}

export async function compare(ctx: ToolCtx, product: Product, a: string, b: string): Promise<ToolAnswer> {
  if (!b || a === b) return { reply: "What should I compare this search with? For example: \"Compare with Abu Dhabi\" or \"Compare 50–100 employees with 100–500\".", cards: [] };
  const describe = (p: string) => explain(product, p, ctx.vocab).map((i) => `${i.label}: ${i.value}`).join(" · ") || `All ${NOUN[product]}`;
  const [da, db] = await Promise.all([distribution(ctx, product, a), distribution(ctx, product, b)]);
  const x = intersect(a, b);
  let overlap: { count: Count | null; note: string };
  if ("none" in x) overlap = { count: { value: 0, kind: "exact" }, note: `No overlap: ${x.none}.` };
  else if ("unknown" in x) overlap = { count: null, note: `Overlap not calculated: ${x.unknown}.` };
  else {
    const di = await distribution(ctx, product, x.params, false);
    overlap = { count: di.total, note: "Records that match both segments." };
  }
  const seg = (label: string, params: string, d: Dist): Segment => ({ label, params, total: d.total, sections: sections(d) });
  return {
    reply: `Segment A: ${countText(da.total)} ${NOUN[product]}. Segment B: ${countText(db.total)}. ${overlap.count ? `In both: ${countText(overlap.count)}.` : overlap.note}`,
    cards: [{ kind: "compare", product, a: seg(describe(a), a, da), b: seg(describe(b), b, db), overlap }],
  };
}

// ---------- data gaps ----------

type Field = { field: string; words: RegExp; status: "filter" | "stored" | "claim" | "none"; note: string };
const CATALOG: Record<Product, Field[]> = {
  people: [
    { field: "Job title", words: /title|role|position/, status: "filter", note: "Job titles filter (any of up to 5)." },
    { field: "Seniority and job function", words: /senior|function|department/, status: "filter", note: "Seniority and Job function filters." },
    { field: "Location (emirate)", words: /emirate|location|city|dubai|abu dhabi/, status: "filter", note: "Location filter." },
    { field: "Company industry, size and headcount", words: /industry|size|headcount|employee/, status: "filter", note: "Industry, Employer size and Headcount filters (from the employer's record)." },
    { field: "Email", words: /\bemail|e-mail/, status: "filter", note: "\"Email on file\" and \"Business email on file\" filters; the address itself is revealed with credits." },
    { field: "Verified email", words: /verif/, status: "claim", note: "UAEGTM doesn't verify emails yet. A filter shows emails the source reported as verified: that's the source's claim, not our check." },
    { field: "Direct phone", words: /phone|mobile|number/, status: "filter", note: "\"Direct phone on file\" filter; revealed with credits." },
    { field: "LinkedIn", words: /linkedin/, status: "filter", note: "\"LinkedIn on file\" filter. The profile address isn't listed in results." },
    { field: "Revenue", words: /revenue|turnover|sales volume/, status: "none", note: "Not for people. Companies have an Annual revenue filter (AED) where the company record has it." },
    { field: "Technologies, funding, hiring, news", words: /tech|stack|fund|hiring|job post|news|intent/, status: "none", note: "UAEGTM has no technology, funding, hiring or news data." },
  ],
  companies: [
    { field: "Industry", words: /industry|sector/, status: "filter", note: "Industry filter." },
    { field: "Size and employees", words: /size|employee|headcount|staff/, status: "filter", note: "Company size and Employees (exact count) filters; companies without an exact count never match a range." },
    { field: "Annual revenue", words: /revenue|turnover/, status: "filter", note: "Annual revenue filter (AED), only where the record has a figure; unknown revenue never matches." },
    { field: "Founded year", words: /found|established|age/, status: "filter", note: "Founded filter." },
    { field: "Headquarters emirate", words: /emirate|location|headquarter|hq|city/, status: "filter", note: "Headquarters filter." },
    { field: "Website, LinkedIn, Facebook, X", words: /website|site|linkedin|facebook|twitter|\bx\b|social|handle/, status: "filter", note: "Handles filters (on file or not)." },
    { field: "General email and main phone", words: /email|phone|number|contact/, status: "filter", note: "Email and Contact details filters; values are revealed with credits." },
    { field: "Verified email", words: /verif/, status: "none", note: "UAEGTM doesn't verify company emails yet." },
    { field: "Company type", words: /type|legal|llc|free ?zone|mainland/, status: "stored", note: "Shown on the company profile where known; not a filter yet." },
    { field: "Technologies, funding, hiring, news", words: /tech|stack|fund|hiring|job post|news|intent/, status: "none", note: "UAEGTM has no technology, funding, hiring or news data." },
  ],
  local: [
    { field: "Category", words: /category|type|kind|restaurant|gym|salon/, status: "filter", note: "Category filter." },
    { field: "Emirate and area", words: /emirate|area|location|city|neighbou?rhood/, status: "filter", note: "Emirate and Area filters." },
    { field: "Website, email, phone, WhatsApp, social", words: /website|email|phone|whatsapp|instagram|facebook|social|tiktok|contact/, status: "filter", note: "\"Has\" filters (on file or not). Local business contact details have no reveal yet." },
    { field: "Opening hours", words: /hour|open/, status: "stored", note: "On the business profile where known; not a filter." },
    { field: "Ratings and reviews", words: /rating|review|star/, status: "none", note: "UAEGTM has no ratings or reviews." },
    { field: "Revenue, size, owner", words: /revenue|size|employee|owner/, status: "none", note: "Not available for local businesses." },
  ],
};
const GAP_FLAGS: Record<Product, string[]> = { people: ["email", "work_email", "direct_phone", "linkedin"], companies: ["website", "phone", "generic_email", "linkedin"], local: ["website", "phone", "email", "whatsapp"] };

export async function gaps(ctx: ToolCtx, product: Product, params: string, asked: string[]): Promise<ToolAnswer> {
  const catalog = CATALOG[product];
  const wanted = asked.length ? catalog.filter((f) => asked.some((a) => f.words.test(a.toLowerCase()))) : [];
  const unknown = asked.filter((a) => !catalog.some((f) => f.words.test(a.toLowerCase())));
  const rows = (wanted.length ? wanted : catalog).map(({ field, status, note }) => ({ field, status, note }));
  for (const u of unknown) rows.push({ field: u, status: "none", note: `UAEGTM has no "${u}" field for ${NOUN[product]}.` });
  const p = new URLSearchParams(params);
  const has = list(p.get("has"));
  const base = await distribution(ctx, product, params, false);
  const missing: { label: string; count: Count }[] = [];
  if (base.total.value > 0)
    await Promise.all(
      GAP_FLAGS[product].filter((f) => !has.includes(f)).map(async (f) => {
        const q = new URLSearchParams(p);
        q.set("has", [...has, f].join(","));
        const w = await distribution(ctx, product, q.toString(), false);
        if (base.total.kind === "exact" && w.total.kind === "exact") missing.push({ label: `Without ${(FLAG_LABELS[f] ?? f).toLowerCase().replace(" on file", "")}`, count: { value: base.total.value - w.total.value, kind: "exact" } });
      }),
    );
  return {
    reply: `In this search (${countText(base.total)} ${NOUN[product]}): ${base.total.value === 0 ? "no records, so there's nothing missing to count" : missing.length ? missing.map((m) => `${n(m.count.value)} ${m.label.toLowerCase()}`).join(", ") : "missing counts aren't exact here, so I haven't shown them"}.${unknown.length ? ` Not in UAEGTM: ${unknown.join(", ")}.` : ""}`,
    cards: [{ kind: "gaps", product, rows, missing }],
  };
}

// ---------- export preparation (no export, no reveal, no credits) ----------

const COLUMNS: Record<Product, string[]> = {
  people: ["Full name", "Title", "Seniority", "Function", "Company", "Company domain", "City", "Emirate", "Country"],
  companies: ["Name", "Domain", "Website", "Industry", "Employees", "Size", "Founded", "City", "Emirate", "Country"],
  local: [],
};
export async function exportPrep(ctx: ToolCtx, product: Product, params: string, selected: string[], typedList: string): Promise<ToolAnswer> {
  if (!can(ctx.role, "exports.create")) return { reply: "Your role in this workspace can't export. Ask an owner or admin.", cards: [] };
  if (product === "local") return { reply: "Exports cover people and companies. Local businesses can't be exported yet.", cards: [] };
  const paidFields = product === "people" ? ["Email", "Direct phone"] : ["General email", "Main phone"];
  const steps: string[] = [];
  let link: { label: string; href: string } | null = null;
  let count = "";
  if (typedList) {
    const r = await resolveList(ctx, typedList, (x) => `Prepare my ${x} list for export`);
    if (!r.ok) return r.answer;
    if (PRODUCT_OF[r.list.kind] !== product && r.list.kind !== "people" && r.list.kind !== "companies") return { reply: "That list holds local businesses, which can't be exported yet.", cards: [] };
    count = `${n(r.list.itemCount)} records in "${listName(r.list)}"`;
    link = { label: `Open ${listName(r.list)}`, href: `/app/lists/${r.list.id}` };
    steps.push("Open the list and choose Export.");
  } else if (selected.length) {
    const fit = selected.filter((s) => s.startsWith(product === "people" ? "b2b:ct_" : "b2b:co_"));
    count = `${n(fit.length)} selected ${NOUN[product]}`;
    steps.push("Use Export in the bar above the selected results.");
  } else {
    const d = await distribution(ctx, product, params, false);
    count = `${countText(d.total)} ${NOUN[product]} in this search`;
    steps.push("Select the records you want (or add them to a list), then choose Export.");
    link = { label: "Open in full search", href: `${PAGE[product]}${params ? `?${params}` : ""}` };
  }
  steps.push(`Pick the fields. ${paidFields.join(" and ")} need credits for details not yet unlocked in your workspace; the export shows the exact cost before you confirm.`, "Nothing is charged until you confirm in the export window.");
  return {
    reply: `Ready to export ${count}. I don't run exports or spend credits: you review and confirm in the export window.`,
    cards: [{ kind: "export", product, columns: COLUMNS[product], paidFields, steps, link }],
  };
}
