/**
 * Industry page redesign (C-115): what each industry page adds on top of its content (industries.ts).
 *
 * - opens: which search the hero screenshot opens on (the record type that suits the sector best).
 * - find: for each market segment (same order as industries.ts), the search that reaches it: which
 *   search and which keywords. The category list is only filled in for one sector so far, so segments
 *   are reached by keyword, never by a category filter we don't have.
 * - scenarios: for each use case (same order), the search and the exact filters, written with the
 *   app's own filter names (FILTER_NAMES). The first scenario also drives the broad-to-targeted demo.
 *
 * No counts, no coverage claims. Filters are examples of what to set, not promises of results.
 */
import type { IndustryContent } from "./industries";
import { professionalFor } from "./professionals";
import type { CompanyShotRow, LocalShotRow, PersonShotRow, ShotFacet, ShotKind } from "./app-shots";
import { SHOTS } from "./app-shots";

export type Scenario = { kind: ShotKind; filters: string[] };
export type IndustryExtra = { opens: ShotKind; find: [ShotKind, string][]; scenarios: Scenario[] };

/** Filter names as the app shows them, per search (b2b-search.tsx, local-search.tsx). */
export const FILTER_NAMES: Record<ShotKind, readonly string[]> = {
  companies: ["Keywords", "Industry", "Company size", "HQ emirate", "HQ country", "Employees", "Annual revenue", "Founded", "Has"],
  people: ["Keywords", "Job titles", "Seniority", "Job function", "Employer size", "Location", "Industry", "Technologies", "Headcount", "Has"],
  local: ["Keywords", "Category", "Emirate", "Area", "Has", "Doesn't have", "Rating & reviews"],
};

/** Where each search lives in the app. */
export const SEARCH_PATH: Record<ShotKind, string> = { companies: "/app/companies", people: "/app/people", local: "/app/search" };
export const SEARCH_NAME: Record<ShotKind, string> = { companies: "Companies", people: "People", local: "Local businesses" };

