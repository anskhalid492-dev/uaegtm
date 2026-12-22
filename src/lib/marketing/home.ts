// Content of the public homepage (C-97, v2 C-99). Plain data so copy and prices are edited in one place.
// Rules: no invented counts, logos, testimonials or metrics; every sample record is fictional;
// links go only to sections of this page or to real app routes (opened after sign-in).
// "Ready-made" means a one-click starting search in the app, not a pre-built file for sale.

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

/** Hero suggestion chips: local business keywords. */
export const SUGGESTIONS = ["Real Estate", "Healthcare", "Restaurants", "Construction", "Technology"] as const;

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

/** Ready-made starting searches: each opens a real, pre-filtered search in the app. */
export const STARTERS: { name: string; kind: "Companies" | "Local businesses" | "People"; line: string; path: string; query: Record<string, string> }[] = [
  { name: "UAE Companies Database", kind: "Companies", line: "Published companies, filterable by industry, size and emirate.", path: "/app/companies", query: {} },
  { name: "UAE Local Businesses", kind: "Local businesses", line: "Shops, clinics, restaurants and services by category and area.", path: "/app/search", query: {} },
  { name: "Real Estate Professionals", kind: "People", line: "People working in real estate, by title, seniority and emirate.", path: "/app/people", query: { function: "real_estate" } },
  { name: "Healthcare & Medical Centres", kind: "Local businesses", line: "Clinics and medical centres, with the channels each has on file.", path: "/app/search", query: { q: "medical" } },
  { name: "Decision-Makers", kind: "People", line: "Owners, founders, C-suite and directors across UAE companies.", path: "/app/people", query: { seniority: "owner,founder,c_suite,director" } },
];

export const STEPS = [
  { title: "Search", line: "Type a business type, company or job title." },
  { title: "Filter", line: "Narrow by emirate, area, industry, size and the channels on file." },
  { title: "Preview", line: "See the matching records for free. Contact details stay hidden." },
  { title: "Download", line: "Reveal or export only what you choose, paying with credits." },
] as const;

export const WHY = [
  { title: "Built for the UAE", line: "All seven emirates, with areas inside each one for local businesses." },
  { title: "Companies, local businesses and people", line: "Three kinds of data in one place, searched the same way." },
  { title: "See before you pay", line: "Results are free to browse; contact details stay hidden until you reveal them." },
  { title: "One-time credits", line: "Buy a package once. No subscription and no renewals." },
] as const;

export const AUDIENCES = [
  { name: "Sales teams", line: "Find the companies in your territory and the people who own the decision." },
  { name: "Marketing agencies", line: "Spot local businesses without a website or social presence: a clear reason to reach out." },
  { name: "Recruiters", line: "Map companies and senior people by function and emirate." },
  { name: "Investors and researchers", line: "See how businesses spread across sectors, emirates and areas." },
] as const;

export const INCLUDED = [
  "Company name, industry, size band and emirate where on file",
  "The company website and which contact channels are on file, shown before you pay",
  "Job title, seniority and company for professionals",
  "Category and area for local businesses",
  "Each email or phone you reveal, kept unlocked for your workspace",
  "CSV export of the records and fields you choose",
] as const;

export const NOT_INCLUDED = [
  "A promise that every field exists for every record: you see what's on file first",
  "Our own verification of emails: any status shown is the source's",
  "People who asked to be removed: they never appear",
  "A subscription: credits are bought once",
] as const;

export type Faq = { q: string; a: string };
export function faqs(contactEmail: string): Faq[] {
  return [
    { q: "What is UAEGTM?", a: "UAEGTM is a business intelligence platform for the United Arab Emirates. It helps sales, marketing and research teams find UAE companies, local businesses and the professionals who work at them, and turn them into focused prospect lists." },
    { q: "Is UAEGTM available now?", a: "We are preparing to launch. Customer accounts open soon; until then, sign-in shows that it isn't open yet." },
    { q: "Do you sell ready-made list files?", a: "Not as fixed files. The ready-made lists on this page are starting searches: one click opens the search, you refine it, preview the results for free and export only the records and fields you want." },
    { q: "Can I see the data before I pay?", a: "Yes. Searching and browsing results is free. You see each record and which contact channels are on file; the email or phone itself stays hidden until you reveal it with credits." },
    { q: "Can I search by emirate and industry?", a: "Yes. Every search can be limited to one or more of the seven emirates and filtered by industry. Local business searches can also go down to areas within an emirate." },
    { q: "Can I find CEOs and founders?", a: "Yes. People searches filter by job title, seniority (for example founder, owner or C-suite) and function." },
    { q: "How does the credit system work?", a: "Searching and saving records to lists don't use credits. Credits are used when you reveal a contact detail or export records, and you see the cost before you confirm. A detail your workspace has already revealed isn't charged again." },
    { q: "Does UAEGTM require a subscription?", a: "No. Credits come in one-time packages with no recurring subscription." },
    { q: "What integrations are supported?", a: "At launch you can export records you have access to as a CSV file. Further integrations are in preparation and will be listed here when they are available." },
    { q: "How can I contact the UAEGTM team?", a: `Email ${contactEmail}. The same address handles privacy and data removal requests.` },
  ];
}
