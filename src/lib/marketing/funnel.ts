/**
 * Product landing pages in the homepage style (C-106, C-107). Each page's own sections live here; the credit
 * facts every page shares are in SHARED below and describe the product exactly as it is today. Rules:
 * - Fields are tagged by availability: "always" (every record), "on-file" (only when the source has it) or
 *   "not-yet" (not available). Never invent a field or availability.
 * - No counts of records, coverage or results. Numbers that appear describe the product's structure
 *   (7 emirates, 11 seniority levels, 20 functions, 13 local channels), not the data.
 * - Credit costs per action are not shown: they're test values until pricing decision O-03 (the page says the
 *   cost is shown before you confirm). Packs are shown as information, with checkout opening at launch.
 * - Samples are fictional (made-up names, reserved example domains), labelled, and never show contact values.
 */
import type { Cell, Faq } from "@/components/marketing/kit";

export type Availability = "always" | "on-file" | "not-yet";

export type FunnelContent = {
  key: string;
  /** Headline phrase to paint (must be in the inventory H1). */
  mark: string;
  /** Hero coverage indicators: structural facts only. */
  indicators: [string, string][];
  heroWindow: { tab: string; query: string; chips: string[]; rows: [string, string][] };
  habibi: string;
  get: { title: string; mark: string; intro: string; groups: { name: string; fields: [string, Availability, string][] }[]; notYet: string[] };
  demo: { title: string; mark: string; steps: { label: string; query: string; chips: string[]; rows: [string, string, boolean][]; note: string }[] };
  preview: { columns: string[]; rows: Cell[][]; csvName: string; csv: string[][] };
  audiences: { title: string; mark: string; items: [string, string][] };
  faqs: Faq[];
  final: { title: string; mark: string; line: string };
};

/** Facts shared by every full-funnel page, written once so they can't drift between pages. */
export const SHARED = {
  /** How credits work, shown with the packs. */
  credits: ["Free to search, filter and preview", "No subscription or renewals", "Cost shown before you confirm", "Unlocked details are never charged twice", "Credits only for reveals and exports", "One-time packs, no seats"],
};