export const INDUSTRY_EXTRA: Record<string, IndustryExtra> = {
  "real-estate": {
    opens: "companies",
    find: [["companies", "developer"], ["companies", "brokerage"], ["companies", "property management"], ["companies", "valuation"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Real estate", "Location: Dubai", "Employer size: 51-200 employees", "Job titles: Sales Director"] },
      { kind: "people", filters: ["Industry: Real estate", "Job titles: Head of Procurement", "Employer size: 201-500 employees"] },
      { kind: "people", filters: ["Industry: Real estate", "Seniority: Founder", "Employer size: 11-50 employees"] },
    ],
  },
  construction: {
    opens: "companies",
    find: [["companies", "contracting"], ["companies", "MEP"], ["companies", "fit-out"], ["companies", "building materials"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Construction", "Location: Abu Dhabi", "Job titles: Procurement Manager", "Employer size: 201-500 employees"] },
      { kind: "people", filters: ["Industry: Construction", "Job titles: Operations Manager", "Location: Sharjah"] },
      { kind: "people", filters: ["Industry: Construction", "Job function: IT", "Employer size: 51-200 employees"] },
    ],
  },
  healthcare: {
    opens: "local",
    find: [["companies", "hospital"], ["local", "clinic"], ["local", "pharmacy"], ["local", "diagnostic"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Healthcare", "Location: Sharjah", "Job titles: Procurement Manager", "Employer size: 51-200 employees"] },
      { kind: "local", filters: ["Keywords: clinic", "Emirate: Dubai", "Has: Website", "Rating & reviews: 4.0+"] },
      { kind: "local", filters: ["Keywords: clinic", "Doesn't have: Website", "Rating & reviews: 4.5+"] },
    ],
  },
  hospitality: {
    opens: "local",
    find: [["companies", "hotel"], ["local", "restaurant"], ["local", "catering"], ["local", "beach club"]],
    scenarios: [
      { kind: "local", filters: ["Keywords: restaurant", "Emirate: Dubai", "Area: Jumeirah", "Has: Phone"] },
      { kind: "local", filters: ["Keywords: restaurant", "Doesn't have: Website", "Rating & reviews: 4.5+"] },
      { kind: "people", filters: ["Industry: Hospitality", "Job titles: General Manager", "Location: Abu Dhabi"] },
    ],
  },
  technology: {
    opens: "people",
    find: [["companies", "software"], ["companies", "IT services"], ["companies", "startup"], ["companies", "cybersecurity"]],
    scenarios: [
      { kind: "people", filters: ["Technologies: Salesforce", "Job function: Sales", "Seniority: Head", "Location: Dubai"] },
      { kind: "people", filters: ["Industry: Technology", "Job function: Engineering", "Seniority: Director"] },
      { kind: "people", filters: ["Job titles: IT Director", "Employer size: 201-500 employees", "Technologies: Microsoft Azure"] },
    ],
  },
  logistics: {
    opens: "companies",
    find: [["companies", "freight"], ["companies", "warehousing"], ["companies", "courier"], ["companies", "transport"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Logistics", "Location: Dubai", "Job titles: Operations Manager", "Employer size: 51-200 employees"] },
      { kind: "companies", filters: ["Industry: Logistics", "Employees: 200 or more", "HQ emirate: Dubai"] },
      { kind: "people", filters: ["Industry: Logistics", "Job titles: Procurement Manager", "Has: Business email"] },
    ],
  },
  retail: {
    opens: "local",
    find: [["companies", "retail"], ["local", "shop"], ["companies", "e-commerce"], ["local", "electronics"]],
    scenarios: [
      { kind: "local", filters: ["Keywords: boutique", "Emirate: Sharjah", "Area: Al Nahda", "Has: Phone"] },
      { kind: "people", filters: ["Industry: Retail", "Job titles: Head of Procurement", "Employer size: 201-500 employees"] },
      { kind: "local", filters: ["Keywords: shop", "Doesn't have: Website", "Doesn't have: Instagram", "Rating & reviews: 4.0+"] },
    ],
  },
  manufacturing: {
    opens: "companies",
    find: [["companies", "food"], ["companies", "steel"], ["companies", "packaging"], ["companies", "building products"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Manufacturing", "Location: Sharjah", "Job titles: Operations Manager", "Employer size: 51-200 employees"] },
      { kind: "people", filters: ["Industry: Manufacturing", "Job titles: Procurement Manager", "Location: Ras Al Khaimah"] },
      { kind: "people", filters: ["Industry: Manufacturing", "Job function: IT", "Employer size: 201-500 employees"] },
    ],
  },
  finance: {
    opens: "people",
    find: [["companies", "bank"], ["companies", "insurance"], ["companies", "fintech"], ["companies", "exchange"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Financial services", "Location: Abu Dhabi", "Job function: Operations", "Seniority: Head"] },
      { kind: "people", filters: ["Industry: Financial services", "Seniority: Founder", "Employer size: 11-50 employees"] },
      { kind: "people", filters: ["Industry: Financial services", "Job titles: CFO", "Location: Dubai"] },
    ],
  },
  education: {
    opens: "local",
    find: [["companies", "school"], ["local", "nursery"], ["companies", "university"], ["local", "training"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Education", "Location: Sharjah", "Job titles: IT Director", "Employer size: 201-500 employees"] },
      { kind: "local", filters: ["Keywords: nursery", "Emirate: Dubai", "Has: Email"] },
      { kind: "local", filters: ["Keywords: training", "Emirate: Abu Dhabi", "Has: Website"] },
    ],
  },
  automotive: {
    opens: "local",
    find: [["companies", "motors"], ["local", "garage"], ["local", "car rental"], ["local", "tyres"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Automotive", "Location: Dubai", "Job function: Operations", "Employer size: 201-500 employees"] },
      { kind: "local", filters: ["Keywords: garage", "Emirate: Abu Dhabi", "Area: Mussafah", "Has: Phone"] },
      { kind: "local", filters: ["Keywords: garage", "Doesn't have: Website", "Rating & reviews: 4.5+"] },
    ],
  },
  consulting: {
    opens: "people",
    find: [["companies", "management consulting"], ["companies", "digital"], ["companies", "recruitment"], ["companies", "audit"]],
    scenarios: [
      { kind: "people", filters: ["Industry: Consulting", "Location: Dubai", "Seniority: Founder", "Employer size: 11-50 employees"] },
      { kind: "people", filters: ["Industry: Consulting", "Seniority: Partner", "Location: Abu Dhabi"] },
      { kind: "people", filters: ["Industry: Consulting", "Job titles: Managing Partner", "Job function: Human resources"] },
    ],
  },
};

export const industryExtra = (key: string) => INDUSTRY_EXTRA[key];

/** A link into the app's search for one market segment: the search and its keywords. */
export const findHref = (app: string, [kind, q]: [ShotKind, string]) => `${app}${SEARCH_PATH[kind]}?${new URLSearchParams({ q })}`;

const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 18);
const PEOPLE = ["Adel H.", "Huda R.", "Karim T.", "Leena J.", "Omar F.", "Sara M."];

/** The hero screenshot for an industry: the app's three screens, with this industry's fictional records and filters. */
export function industryShots(c: IndustryContent): typeof SHOTS {
  const [first] = c.sample.rows;
  const emirate = first[2];
  const role = professionalFor(c.roles[0]);
  const companyRows: CompanyShotRow[] = c.sample.rows.map(([name, seg, hq, size, [web, phone, li]]) => ({
    name, domain: `${slug(name)}.example`, industry: seg, employees: size, hq, flag: "AE", people: "—",
    email: web[1], phone: phone[1], handles: [...(web[1] ? (["website"] as const) : []), ...(li[1] ? (["linkedin"] as const) : [])],
  }));
  const peopleRows: PersonShotRow[] = c.sample.rows.map(([company, , location, size, [, phone, li]], i) => ({
    name: PEOPLE[i % PEOPLE.length], title: professionalFor(c.roles[i % c.roles.length]).titles[0], company, headcount: size, location, flag: "AE",
    email: i % 3 !== 2, phone: phone[1], handles: li[1] ? ["linkedin"] : [],
  }));
  const localRows: LocalShotRow[] = c.sample.rows.map(([name, seg, em, , [web, phone]]) => ({
    name, category: seg, emirate: em, website: web[1] ? `${slug(name)}.example` : null, email: web[1], phone: phone[1], handles: [], rating: null, reviews: null,
  }));
  const keyword = industryExtra(c.key).find.find(([k]) => k === "local")?.[1] ?? c.segments[0][0].toLowerCase();
  return {
    companies: {
      ...SHOTS.companies,
      active: [`Industry: ${c.name}`, `HQ emirate: ${emirate}`],
      facets: [
        { title: "Industry", open: true, searchable: true, options: [[c.name, true]] },
        { title: "Company size", open: true, options: [["11-50 employees", false], ["51-200 employees", false], ["201-500 employees", false]] },
        { title: "HQ emirate", open: true, options: [[emirate, true]] },
        { title: "HQ country" },
      ] as ShotFacet[],
      rows: companyRows,
    },
    people: {
      ...SHOTS.people,
      active: [`Job title: ${role.titles[0]}`, `Industry: ${c.name}`],
      facets: [
        { title: "Job titles", open: true, tokens: [role.titles[0]] },
        { title: "Seniority" },
        { title: "Job function" },
        { title: "Location" },
        { title: "Employer size" },
        { title: "Industry", open: true, options: [[c.name, true]] },
        { title: "Technologies" },
      ] as ShotFacet[],
      rows: peopleRows,
    },
    local: {
      ...SHOTS.local,
      active: [`Keywords: ${keyword}`, `Emirate: ${emirate}`],
      facets: [
        { title: "Category", searchable: true },
        { title: "Emirate", open: true, searchable: true, options: [[emirate, true], ["Abu Dhabi", false], ["Sharjah", false]].filter(([n], i) => i === 0 || n !== emirate) as [string, boolean][] },
        { title: "Contact availability", open: true, options: [["Email", false], ["Phone", false], ["WhatsApp", false]] },
      ] as ShotFacet[],
      rows: localRows,
    },
  };
}


export const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * FAQs for an industry page (C-118): its own questions first, then seven built from the page's own segments,
 * roles and filters, so each page answers the questions buyers search for without claiming coverage or prices.
 */
export function industryFaqs(c: IndustryContent, contactEmail: string, roleNames: { name: string; titles: string[] }[]): { q: string; a: string }[] {
  const x = INDUSTRY_EXTRA[c.key];
  const n = c.name.charAt(0).toLowerCase() + c.name.slice(1);
  const lead = x.scenarios[0];
  return [
    ...c.faqs,
    {
      q: `What is the UAE ${n} database?`,
      a: `It is the ${n} side of UAEGTM: ${list(c.segments.map(([s]) => s.toLowerCase()))} across the seven emirates, with the people who work at them. You search companies, people and local businesses in one place, and searching and previewing are free.`,
    },
    {
      q: `Which ${n} businesses can I find in the UAE?`,
      a: `Search by the part of the market you sell into: ${c.segments.map(([s, line], i) => `${s.toLowerCase()} (${line.charAt(0).toLowerCase() + line.slice(1)}; try the keywords “${x.find[i][1]}”)`).join("; ")}.`,
    },
    {
      q: `Who are the decision-makers in UAE ${n}?`,
      a: `The roles that usually sign off are ${list(roleNames.map((r) => `${r.name.toLowerCase()} (${r.titles.slice(0, 2).join(", ")})`))}. You can search each by exact job title, seniority, function and emirate.`,
    },
    {
      q: `How do I build a list of ${n} prospects in one emirate?`,
      a: `Open the ${SEARCH_NAME[lead.kind]} search and set ${list(lead.filters)}. Save what fits to a list, then reveal contacts or export only the records you want.`,
    },
    ...buyingFaqs(n, contactEmail),
  ];
}

/** The three buying questions every audience page answers (preview, cost, export), worded for its subject. */
export function buyingFaqs(n: string, contactEmail: string): { q: string; a: string }[] {
  return [
    {
      q: `Can I preview UAE ${n} records before paying?`,
      a: "Yes. Searching and previewing are free. Each record shows which details are on file, such as website, phone or email, and the values stay hidden until you reveal them. Missing details show as a dash and are never charged. An email status from a source is shown as that source's claim, not as our own check.",
    },
    {
      q: `How much do ${n} contacts cost?`,
      a: "Credits are used only when you reveal a contact or export records, and the cost shows before you confirm. Credits come in one-time packs with no subscription, and a detail your workspace has already unlocked is never charged again.",
    },
    {
      q: `Can I export UAE ${n} leads to CSV?`,
      a: `Yes. Pick the records and whether to include emails and direct phones, check the cost, then export to CSV. Anyone who has asked to be removed is left out of every export; removal requests go to ${contactEmail}.`,
    },
  ];
}
