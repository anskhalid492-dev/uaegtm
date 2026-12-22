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
 * How it works: five steps, each shown with a product card. `points` are the reasons to trust the step;
 * every one describes real product behaviour (no invented numbers). `proof` is the short sticker on the card.
 */
export const TIMELINE = [
  {
    tag: "Search",
    title: "Find companies, local businesses and decision-makers",
    line: "One search covers all three. Type a business type, a company name or a job title, then switch between companies, local businesses and people without starting over.",
    points: ["Search and browse as much as you like: it costs nothing", "People search matches your own job titles, industries and places exactly", "All seven emirates in one place, not a corner of a global database"],
    proof: "AED 0 to search",
    link: { label: "Try a search", path: "/app/companies" },
  },
  {
    tag: "Filters",
    title: "Narrow it down to the market you sell to",
    line: "Stack filters until the list looks like your ideal customer: emirate and area, industry, company size and headcount, job title, seniority, function and the technologies an employer uses.",
    points: ["Find local businesses by what they don't have yet, like a website or WhatsApp", "Include and exclude, so the wrong segments stay out", "Counts follow your exact combination of filters"],
    proof: "Include and exclude",
    link: { label: "Open the filters", path: "/app/search" },
  },
  {
    tag: "Free preview",
    title: "Judge the list before you spend a dirham",
    line: "Every match shows its company, role and location, plus which contact channels are on file. You check the quality first; the emails and phones stay hidden until you choose.",
    points: ["See whether an email or phone exists before paying for it", "Save promising records to a list for free", "No subscription to start, no card to browse"],
    proof: "Nothing charged",
    link: { label: "Preview people", path: "/app/people" },
  },
  {
    tag: "Pay as you go",
    title: "Unlock only the contacts you'll actually use",
    line: "Reveal a single email or phone, or export the records and fields you pick. The credit cost is shown before you confirm, and nothing is charged until you do.",
    points: ["Details your workspace already unlocked are never charged twice", "Exports include only the fields you select", "One-time credit packs, no monthly fee"],
    proof: "Cost shown first",
    link: { label: "See pricing", path: "#pricing" },
  },
  {
    tag: "Team lists",
    title: "Work the list together",
    line: "Save records to lists your whole workspace shares. Owners, admins and members each get the access they need, and every reveal and export is recorded.",
    points: ["Owner, admin and member roles", "Monthly credit limits per member", "Removal requests are honoured in every list and export"],
    proof: "Shared workspace",
    link: { label: "Open lists", path: "/app/lists" },
  },
] as const;

export const AUDIENCES = [
  { name: "Sales teams", line: "Find the companies in your territory and the people who own the decision." },
  { name: "Marketing agencies", line: "Spot local businesses without a website or social presence: a clear reason to reach out." },
  { name: "Recruiters", line: "Map companies and senior people by function and emirate." },
  { name: "Investors and researchers", line: "See how businesses spread across sectors, emirates and areas." },
] as const;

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
