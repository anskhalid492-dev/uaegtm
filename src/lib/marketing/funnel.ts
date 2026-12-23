/**
 * Full-funnel landing pages (C-106). Each page's own sections live here; the facts every page shares
 * (data quality, delivery, pricing model, comparison) are in SHARED below and describe the product exactly as
 * it is today. Rules:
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
  problem: { title: string; mark: string; pairs: [string, string][] };
  get: { title: string; mark: string; intro: string; groups: { name: string; fields: [string, Availability, string][] }[]; notYet: string[] };
  audiences: { title: string; mark: string; items: [string, string][] };
  find: { title: string; mark: string; intro: string };
  demo: { title: string; mark: string; steps: { label: string; query: string; chips: string[]; rows: [string, string, boolean][]; note: string }[] };
  preview: { columns: string[]; rows: Cell[][]; csvName: string; csv: string[][] };
  scenarios: { who: string; problem: string; search: string; helps: string; outcome: string }[];
  faqs: Faq[];
  final: { title: string; mark: string; line: string };
};

/** Facts shared by every full-funnel page, written once so they can't drift between pages. */
export const SHARED = {
  quality: [
    ["Normalised on the way in", "Phone numbers are stored in international format, names and company suffixes are cleaned for matching, and places are mapped to the seven emirates and their areas."],
    ["Duplicates go to review, not into a merge", "The same person or company from two files is joined only on strong signals (the same LinkedIn profile or work email plus a matching name). Weaker matches are held for review instead of being merged."],
    ["Email status is the source's claim", "Where a file says an email was verified, we show it as the source's claim. UAEGTM doesn't run its own email verification yet."],
    ["Dates show when we saw it", "Records carry when our files first and last showed a fact. They're observation dates, not hire or leave dates."],
    ["Missing means missing", "A field that isn't on file stays empty. We never estimate headcount, revenue or contact details to fill a gap."],
    ["Removal requests are permanent", "If someone asks to be removed, they're suppressed across every search, list and export, and they don't come back with the next import."],
  ] as [string, string][],
  delivery: [
    { name: "Saved lists", status: "available" as const, line: "Save records to lists your workspace shares." },
    { name: "Habibi", status: "available" as const, line: "Describe a list in plain words and Habibi sets the filters." },
    { name: "CSV export", status: "launch" as const, line: "Export the records and fields you choose, after confirming the credit cost. Re-download the same export free for 7 days." },
    { name: "Google Sheets", status: "later" as const, line: "Send an export straight to a Google Sheet. In testing, not available yet." },
    { name: "Claude and ChatGPT", status: "later" as const, line: "Search UAEGTM from an AI assistant. In testing, not available yet." },
  ],
  credits: [
    ["Searching and previewing", "Free. Run as many searches as you like and see every match, with which channels are on file."],
    ["Revealing a contact", "Uses credits. The cost is shown before you confirm, and nothing is charged until you do."],
    ["Exporting records", "Uses credits for the fields you select. You see a quote first; confirming unlocks those fields for your workspace."],
    ["Anything already unlocked", "Free. A detail your workspace unlocked is never charged twice, for anyone on the team."],
  ] as [string, string][],
  compare: [
    ["Emirate and area targeting", "Built in on every search", "Filtering by hand"],
    ["Companies, people and local businesses", "In one place", "Separate sources and spreadsheets"],
    ["See results before paying", "Free preview of every match", "Hours of research up front"],
    ["How you pay", "One-time credits, no subscription", "Your team's time"],
    ["Decision-makers", "Listed with their company", "Looked up one by one"],
    ["Removal requests", "Applied everywhere, permanently", "Hard to track"],
  ] as [string, string, string][],
};

