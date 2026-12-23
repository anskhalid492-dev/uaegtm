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
  {
    key: "companies",
    mark: "company by company.",
    indicators: [["7", "emirates"], ["6", "channels on file"], ["2", "ways on every filter: include or exclude"]],
    heroWindow: { tab: "Companies", query: "Logistics", chips: ["Emirate: Dubai, Abu Dhabi", "Size: 51–200", "Has: website"], rows: [["Falcon Route Freight", "Logistics · 51–200 · Dubai"], ["Qasr Cargo Services", "Logistics · 51–200 · Abu Dhabi"], ["Bluewater 3PL", "Logistics · 51–200 · Dubai"]] },
    habibi: "Logistics companies in Dubai or Abu Dhabi with 51 to 200 people",
    get: {
      title: "The facts that decide whether a company is worth a call.",
      mark: "worth a call.",
      intro: "Company records carry what sales teams qualify on, and show which channels exist before you spend anything.",
      groups: [
        { name: "Identity", fields: [["Company name", "always", "As the source gives it"], ["Website domain", "on-file", "Searchable on its own"], ["Head office", "on-file", "Emirate and country"]] },
        { name: "Size and age", fields: [["Size band", "on-file", "Standard employee-size bands"], ["Exact headcount", "on-file", "Only where the source states it"], ["Founded year and revenue", "on-file", "Revenue as the source reports it"]] },
        { name: "Reachability", fields: [["Channels on file", "on-file", "Website, LinkedIn, phone, generic inbox, Facebook, X"], ["Company phone", "on-file", "Hidden until you reveal it"], ["People at the company", "on-file", "Open the company to see its decision-makers"]] },
      ],
      notYet: ["Free-zone and licence-type filters", "Hiring, funding or tender signals", "Estimated revenue or headcount (we never estimate)"],
    },
    demo: {
      title: "From a sector to a shortlist in four clicks.",
      mark: "a shortlist",
      steps: [
        { label: "Search", query: "Logistics", chips: [], rows: [["Falcon Route Freight", "Company · Dubai", false], ["Qasr Cargo Services", "Company · Abu Dhabi", false], ["Northgate Haulage", "Company · Sharjah", false], ["Bluewater 3PL", "Company · Dubai", false], ["Wadi Line Transport", "Company · Fujairah", false]], note: "One word returns logistics companies across every emirate." },
        { label: "Filter", query: "Logistics", chips: ["Emirate: Dubai, Abu Dhabi", "Size: 51–200"], rows: [["Falcon Route Freight", "Company · 51–200 · Dubai", false], ["Qasr Cargo Services", "Company · 51–200 · Abu Dhabi", false], ["Bluewater 3PL", "Company · 51–200 · Dubai", false]], note: "Keep two emirates and the size band that buys from you." },
        { label: "Exclude", query: "Logistics", chips: ["Emirate: Dubai, Abu Dhabi", "Size: 51–200", "Has: website", "Not: Freight forwarding"], rows: [["Qasr Cargo Services", "Company · 51–200 · Abu Dhabi", false], ["Bluewater 3PL", "Company · 51–200 · Dubai", false]], note: "Require a website and exclude the sub-sector you don't serve." },
        { label: "Select", query: "Logistics", chips: ["Emirate: Dubai, Abu Dhabi", "Size: 51–200", "Has: website", "Not: Freight forwarding"], rows: [["Qasr Cargo Services", "Company · 51–200 · Abu Dhabi", true], ["Bluewater 3PL", "Company · 51–200 · Dubai", true]], note: "Save the accounts to a list, then open each one to see its people." },
      ],
    },
    preview: {
      columns: ["Company", "Industry", "Emirate", "Size", "Founded", "Website", "Phone"],
      rows: [
        ["Falcon Route Freight", "Logistics", "Dubai", "51–200", "2009", "falconroute.example", { mask: "Phone" }],
        ["Gulfstone Contracting", "Construction", "Abu Dhabi", "201–500", "Not on file", "gulfstone.example", { mask: "Phone" }],
        ["Marjan Bay Resort", "Hospitality", "Ras Al Khaimah", "201–500", "2014", "marjanbay.example", "Not on file"],
        ["Ledger Line Advisory", "Professional services", "Sharjah", "11–50", "2018", "Not on file", { mask: "Phone" }],
        ["Crescent Polymer Industries", "Manufacturing", "Ajman", "51–200", "Not on file", "crescentpolymer.example", { mask: "Phone" }],
      ],
      csvName: "uaegtm-companies-demonstration-data.csv",
      csv: [
        ["note", "FICTIONAL DEMONSTRATION DATA. Not real businesses. Contact values are never included in samples."],
        ["company", "industry", "emirate", "size_band", "founded_year", "website_domain", "phone", "linkedin"],
        ["Falcon Route Freight", "Logistics", "Dubai", "51-200", "2009", "falconroute.example", "on file (hidden)", "on file (hidden)"],
        ["Gulfstone Contracting", "Construction", "Abu Dhabi", "201-500", "", "gulfstone.example", "on file (hidden)", ""],
        ["Marjan Bay Resort", "Hospitality", "Ras Al Khaimah", "201-500", "2014", "marjanbay.example", "", "on file (hidden)"],
        ["Ledger Line Advisory", "Professional services", "Sharjah", "11-50", "2018", "", "on file (hidden)", ""],
        ["Crescent Polymer Industries", "Manufacturing", "Ajman", "51-200", "", "crescentpolymer.example", "on file (hidden)", ""],
      ],
    },
    audiences: {
      title: "For teams who qualify on the company first.",
      mark: "the company first.",
      items: [
        ["SDR teams", "Build territory lists by emirate, sector and size, then work them account by account."],
        ["Account-based marketers", "Shortlist the accounts that match your ideal customer before anyone writes an email."],
        ["Partnership managers", "Find companies of the right size in neighbouring sectors to co-sell with."],
        ["Agencies building client lists", "Turn a client's brief (sector, size, emirate) into a list of named companies."],
        ["Analysts and investors", "See how companies in a sector spread across emirates and size bands."],
        ["Companies entering the UAE", "Map the companies in your sector before you choose where to set up."],
      ],
    },
    faqs: [
      { q: "What does a company record include?", a: "Name, website domain, head-office emirate and country, size band, and, where the source states them, exact headcount, founded year and revenue. It also shows which channels are on file: website, LinkedIn, phone, generic inbox, Facebook and X." },
      { q: "Can I exclude industries or emirates?", a: "Yes. Every filter can include or exclude, so you can keep Dubai and Abu Dhabi but drop a sub-sector you don't serve." },
      { q: "Can I see who works at a company?", a: "Yes. Open a company and its decision-makers are listed with their titles. Their contact details stay hidden until you reveal them." },
      { q: "Is revenue or headcount ever estimated?", a: "No. Both appear only when the source states them. A blank field means the source didn't have it." },
      { q: "Can I see the data before I pay?", a: "Yes. Searching and previewing are free. You see every matching company and which channels are on file before spending a credit." },
      { q: "How do credits work? Is there a subscription?", a: "No subscription. You buy a one-time credit pack and spend credits only when you reveal a contact or export records. The cost is shown before you confirm." },
      { q: "How can I export my selected records?", a: "Select companies, choose the fields, check the quote and confirm. Exports download as CSV for your CRM and re-download free for 7 days. Exports open at launch." },
      { q: "Can I request a custom list?", a: "Not as a separate service yet. The filters cover most briefs; if yours is unusual, email us and we'll tell you honestly whether UAEGTM can do it." },
    ],
    final: { title: "Know which companies you want?", mark: "companies you want", line: "Filter the UAE down to your accounts and preview every one before you spend a credit." },
  },
  {
    key: "local",
    mark: "searchable.",
    indicators: [["7", "emirates"], ["13", "channels on file"], ["2", "ways per channel: has it or doesn't"]],
    heroWindow: { tab: "Local businesses", query: "Dental clinics", chips: ["Emirate: Sharjah", "Doesn't have: website", "Rating: 4+"], rows: [["Pearl Smile Dental", "Dental clinic · Al Majaz"], ["Bright Arch Dental Centre", "Dental clinic · Al Nahda"], ["Al Khan Family Dental", "Dental clinic · Al Khan"]] },
    habibi: "Well-rated dental clinics in Sharjah with no website",
    get: {
      title: "The businesses corporate databases skip.",
      mark: "corporate databases skip.",
      intro: "Clinics, salons, cafés, garages and gyms, searchable by what they do, where they trade and how they show up online.",
      groups: [
        { name: "What and where", fields: [["Business name", "always", "As listed by the source"], ["Categories", "on-file", "Primary and secondary, so a café-bakery shows up as both"], ["Emirate and area", "on-file", "Down to the neighbourhood"]] },
        { name: "Reputation", fields: [["Rating", "on-file", "As the source states it"], ["Review count", "on-file", "How many reviews the source shows"]] },
        { name: "Online presence", fields: [["13 channels", "on-file", "Website, email, phone, WhatsApp, Instagram, Facebook, LinkedIn, X, YouTube, TikTok, Pinterest, Snapchat, Telegram"], ["Contact details", "on-file", "Hidden until you reveal them"]] },
      ],
      notYet: ["Business size or revenue", "Opening hours", "Owner names"],
    },
    demo: {
      title: "Search by what's missing, not just what's there.",
      mark: "what's missing,",
      steps: [
        { label: "Search", query: "Dental clinics", chips: [], rows: [["Pearl Smile Dental", "Dental clinic · Sharjah", false], ["Marina Bright Dental", "Dental clinic · Dubai", false], ["Corniche Dental Care", "Dental clinic · Abu Dhabi", false], ["Bright Arch Dental Centre", "Dental clinic · Sharjah", false], ["Al Khan Family Dental", "Dental clinic · Sharjah", false]], note: "One category returns clinics across every emirate." },
        { label: "Pick the area", query: "Dental clinics", chips: ["Emirate: Sharjah"], rows: [["Pearl Smile Dental", "Al Majaz · Sharjah", false], ["Bright Arch Dental Centre", "Al Nahda · Sharjah", false], ["Al Khan Family Dental", "Al Khan · Sharjah", false], ["Muwaileh Smile Studio", "Muwaileh · Sharjah", false]], note: "Keep one emirate, or go down to the areas your team covers." },
        { label: "Find the gap", query: "Dental clinics", chips: ["Emirate: Sharjah", "Doesn't have: website", "Rating: 4+"], rows: [["Pearl Smile Dental", "No website · rated 4+", false], ["Al Khan Family Dental", "No website · rated 4+", false]], note: "Well-rated, but no website: the pitch writes itself." },
        { label: "Select", query: "Dental clinics", chips: ["Emirate: Sharjah", "Doesn't have: website", "Rating: 4+"], rows: [["Pearl Smile Dental", "No website · rated 4+", true], ["Al Khan Family Dental", "No website · rated 4+", true]], note: "Save them to a list. Still free." },
      ],
    },
    preview: {
      columns: ["Business", "Category", "Area", "Emirate", "Rating", "Channels on file", "Phone"],
      rows: [
        ["Pearl Smile Dental", "Dental clinic", "Al Majaz", "Sharjah", "4.6", { channels: [["Website", false], ["WhatsApp", true], ["Instagram", true]] }, { mask: "Phone" }],
        ["Nakhla Coffee Roasters", "Café", "Al Quoz", "Dubai", "4.4", { channels: [["Website", true], ["WhatsApp", false], ["Instagram", true]] }, { mask: "Phone" }],
        ["Bluefin Auto Care", "Car repair", "Industrial Area 6", "Sharjah", "Not on file", { channels: [["Website", false], ["WhatsApp", true], ["Instagram", false]] }, { mask: "Phone" }],
        ["Ghaf Tailoring House", "Tailor", "Al Nuaimiya", "Ajman", "4.8", { channels: [["Website", false], ["WhatsApp", false], ["Instagram", true]] }, "Not on file"],
        ["Peak Form Fitness", "Gym", "Khalifa City", "Abu Dhabi", "4.2", { channels: [["Website", true], ["WhatsApp", true], ["Instagram", true]] }, { mask: "Phone" }],
      ],
      csvName: "uaegtm-local-business-demonstration-data.csv",
      csv: [
        ["note", "FICTIONAL DEMONSTRATION DATA. Not real businesses. Contact values are never included in samples."],
        ["business", "category", "area", "emirate", "rating", "has_website", "has_whatsapp", "has_instagram", "phone"],
        ["Pearl Smile Dental", "Dental clinic", "Al Majaz", "Sharjah", "4.6", "no", "yes", "yes", "on file (hidden)"],
        ["Nakhla Coffee Roasters", "Cafe", "Al Quoz", "Dubai", "4.4", "yes", "no", "yes", "on file (hidden)"],
        ["Bluefin Auto Care", "Car repair", "Industrial Area 6", "Sharjah", "", "no", "yes", "no", "on file (hidden)"],
        ["Ghaf Tailoring House", "Tailor", "Al Nuaimiya", "Ajman", "4.8", "no", "no", "yes", ""],
        ["Peak Form Fitness", "Gym", "Khalifa City", "Abu Dhabi", "4.2", "yes", "yes", "yes", "on file (hidden)"],
      ],
    },
    audiences: {
      title: "For anyone who sells to the high street.",
      mark: "the high street.",
      items: [
        ["Digital and web agencies", "Find businesses with no website or no Instagram, and open with the gap you'd fix."],
        ["SME software and POS sellers", "List restaurants, salons or clinics in the areas your reps cover."],
        ["Delivery and payments platforms", "Spot well-rated venues that aren't reachable online yet."],
        ["Suppliers and distributors", "Build route lists of shops and outlets, area by area."],
        ["Field sales teams", "Plan visits by neighbourhood instead of driving across the city."],
        ["Franchise and expansion teams", "See which categories already crowd an area before you open there."],
      ],
    },
    faqs: [
      { q: "What kinds of businesses are included?", a: "Local establishments such as clinics, salons, cafés, restaurants, garages, gyms and shops, each with its categories, emirate and area where the source gives them." },
      { q: "What does \"doesn't have\" mean?", a: "Every one of the 13 channels can be filtered both ways. \"Doesn't have: website\" keeps only businesses with no website on file, which is how Opportunity Finder works." },
      { q: "Where do ratings and review counts come from?", a: "They're shown as the source states them. We don't calculate or adjust them." },
      { q: "Can I search a single neighbourhood?", a: "Yes. Pick an emirate, then one or more areas inside it, where the record has an area." },
      { q: "Can I see the data before I pay?", a: "Yes. Searching and previewing are free. You see every matching business and which channels are on file before spending a credit." },
      { q: "How do credits work? Is there a subscription?", a: "No subscription. You buy a one-time credit pack and spend credits only when you reveal a contact or export records. The cost is shown before you confirm." },
      { q: "How can I export my selected records?", a: "Select businesses, choose the fields, check the quote and confirm. Exports download as CSV and re-download free for 7 days. Exports open at launch." },
      { q: "Can I request a custom list?", a: "Not as a separate service yet. The filters cover most briefs; if yours is unusual, email us and we'll tell you honestly whether UAEGTM can do it." },
    ],
    final: { title: "Got a neighbourhood in mind?", mark: "neighbourhood", line: "Pick a category and an area, and see every business there before you spend a credit." },
  },
  {
    key: "people",
    mark: "the person who decides.",
    indicators: [["7", "emirates"], ["11", "seniority levels"], ["20", "job functions"], ["5", "titles per search"]],
    heroWindow: { tab: "People", query: "Head of Procurement", chips: ["Emirate: Abu Dhabi", "Industry: Construction", "Seniority: Head +"], rows: [["Rashid M. · Head of Procurement", "Gulfstone Contracting · Abu Dhabi"], ["Noura K. · Head of Procurement", "Saadiyat Build Co. · Abu Dhabi"], ["Imran S. · Procurement Director", "Delma Infrastructure · Abu Dhabi"]] },
    habibi: "Procurement heads at construction companies in Abu Dhabi",
    get: {
      title: "The person, the company, and how to reach them.",
      mark: "how to reach them.",
      intro: "Each person is linked to their employer, so you qualify the company and the contact in one place.",
      groups: [
        { name: "The person", fields: [["Name and job title", "always", "Titles searchable as exact phrases"], ["Seniority and function", "on-file", "Derived from the title where it's clear"], ["Location", "on-file", "Emirate or area"]] },
        { name: "Their employer", fields: [["Company", "on-file", "With its industry and size"], ["Employer technologies", "on-file", "Tools the employer lists, like Salesforce"]] },
        { name: "Reaching them", fields: [["Work email", "on-file", "Hidden until you reveal it"], ["Direct phone and LinkedIn", "on-file", "A company switchboard is never shown as a direct line"], ["Email status", "on-file", "The source's claim, shown as such"]] },
      ],
      notYet: ["Our own email verification", "Job-change alerts", "Hire or leave dates (we show when our files saw a role, not when it started)"],
    },
    demo: {
      title: "Type the title you want. Get exactly that title.",
      mark: "exactly that title.",
      steps: [
        { label: "Type a title", query: "Head of Procurement", chips: [], rows: [["Rashid M. · Head of Procurement", "Gulfstone Contracting · Abu Dhabi", false], ["Leila A. · Head of Procurement", "Marina Health Group · Dubai", false], ["Omar F. · Head of Procurement", "Northgate Haulage · Sharjah", false]], note: "Exact match: no procurement officers padding the list." },
        { label: "Add industry and place", query: "Head of Procurement", chips: ["Industry: Construction", "Emirate: Abu Dhabi"], rows: [["Rashid M. · Head of Procurement", "Gulfstone Contracting · Abu Dhabi", false], ["Noura K. · Head of Procurement", "Saadiyat Build Co. · Abu Dhabi", false]], note: "Typed industry and emirate, matched exactly too." },
        { label: "Widen by seniority", query: "Head of Procurement, Procurement Director", chips: ["Industry: Construction", "Emirate: Abu Dhabi", "Seniority: Head +"], rows: [["Rashid M. · Head of Procurement", "Gulfstone Contracting · Abu Dhabi", false], ["Noura K. · Head of Procurement", "Saadiyat Build Co. · Abu Dhabi", false], ["Imran S. · Procurement Director", "Delma Infrastructure · Abu Dhabi", false]], note: "Add a second title and a seniority floor." },
        { label: "Select", query: "Head of Procurement, Procurement Director", chips: ["Industry: Construction", "Emirate: Abu Dhabi", "Seniority: Head +"], rows: [["Rashid M. · Head of Procurement", "Gulfstone Contracting · Abu Dhabi", true], ["Noura K. · Head of Procurement", "Saadiyat Build Co. · Abu Dhabi", true], ["Imran S. · Procurement Director", "Delma Infrastructure · Abu Dhabi", true]], note: "Save the people to a list. Revealing contacts is the only paid step." },
      ],
    },
    preview: {
      columns: ["Person", "Company", "Industry", "Emirate", "Seniority", "Work email", "Direct phone"],
      rows: [
        ["Rashid M. · Head of Procurement", "Gulfstone Contracting", "Construction", "Abu Dhabi", "Head", { mask: "Email" }, { mask: "Phone" }],
        ["Layla H. · General Manager", "Coral Gate Hotels", "Hospitality", "Dubai", "Executive", { mask: "Email" }, "Not on file"],
        ["Sami D. · CTO", "Ledger Line Advisory", "Professional services", "Sharjah", "C-level", { mask: "Email" }, { mask: "Phone" }],
        ["Hessa B. · HR Director", "Marjan Bay Resort", "Hospitality", "Ras Al Khaimah", "Director", "Not on file", { mask: "Phone" }],
        ["Karim T. · Sales Manager", "Falcon Route Freight", "Logistics", "Dubai", "Manager", { mask: "Email" }, "Not on file"],
      ],
      csvName: "uaegtm-decision-makers-demonstration-data.csv",
      csv: [
        ["note", "FICTIONAL DEMONSTRATION DATA. Not real people. Contact values are never included in samples."],
        ["name", "job_title", "company", "industry", "emirate", "seniority", "work_email", "direct_phone", "linkedin"],
        ["Rashid M.", "Head of Procurement", "Gulfstone Contracting", "Construction", "Abu Dhabi", "Head", "on file (hidden)", "on file (hidden)", ""],
        ["Layla H.", "General Manager", "Coral Gate Hotels", "Hospitality", "Dubai", "Executive", "on file (hidden)", "", "on file (hidden)"],
        ["Sami D.", "CTO", "Ledger Line Advisory", "Professional services", "Sharjah", "C-level", "on file (hidden)", "on file (hidden)", "on file (hidden)"],
        ["Hessa B.", "HR Director", "Marjan Bay Resort", "Hospitality", "Ras Al Khaimah", "Director", "", "on file (hidden)", ""],
        ["Karim T.", "Sales Manager", "Falcon Route Freight", "Logistics", "Dubai", "Manager", "on file (hidden)", "", ""],
      ],
    },
    audiences: {
      title: "For people who need a name, not a company.",
      mark: "a name,",
      items: [
        ["Outbound SDRs", "Build sequences around the exact titles that buy from you, in the emirates you cover."],
        ["Account executives", "Find the second and third stakeholder at an account before the deal stalls."],
        ["Recruiters", "Map senior people by function and seniority across the emirates."],
        ["Lead generation agencies", "Deliver contact lists to a client's title brief, matched exactly."],
        ["Founders selling their first deals", "Reach the person who signs, not a general inbox."],
        ["Event and partnership teams", "Invite the right level of seniority from the right sectors."],
      ],
    },
    faqs: [
      { q: "How exact is title matching?", a: "Exact. Type up to five job titles and you get those titles, not loosely related ones. Industry and location are matched exactly to the words you type as well." },
      { q: "Can I filter by seniority and function?", a: "Yes: 11 seniority levels and 20 functions, each with include or exclude, combined with industry, location, employer size and technologies." },
      { q: "Are emails verified?", a: "Where a source says an email was verified, we show that as the source's claim. UAEGTM doesn't run its own verification yet." },
      { q: "Is a company number ever shown as a direct phone?", a: "No. Switchboard numbers belong to the company record; only numbers on file as a person's direct line show as their direct phone." },
      { q: "Can I see the data before I pay?", a: "Yes. Searching and previewing are free. You see every match and whether an email, direct phone or LinkedIn is on file before spending a credit." },
      { q: "How do credits work? Is there a subscription?", a: "No subscription. You buy a one-time credit pack and spend credits only when you reveal a contact or export records. A detail your workspace unlocked is never charged twice." },
      { q: "How can I export my selected records?", a: "Select people, choose the fields, check the quote and confirm. Exports download as CSV for your CRM or sequencer and re-download free for 7 days. Exports open at launch." },
      { q: "Can I request a custom list?", a: "Not as a separate service yet. The filters cover most briefs; if yours is unusual, email us and we'll tell you honestly whether UAEGTM can do it." },
    ],
    final: { title: "Know the title you're after?", mark: "the title", line: "Type it, add the emirate and industry, and preview every match before you spend a credit." },
  },
];

export const funnelFor = (key: string) => FUNNELS.find((f) => f.key === key);
