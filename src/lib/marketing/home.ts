// Content of the public homepage (C-97, look C-100). Plain data so copy and prices are edited in one place.
// Rules: no invented counts, logos, testimonials or metrics; every sample record is fictional;
// links go only to sections of this page or to real app routes (opened after sign-in).
// UAEGTM is pay as you go: never call anything "ready-made" (founder, 2026-12-22). Shortcuts open a live search.

/** One-time credit packs (C-86). Information only: checkout opens at launch. Edit here when prices change. */
export const PACKS = [
  { name: "Starter", priceAed: 99, credits: 2_000, note: "For a first focused list." },
  { name: "Growth", priceAed: 249, credits: 5_000, note: "For regular prospecting." },
  { name: "Business", priceAed: 499, credits: 20_000, note: "For teams working several markets.", bestValue: true },
] as const;

/** ISO 3166-2 codes used by the app's search filters. */
export const EMIRATES = [
  { code: "AE-DU", name: "Dubai" },
  { code: "AE-AZ", name: "Abu Dhabi" },
  { code: "AE-SH", name: "Sharjah" },
  { code: "AE-AJ", name: "Ajman" },
  { code: "AE-RK", name: "Ras Al Khaimah" },
  { code: "AE-FU", name: "Fujairah" },
  { code: "AE-UQ", name: "Umm Al Quwain" },
] as const;

export const INDUSTRIES = [
  { name: "Real estate", query: "real estate" },
  { name: "Construction", query: "construction" },
  { name: "Healthcare", query: "healthcare" },
  { name: "Hospitality", query: "hospitality" },
  { name: "Technology", query: "technology" },
  { name: "Logistics", query: "logistics" },
  { name: "Retail", query: "retail" },
  { name: "Manufacturing", query: "manufacturing" },
  { name: "Financial services", query: "financial services" },
  { name: "Education", query: "education" },
] as const;

/** Roles with the job titles the People search matches (any of them, at most 5). */
export const ROLES = [
  { name: "CEOs", titles: ["CEO", "Chief Executive Officer"] },
  { name: "Founders", titles: ["Founder", "Co-Founder"] },
  { name: "Managing Directors", titles: ["Managing Director"] },
  { name: "CTOs", titles: ["CTO", "Chief Technology Officer"] },
  { name: "CFOs", titles: ["CFO", "Chief Financial Officer"] },
  { name: "CMOs", titles: ["CMO", "Chief Marketing Officer"] },
  { name: "COOs", titles: ["COO", "Chief Operating Officer"] },
] as const;

/** Search shortcuts: each opens a real, pre-filtered search in the app (never a file for sale). */
export const STARTERS: { name: string; kind: "Companies" | "Local businesses" | "People"; line: string; path: string; query: Record<string, string> }[] = [
  { name: "UAE Companies Database", kind: "Companies", line: "Published companies, filterable by industry, size and emirate.", path: "/app/companies", query: {} },
  { name: "UAE Local Businesses", kind: "Local businesses", line: "Shops, clinics, restaurants and services by category and area.", path: "/app/search", query: {} },
  { name: "Real Estate Professionals", kind: "People", line: "People working in real estate, by title, seniority and emirate.", path: "/app/people", query: { function: "real_estate" } },
  { name: "Healthcare & Medical Centres", kind: "Local businesses", line: "Clinics and medical centres, with the channels each has on file.", path: "/app/search", query: { q: "medical" } },
  { name: "Decision-Makers", kind: "People", line: "Owners, founders, C-suite and directors across UAE companies.", path: "/app/people", query: { seniority: "owner,founder,c_suite,director" } },
];

/**
 * "How UAEGTM works" (C-110, shortened C-112): five steps of the real customer journey, one line each, with
 * what the app actually does. Only real features and destinations; no prices while they are test values (O-03).
 */
export type WalkStep = { n: string; name: string; title: string; mark: string; body: string; details: string[]; link: { label: string; path: string; app?: boolean } };