export const FUNNELS: FunnelContent[] = [
  {
    key: "b2b",
    mark: "put some names against it.",
    indicators: [["7", "emirates"], ["3", "record types"], ["11", "seniority levels"], ["20", "job functions"]],
    heroWindow: { tab: "All of UAEGTM", query: "Hospitality in Dubai", chips: ["Emirate: Dubai", "Industry: Hospitality", "Has: website"], rows: [["Coral Gate Hotels", "Company · 51–200 people · Dubai"], ["Layla H. · General Manager", "Person · Coral Gate Hotels"], ["Saffron Lane Café", "Local business · Jumeirah"]] },
    habibi: "Hotels in Dubai with a general manager on file",
    get: {
      title: "Not just a list of names. A clearer picture of who you're targeting.",
      mark: "who you're targeting.",
      intro: "Three record types, each with the fields that help you decide whether it's worth a call. Here's exactly what's there, and what isn't.",
      groups: [
        { name: "Companies", fields: [["Company name", "always", "As the source gives it"], ["Website domain", "on-file", "Searchable on its own"], ["Industry", "on-file", "Include or exclude"], ["Size band and exact headcount", "on-file", "Headcount only where stated"], ["Founded year and revenue", "on-file", "Revenue as the source reports it"], ["Head-office emirate and country", "on-file", "Filterable"], ["Channels on file", "on-file", "Website, LinkedIn, phone, generic inbox, Facebook, X"]] },
        { name: "Decision-makers", fields: [["Name and job title", "always", "Titles searchable as exact phrases"], ["Seniority and function", "on-file", "Derived from the title where it's clear"], ["Employer", "on-file", "With its industry and size"], ["Location", "on-file", "Emirate or area"], ["Work email, direct phone, LinkedIn", "on-file", "Hidden until you reveal them"], ["Email status", "on-file", "The source's claim, shown as such"]] },
        { name: "Local businesses", fields: [["Business name", "always", "As listed by the source"], ["Categories", "on-file", "Primary and secondary"], ["Emirate and area", "on-file", "Down to the neighbourhood"], ["Rating and review count", "on-file", "As the source states them"], ["13 channels", "on-file", "From website and WhatsApp to TikTok and Telegram"]] },
      ],
      notYet: ["Free-zone and licence-type filters", "Our own email verification", "Hiring, funding or tender signals", "Estimated revenue or headcount (we never estimate)"],
    },
    audiences: {
      title: "Built for people whose job is filling a pipeline.",
      mark: "filling a pipeline.",
      items: [
        ["B2B sales teams", "Give each rep a territory by emirate and sector, with the decision-makers already attached to each account."],
        ["Lead generation agencies", "Build client lists to a brief (industry, size, emirate, title) and hand them over as one export."],
        ["Marketing agencies", "Find businesses with no website or missing social channels and open the pitch with the gap."],
        ["Business development teams", "Shortlist partners and target accounts by size and sector before the first intro call."],
        ["Recruitment and research teams", "Map companies and senior people by function and seniority across the emirates."],
        ["Companies entering the UAE", "See how a sector spreads across the seven emirates before you hire your first local salesperson."],
      ],
    },
    demo: {
      title: "Start broad. Get specific. Build your list.",
      mark: "Build your list.",
      steps: [
        { label: "Search", query: "Hospitality", chips: [], rows: [["Coral Gate Hotels", "Company · Dubai", false], ["Al Seef Kitchen Co.", "Company · Dubai", false], ["Marjan Bay Resort", "Company · Ras Al Khaimah", false], ["Saffron Lane Café", "Local business · Dubai", false], ["Corniche Garden Hotel", "Company · Ajman", false]], note: "One word returns hospitality businesses across every emirate." },
        { label: "Filter", query: "Hospitality", chips: ["Emirate: Dubai", "Size: 51–200", "Has: website"], rows: [["Coral Gate Hotels", "Company · 51–200 · Dubai", false], ["Al Seef Kitchen Co.", "Company · 51–200 · Dubai", false], ["Dune Harbour Events", "Company · 51–200 · Dubai", false]], note: "Three filters keep only mid-size Dubai businesses with a website." },
        { label: "Narrow to people", query: "General Manager", chips: ["Emirate: Dubai", "Industry: Hospitality", "Seniority: Head +"], rows: [["Layla H. · General Manager", "Coral Gate Hotels", false], ["Dana T. · Head of Marketing", "Al Seef Kitchen Co.", false], ["Huda R. · Operations Director", "Coral Gate Hotels", false]], note: "Switch to people at those companies, by exact title and seniority." },
        { label: "Select", query: "General Manager", chips: ["Emirate: Dubai", "Industry: Hospitality", "Seniority: Head +"], rows: [["Layla H. · General Manager", "Coral Gate Hotels", true], ["Dana T. · Head of Marketing", "Al Seef Kitchen Co.", true], ["Huda R. · Operations Director", "Coral Gate Hotels", false]], note: "Tick the ones worth it and save them to a list. Still free." },
      ],
    },
    preview: {
      columns: ["Record", "Type", "Industry", "Emirate", "Size", "Work email", "Phone"],
      rows: [
        ["Coral Gate Hotels", "Company", "Hospitality", "Dubai", "51–200", "Not applicable", { mask: "Phone" }],
        ["Layla H. · General Manager", "Person", "Hospitality", "Dubai", "51–200", { mask: "Email" }, "Not on file"],
        ["Gulfstone Contracting", "Company", "Construction", "Abu Dhabi", "201–500", "Not applicable", { mask: "Phone" }],
        ["Rashid M. · Head of Procurement", "Person", "Construction", "Abu Dhabi", "201–500", { mask: "Email" }, { mask: "Phone" }],
        ["Pearl Smile Dental", "Local business", "Dental clinic", "Sharjah", "Not on file", "Not on file", { mask: "Phone" }],
      ],
      csvName: "uaegtm-b2b-demonstration-data.csv",
      csv: [
        ["note", "FICTIONAL DEMONSTRATION DATA. Not real businesses or people. Contact values are never included in samples."],
        ["record_type", "name", "job_title", "company", "industry", "emirate", "area", "size_band", "website_domain", "work_email", "phone", "linkedin"],
        ["company", "Coral Gate Hotels", "", "", "Hospitality", "Dubai", "", "51-200", "coralgate.example", "", "on file (hidden)", "on file (hidden)"],
        ["person", "Layla H.", "General Manager", "Coral Gate Hotels", "Hospitality", "Dubai", "", "51-200", "coralgate.example", "on file (hidden)", "", "on file (hidden)"],
        ["company", "Gulfstone Contracting", "", "", "Construction", "Abu Dhabi", "Mussafah", "201-500", "gulfstone.example", "", "on file (hidden)", ""],
        ["person", "Rashid M.", "Head of Procurement", "Gulfstone Contracting", "Construction", "Abu Dhabi", "", "201-500", "gulfstone.example", "on file (hidden)", "on file (hidden)", ""],
        ["local_business", "Pearl Smile Dental", "", "", "Dental clinic", "Sharjah", "Al Majaz", "", "", "", "on file (hidden)", ""],
      ],
    },
    faqs: [
      { q: "What's included in the UAE B2B Database?", a: "Three record types in one search: companies, the decision-makers who work at them, and local businesses. The fields section above shows which are on every record and which appear only when the source has them." },
      { q: "Can I filter by emirate and area?", a: "Yes. Include or exclude any of the seven emirates. People and local businesses can also be narrowed to an area inside an emirate, where one is on file." },
      { q: "Can I find specific decision-makers?", a: "Yes. Search exact job titles (up to five at once), seniority and function, and combine them with industry, location and company size." },
      { q: "Can I see the data before I pay?", a: "Yes. Searching and previewing are free: you see every match and which contact channels are on file before spending a credit." },
      { q: "How do credits work? Is there a subscription?", a: "No subscription. You buy a one-time credit pack and spend credits only when you reveal a contact or export records. The cost is shown before you confirm, and anything your workspace already unlocked is free." },
      { q: "How do you handle data quality?", a: "Phone numbers and places are normalised, duplicates are only joined on strong signals (weaker matches go to review), and missing fields stay missing rather than being estimated. Email status is the source's claim; we don't run our own verification yet." },
      { q: "How can I export my selected records?", a: "Select records, choose the fields, check the quote and confirm. Exports download as CSV, which imports into HubSpot, Salesforce, Zoho or Pipedrive, and re-download free for 7 days. Exports open at launch; Google Sheets delivery is still in testing." },
      { q: "Can I request a custom list?", a: "Not as a separate service yet. The search covers most briefs; if yours is unusual, email us and we'll tell you honestly whether UAEGTM can do it." },
    ],
    final: { title: "Got your target market in mind?", mark: "target market", line: "Start with the companies you want to reach. Explore the data before deciding what to buy." },
  },
];

export const funnelFor = (key: string) => FUNNELS.find((f) => f.key === key);
