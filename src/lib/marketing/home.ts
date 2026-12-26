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
 * How UAEGTM works (C-145, replaces the five steps of C-110/C-112): four stages from a market to a working list.
 * Each has a headline with its highlight, one line, the old way it replaces, real example searches or links, and
 * the real app screen it happens on (public/marketing/how, captured from the app on synthetic data).
 */
export type WalkLink = { label: string; path: string; app?: boolean };
export type WalkStep = {
  n: string;
  name: string;
  title: string;
  mark: string;
  body: string;
  /** What visitors do without UAEGTM, stated plainly (no figures). */
  instead: string;
  details: string[];
  /** Example searches or next steps, each a real route. */
  examples: WalkLink[];
  link: WalkLink;
  note?: string;
};

export const WALKTHROUGH: WalkStep[] = [
  {
    n: "01",
    name: "Define your market",
    title: "Start with the businesses you want to reach.",
    mark: "want to reach.",
    body: "Pick a business category or keyword and an emirate. You see the exact count for that market before you open a single record.",
    instead: "Instead of piecing a market together from directories, map tabs and old spreadsheets.",
    details: ["All seven emirates", "Categories and keywords", "Exact counts"],
    examples: [
      { label: "Restaurants in Dubai", path: "/app/search?q=restaurant&emirate=AE-DU", app: true },
      { label: "Clinics in Abu Dhabi", path: "/app/search?q=clinic&emirate=AE-AZ", app: true },
      { label: "Salons in Sharjah", path: "/app/search?q=salon&emirate=AE-SH", app: true },
      { label: "Gyms in Ajman", path: "/app/search?q=gym&emirate=AE-AJ", app: true },
    ],
    link: { label: "Search local businesses", path: "/app/search", app: true },
  },
  {
    n: "02",
    name: "Find the right businesses",
    title: "Find the companies that fit, then check them properly.",
    mark: "check them properly.",
    body: "Filter UAE companies by industry, size and headquarters, or local businesses by area. Open any profile free to see what's on file.",
    instead: "Instead of opening one website after another to work out who is worth a call.",
    details: ["Companies and local businesses", "Free profiles", "On-file markers"],
    examples: [
      { label: "UAE company database", path: "/uae-company-database" },
      { label: "UAE local business database", path: "/uae-local-business-database" },
      { label: "Decision-makers by job title", path: "/uae-decision-maker-database" },
    ],
    link: { label: "Search companies", path: "/app/companies", app: true },
  },
  {
    n: "03",
    name: "Spot the openings",
    title: "See which listings leave room for what you sell.",
    mark: "room for what you sell.",
    body: "Opportunity Finder lists businesses by what their listing has and doesn't have, such as a phone on file but no website.",
    instead: "Instead of guessing which businesses might need a website, a booking page or better reach.",
    details: ["Has / doesn't have", "Any emirate or area", "No scores, no guesses"],
    examples: [
      { label: "No website listed", path: "/app/opportunities?has_not=website", app: true },
      { label: "Instagram, no website", path: "/app/opportunities?has=instagram&has_not=website", app: true },
      { label: "Website, no business email", path: "/app/opportunities?has=website&has_not=email", app: true },
      { label: "Phone on file", path: "/app/opportunities?has=phone", app: true },
    ],
    link: { label: "Open Opportunity Finder", path: "/app/opportunities", app: true },
    note: "A missing website is a gap in the listing we hold, not proof the business needs one. Check before you pitch.",
  },
  {
    n: "04",
    name: "Organise and act",
    title: "Turn your research into a list your team can work.",
    mark: "a list your team can work.",
    body: "Save businesses and people to shared lists. Reveal a contact or export a selection with credits; you see the cost before you confirm.",
    instead: "Instead of a research spreadsheet nobody else can find, with no record of what was used.",
    details: ["Shared lists", "Cost shown first", "CSV export"],
    examples: [
      { label: "Saved lists", path: "/app/lists", app: true },
      { label: "How credits work", path: "/pricing" },
    ],
    link: { label: "Start a list", path: "/app/lists", app: true },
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

// The homepage FAQ moved into the Help Center (C-133): see content/help and /help.