export const FUNNELS: FunnelContent[] = [
  {
    key: "b2b",
    mark: "put some names against it.",
    indicators: [["7", "emirates"], ["3", "record types"], ["11", "seniority levels"], ["20", "job functions"]],
    heroWindow: { tab: "All of UAEGTM", query: "Hospitality in Dubai", chips: ["Emirate: Dubai", "Industry: Hospitality", "Has: website"], rows: [["Coral Gate Hotels", "Company · 51–200 people · Dubai"], ["Layla H. · General Manager", "Person · Coral Gate Hotels"], ["Saffron Lane Café", "Local business · Jumeirah"]] },
    habibi: "Hotels in Dubai with a general manager on file",
    problem: {
      title: "Finding companies isn't the hard part. Finding the right ones is.",
      mark: "the right ones",
      pairs: [
        ["You prospect across five tabs: a directory, LinkedIn, Google Maps, a spreadsheet and someone's old list.", "Companies, people and local businesses sit in one search, with the same filters."],
        ["Your list is full of companies that were never going to buy.", "Filter by emirate, industry, size and channels until the list matches your customer."],
        ["You have a company name and nothing to qualify it with.", "See industry, size, headcount and founded year where the source has them."],
        ["Finding the decision-maker is a separate project.", "Open a company and its people are listed with their titles."],
        ["Spreadsheets multiply and nobody knows which is current.", "Save records to lists your whole workspace shares."],
      ],
    },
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
    find: { title: "Pick a market. We'll show you who's in it.", mark: "who's in it.", intro: "Start from an industry, a type of buyer or an emirate. Each one opens its own page with the businesses, roles and filters that matter there." },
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
    scenarios: [
      { who: "A lead generation agency", problem: "A client wants construction contractors in Abu Dhabi, with someone in procurement.", search: "Construction · Abu Dhabi · Head of Procurement", helps: "Companies and their procurement people come back in one search, with the channels on file for each.", outcome: "A client-ready list from one search, exported with only the fields the client asked for." },
      { who: "A software company", problem: "Outbound needs mid-size companies that already run a CRM.", search: "51–200 people · Technologies: Salesforce · Sales Director", helps: "The technologies filter finds people whose employer lists the tool.", outcome: "An opener that mentions the prospect's own stack." },
      { who: "A marketing agency", problem: "They want well-reviewed restaurants that don't have a website yet.", search: "Restaurants · Dubai · Rating 4+ · No website", helps: "Local businesses can be filtered by what they don't have.", outcome: "A list where the pitch is obvious before the first call." },
      { who: "A business development team", problem: "Next year's target accounts are a list of sectors and a gut feeling.", search: "Logistics + Manufacturing · 201–500 people · Dubai and Sharjah", helps: "Size, sector and emirate filters turn the gut feeling into named accounts.", outcome: "A shared list of target accounts the team can work through together." },
      { who: "A company looking for UAE partners", problem: "They need distributors in the northern emirates, not just Dubai.", search: "Wholesale and trading · Sharjah, Ajman, Ras Al Khaimah · Owner", helps: "Include several emirates at once and reach the owners directly.", outcome: "A partner shortlist outside the usual Dubai circle." },
    ],
    faqs: [
      { q: "What's included in the UAE B2B Database?", a: "Three record types in one search: companies, the decision-makers who work at them, and local businesses. Each has the fields listed above, marked by whether they're always there or only when the source has them." },
      { q: "How is the database organised?", a: "Every record is a company, a person or a local business. People are linked to their company, and every record carries its emirate where the source gives one." },
      { q: "Can I filter companies by emirate?", a: "Yes. Include or exclude any of the seven emirates. People and local businesses can also be narrowed to an area inside an emirate, where one is on file." },
      { q: "Can I find specific decision-makers?", a: "Yes. Search exact job titles (up to five at once), seniority and function, and combine them with industry, location and company size." },
      { q: "Can I preview records before buying?", a: "Yes. Searching and previewing are free: you see every match and which contact channels are on file before spending a credit." },
      { q: "How does the credit system work?", a: "You buy credits once and spend them when you reveal a contact or export records. The cost is shown before you confirm, and anything your workspace already unlocked is free." },
      { q: "Do I need a subscription?", a: "No. Credits are bought as one-time packs. There's no monthly fee and no per-seat price." },
      { q: "What happens if a record has missing information?", a: "It stays missing. We don't estimate fields to fill gaps, and the preview shows which channels are on file before you pay for anything." },
      { q: "How can I export my selected records?", a: "Select records, choose the fields you want, check the quote and confirm. Exports download as CSV, and the same export re-downloads free for 7 days. Exports open at launch." },
      { q: "Can I request a custom list?", a: "Not as a separate service yet. The search covers most briefs; if yours is unusual, email us and we'll tell you honestly whether UAEGTM can do it." },
    ],
    final: { title: "Got your target market in mind?", mark: "target market", line: "Start with the companies you want to reach. Explore the data before deciding what to buy." },
  },
];

export const funnelFor = (key: string) => FUNNELS.find((f) => f.key === key);