export const WALKTHROUGH: WalkStep[] = [
  {
    n: "01",
    name: "Start with your market",
    title: "Who are you trying to reach?",
    mark: "trying to reach?",
    body: "Type a company type, a business category, a job title or a place. Broad is fine, and searching is free.",
    details: ["Companies, people, local businesses", "All seven emirates", "Free to search"],
    link: { label: "Explore search", path: "/app/search", app: true },
  },
  {
    n: "02",
    name: "Get specific",
    title: "Not every business belongs on your list.",
    mark: "belongs on your list.",
    body: "Narrow by emirate, area, industry, size, job title and the channels a record has, or doesn't.",
    details: ["Include or exclude", "Exact job titles", "Has / doesn't have"],
    link: { label: "See available filters", path: "/uae-b2b-database#search" },
  },
  {
    n: "03",
    name: "Inspect before spending",
    title: "A name alone isn't enough to make a decision.",
    mark: "isn't enough",
    body: "Open any record free. Contact details stay hidden, but you see whether an email or phone is on file.",
    details: ["Profiles are free", "Values stay hidden", "On-file markers"],
    link: { label: "Preview records", path: "/uae-b2b-database#sample" },
  },
  {
    n: "04",
    name: "Choose what you pay for",
    title: "Keep the records. Skip what you don't need.",
    mark: "Skip what you don't need.",
    body: "Reveal one contact or export a selection. You see what's new and what's free before you confirm.",
    details: ["Quote before charging", "Unlocked details are free", "CSV export"],
    link: { label: "Understand credit pricing", path: "#pricing" },
  },
  {
    n: "05",
    name: "Put your list to work",
    title: "Your research shouldn't end in another spreadsheet.",
    mark: "another spreadsheet.",
    body: "Save records to lists your team shares, track each lead's status, and see every credit used.",
    details: ["Shared lists", "Lead status", "Team roles and limits"],
    link: { label: "Explore saved lists", path: "/app/lists", app: true },
  },
];

export const AUDIENCES = [
  { name: "Sales teams", line: "Find the companies in your territory and the people who own the decision." },
  { name: "Marketing agencies", line: "Spot local businesses without a website or social presence: a clear reason to reach out." },
  { name: "Recruiters", line: "Map companies and senior people by function and emirate." },
  { name: "Investors and researchers", line: "See how businesses spread across sectors, emirates and areas." },
] as const;

/** Help Center guides linked from the homepage (they replace the old homepage FAQ). Slugs must be published articles. */
export const HELP_LINKS: readonly [title: string, slug: string, line: string][] = [
  ["What is UAEGTM?", "what-is-uaegtm", "The three databases, who they're for and what you can do with them."],
  ["Your first prospecting workflow", "your-first-prospecting-workflow", "From a target market to a saved list, and the one step that uses credits."],
  ["How UAEGTM search works", "how-uaegtm-search-works", "How filters combine, what the counts mean and how to save a search."],
  ["Understanding the Local Business Database", "understanding-the-local-business-database", "Shops, clinics, salons and other local establishments across the emirates."],
];

export type Faq = { q: string; a: string };
export function faqs(contactEmail: string): Faq[] {
  return [
    { q: "What is UAEGTM?", a: "UAEGTM is a business intelligence platform for the United Arab Emirates. It helps sales, marketing and research teams find UAE companies, local businesses and the professionals who work at them, and turn them into focused prospect lists." },
    { q: "Is UAEGTM available now?", a: "We are preparing to launch. Customer accounts open soon; until then, sign-in shows that it isn't open yet." },
    { q: "Do you sell list files?", a: "No. UAEGTM is pay as you go: you search and preview for free, then use credits only for the contacts you reveal or the records you export. The search shortcuts on this page open a live, pre-filtered search that you refine yourself." },
    { q: "Can I see the data before I pay?", a: "Yes. Searching and browsing results is free. You see each record and which contact channels are on file; the email or phone itself stays hidden until you reveal it with credits." },
    { q: "Can I search by emirate and industry?", a: "Yes. Every search can be limited to one or more of the seven emirates and filtered by industry. Local business searches can also go down to areas within an emirate." },
    { q: "Can I find CEOs and founders?", a: "Yes. People searches filter by job title, seniority (for example founder, owner or C-suite) and function." },
    { q: "How does the credit system work?", a: "Searching and saving records to lists don't use credits. Credits are used when you reveal a contact detail or export records, and you see the cost before you confirm. A detail your workspace has already revealed isn't charged again." },
    { q: "Does UAEGTM require a subscription?", a: "No. Credits come in one-time packages with no recurring subscription." },
    { q: "What integrations are supported?", a: "At launch you can export records you have access to as a CSV file. Further integrations are in preparation and will be listed here when they are available." },
    { q: "How can I contact the UAEGTM team?", a: `Email ${contactEmail}. The same address handles privacy and data removal requests.` },
  ];
}
