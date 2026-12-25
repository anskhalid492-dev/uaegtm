/**
 * Competitor comparison pages (C-136, /compare/[competitor]): UAEGTM next to Lusha, Apollo, Cognism, Adapt and
 * GulfLeads. Pro-UAEGTM, but every statement about a competitor comes from that competitor's own website, read on
 * the date in `checked`, and is listed in `sources` (research notes: docs/marketing/competitor-research.md).
 * A fact we could only read second-hand is marked `secondHand` and named as such on the page.
 *
 * Rules: no ratings, review scores, customer counts or coverage numbers for either side; no "more accurate" claims;
 * UAEGTM rows describe only what the app does today (real filter names, credits, reveals, exports). Prices for
 * UAEGTM are never written here: the page reads them live from the database. Competitor prices are theirs, in
 * their currency, with the date we read them. No logos are copied: the hero shows the competitor's name as text
 * until the founder supplies official files (`logo`, served unchanged from /brand/compare/).
 */
import type { ShotKind } from "./app-shots";

export type Source = { label: string; url: string; secondHand?: boolean };
export type Row = { label: string; uaegtm: string; them: string };
export type Scenario = { who: string; pick: "UAEGTM" | "Them" | "Both"; why: string };
export type Faq = { q: string; a: string };

export type Competitor = {
  /** Inventory key (H1, tagline, SEO title and meta live there). */
  key: string;
  slug: string;
  name: string;
  /** What the competitor is, in one line, for the table header and structured data. */
  kind: string;
  site: string;
  /** Official logo file supplied by the founder, served unchanged from /brand/compare/ (never redrawn). */
  logo: { src: string; shape: "icon" | "wordmark" };
  checked: string;
  /** The exact phrase of the H1 painted with the highlight. */
  mark: string;
  /** The direct answer under the hero: when to pick each tool, then one line on how they differ. */
  pick: { uaegtm: string; them: string };
  answer: string;
  /** Official logo, supplied by the founder: a square app icon or a wide wordmark. */
  rows: Row[];
  why: { title: string; body: string }[];
  demo: { search: ShotKind; title: string; line: string; filters: string[]; rows: [string, string][] };
  /** Their pricing model, from their own pricing page. */
  pricing: { model: string; detail: string[] };
  scenarios: Scenario[];
  faqs: Faq[];
  sources: Source[];
};

const CHECKED = "25 December 2026";

/** UAEGTM's side, the same on every page so the table never drifts from the product. */
export const UAEGTM_FACTS = {
  focus: "Only the UAE: companies, people and local businesses across the seven emirates",
  searches: "Three searches: Companies, People and Local businesses",
  local: "Local businesses by category, emirate and area, with Has / Doesn't have and rating filters (Opportunity Finder)",
  pay: "Credit packs, paid as you go; searching and previewing cost nothing",
  reveal: "Credits only when you reveal a contact or export records; unlocked fields stay unlocked for your workspace",
  ai: "Habibi turns a sentence into search filters you can check before running",
  out: "CSV export, Google Sheets and MCP for Claude and ChatGPT (at launch)",
  privacy: "One removal list checked on every search, reveal and export",
} as const;

export const COMPETITORS: Competitor[] = [
  {
    key: "compare-lusha",
    slug: "lusha",
    logo: { src: "/brand/compare/lusha.png", shape: "icon" },
    name: "Lusha",
    kind: "Global B2B contact data platform with a browser extension",
    site: "https://www.lusha.com",
    checked: CHECKED,
    mark: "in the UAE",
    pick: { uaegtm: "The UAE is your market and you want to search it by emirate, area and local business category, paying credits only for the contacts you reveal.", them: "You prospect worldwide from LinkedIn and your CRM and want one extension that works in every country." },
    answer: "Lusha sells monthly or annual subscriptions with a credit allowance; its own documentation says coverage is stronger in English-speaking markets and varies by country. UAEGTM covers one country and goes down to the shop, clinic and café level, which a global contact tool doesn't index.",
    rows: [
      { label: "Market focus", uaegtm: UAEGTM_FACTS.focus, them: "Global B2B contacts and companies; Lusha's docs say coverage varies by region and is stronger in English-speaking markets" },
      { label: "How you search", uaegtm: UAEGTM_FACTS.searches, them: "Web platform plus an extension for LinkedIn, CRMs, Gmail and any website" },
      { label: "Local businesses", uaegtm: UAEGTM_FACTS.local, them: "B2B companies and their employees; no local shop or clinic search on its pricing page" },
      { label: "How you pay", uaegtm: UAEGTM_FACTS.pay, them: "Subscription that renews automatically: Free, Starter, Pro, Premium and custom Scale" },
      { label: "What a contact costs", uaegtm: UAEGTM_FACTS.reveal, them: "1 credit for an email, 5 credits for a phone number" },
      { label: "Unused credits", uaegtm: "Each pack's credits follow the expiry shown on the pricing page", them: "Annual plans reset unused credits at the end of the year; monthly Pro and Premium roll over up to twice the monthly cap" },
      { label: "AI and assistants", uaegtm: UAEGTM_FACTS.ai, them: "AI Assistant, AI Top Leads and MCP on every plan" },
      { label: "Where data goes", uaegtm: UAEGTM_FACTS.out, them: "CRM export on all plans; API, webhooks and CRM auto-sync on higher plans" },
    ],
    why: [
      { title: "Search the UAE the way it's laid out", body: "Filter companies by HQ emirate and local businesses by emirate and area, so a Sharjah list is a Sharjah list and not a country filter on a global database." },
      { title: "Reach businesses that aren't on LinkedIn", body: "Salons, clinics, workshops and restaurants rarely have a company page. The Local businesses search lists them by category, with the channels on file." },
      { title: "Pay for reveals, not for seats", body: "Packs are bought when you need them. Searching and previewing results are free, and a field you unlock stays unlocked for the whole workspace." },
      { title: "Find gaps you can sell into", body: "Opportunity Finder searches for what a business doesn't have, such as a website or online booking, which is the opening for agencies and software sellers." },
    ],
    demo: {
      search: "local",
      title: "A list found by area, not by profile",
      line: "Clinics in Dubai Marina with an Instagram account but no website, built filter by filter.",
      filters: ["Category: Dental clinic", "Emirate: Dubai", "Area: Dubai Marina", "Doesn't have: Website"],
      rows: [["Marina Smile Studio", "Dental clinic · Dubai Marina · Instagram on file"], ["Harbour Dental Care", "Dental clinic · Dubai Marina · Phone on file"], ["Bluewave Dental Lounge", "Dental clinic · Dubai Marina · Instagram on file"], ["Pearl Point Clinic", "Dental clinic · JBR · Phone on file"], ["Coastline Family Dental", "Dental clinic · Dubai Marina · WhatsApp on file"]],
    },
    pricing: {
      model: "Per-month subscription with a credit allowance",
      detail: ["Free: 40 credits a month", "Starter: US$49.90 a month, or US$37.45 a month billed yearly, 400 credits", "Pro: US$69.90 a month, or US$52.45 billed yearly, 600 credits", "Premium: US$399.90 a month, or US$299.95 billed yearly, 3,400 credits", "Scale: custom price and credits"],
    },
    scenarios: [
      { who: "An agency building lists of Dubai clinics, salons and restaurants", pick: "UAEGTM", why: "These businesses are found by category and area, which is what the Local businesses search does." },
      { who: "An SDR team that books calls in the US, Europe and the UAE from LinkedIn", pick: "Them", why: "One extension across every country fits a global workflow better than a single-country search." },
      { who: "A sales team focused on the UAE that already uses Lusha for other regions", pick: "Both", why: "Keep Lusha for other markets and use UAEGTM for emirate-level lists and local businesses." },
    ],
    faqs: [
      { q: "Is UAEGTM a Lusha alternative for the UAE?", a: "Yes, if your prospects are in the UAE. UAEGTM covers only the UAE and lets you search companies, people and local businesses by emirate and area. Lusha is a global tool used mostly from its browser extension." },
      { q: "How does pricing compare?", a: "Lusha sells subscriptions with a monthly or yearly credit allowance. UAEGTM sells credit packs you buy when you need them, and searching and previewing results cost nothing. Current UAEGTM prices are on the pricing page." },
      { q: "Does UAEGTM have a browser extension like Lusha?", a: "No. UAEGTM is a web app with three searches, plus MCP for Claude and ChatGPT and Google Sheets exports at launch. If you work mostly on LinkedIn profiles, Lusha's extension suits that habit." },
      { q: "What does a phone number cost on each?", a: "On Lusha a phone number costs 5 credits and an email 1 credit, according to its pricing page. On UAEGTM the credits per reveal are set on the pricing page and shown before you confirm." },
      { q: "Can I find local businesses on Lusha?", a: "Lusha's pricing page describes B2B contacts and companies. UAEGTM has a separate Local businesses search for shops, clinics, cafés and services by category, emirate and area." },
      { q: "Do unused credits carry over?", a: "On Lusha's yearly plans unused credits reset at the end of the year. On UAEGTM each pack follows the expiry rule shown on the pricing page." },
      { q: "Is UAEGTM data compliant?", a: "UAEGTM keeps one removal list that every search, reveal and export checks, and handles privacy requests through its contact address. The UAE's PDPL applies to both tools when you contact people in the UAE." },
    ],
    sources: [
      { label: "Lusha pricing", url: "https://www.lusha.com/pricing/" },
      { label: "Lusha docs: data coverage", url: "https://docs.lusha.com/data-coverage" },
    ],
  },
  {
    key: "compare-apollo",
    slug: "apollo",
    logo: { src: "/brand/compare/apollo.png", shape: "icon" },
    name: "Apollo.io",
    kind: "Global sales platform with a contact database, email sequences and a dialer",
    site: "https://www.apollo.io",
    checked: CHECKED,
    mark: "UAE sales teams",
    pick: { uaegtm: "You need lists of UAE companies, decision-makers and local businesses and already send email from another tool.", them: "You want one global platform that also runs your email sequences, calls and meetings." },
    answer: "Apollo bundles data with outreach and charges per seat on a subscription, with credits that reset each billing cycle. UAEGTM does one job, finding the right UAE records, and charges credits only when you reveal or export.",
    rows: [
      { label: "Market focus", uaegtm: UAEGTM_FACTS.focus, them: "Global contact and company database" },
      { label: "What it does", uaegtm: "Finds and exports UAE records; you send from your own tools", them: "Data plus email campaigns, a dialer, meetings and AI agents in one platform" },
      { label: "Local businesses", uaegtm: UAEGTM_FACTS.local, them: "B2B companies and contacts; no local business search on its pricing page" },
      { label: "How you pay", uaegtm: UAEGTM_FACTS.pay, them: "Per-seat subscription, monthly or yearly: Free, Basic, Professional and Custom" },
      { label: "Credits", uaegtm: UAEGTM_FACTS.reveal, them: "Pooled across the team, reset each billing cycle; unused credits, add-ons included, expire" },
      { label: "AI and assistants", uaegtm: UAEGTM_FACTS.ai, them: "AI Assistant, Apollo Agents and MCP" },
      { label: "Where data goes", uaegtm: UAEGTM_FACTS.out, them: "Salesforce, HubSpot, Outreach and other integrations; API on Custom plans" },
      { label: "Terms of use", uaegtm: "Data for your own sales and marketing; removal requests honoured on every path", them: "Standard plans are for internal business use; reselling or powering other products needs a separate agreement" },
    ],
    why: [
      { title: "No seats to count", body: "Every member works from the same workspace credits. You add people without adding a monthly seat price." },
      { title: "Credits that match the work", body: "Searching and previewing are free. Credits go only on reveals and exports, and a field unlocked once stays unlocked for the workspace." },
      { title: "The UAE beyond company pages", body: "Local businesses, from salons to workshops, sit in their own search with the channels on file, which a global B2B database doesn't index." },
      { title: "Keep your sending stack", body: "If you already run sequences in another tool, export CSVs or send rows to Google Sheets instead of moving your outreach." },
    ],
    demo: {
      search: "people",
      title: "Abu Dhabi procurement, narrowed down",
      line: "Procurement managers at mid-sized construction firms, the way a UAE seller would build the list.",
      filters: ["Job titles: Procurement Manager", "Industry: Construction", "Location: Abu Dhabi", "Employer size: 201-500 employees"],
      rows: [["Rami K.", "Procurement Manager · Falcon Ridge Contracting"], ["Noura S.", "Head of Procurement · Desert Line Builders"], ["Imran P.", "Procurement Manager · Corniche Build Group"], ["Layla A.", "Senior Buyer · Saadiyat Structures"], ["Faisal D.", "Procurement Lead · Reem Works LLC"]],
    },
    pricing: {
      model: "Per-seat subscription, monthly or yearly",
      detail: ["Free, Basic, Professional and Custom plans", "Credits are pooled across the team and reset each billing cycle", "Unused credits, including add-ons, expire at the end of the cycle", "Yearly billing is discounted and paid upfront", "Exact per-seat prices are on Apollo's pricing page"],
    },
    scenarios: [
      { who: "A two-person UAE startup that already sends from Gmail and a sequencing tool", pick: "UAEGTM", why: "Credit packs without seats, and lists that export to the tools they already use." },
      { who: "A sales team that wants data, sequences and a dialer in one place across many countries", pick: "Them", why: "Apollo combines the database with outreach, which UAEGTM doesn't do." },
      { who: "An Apollo team that keeps missing UAE local businesses", pick: "Both", why: "Keep Apollo for outreach and use UAEGTM to find the local businesses and emirate-level lists." },
    ],
    faqs: [
      { q: "Is UAEGTM an Apollo alternative for the UAE?", a: "For finding UAE companies, people and local businesses, yes. UAEGTM has no email sequencer or dialer, so teams that rely on Apollo's sequences usually use UAEGTM alongside their outreach tool." },
      { q: "How do Apollo credits compare with UAEGTM credits?", a: "Apollo's credits are pooled across the team and reset each billing cycle, according to its pricing page. UAEGTM credits come in packs, are spent only on reveals and exports, and follow the expiry shown on the pricing page." },
      { q: "Does UAEGTM charge per seat?", a: "No. A workspace shares its credits, and owners can set monthly spending limits for members." },
      { q: "Can UAEGTM send email sequences?", a: "No. UAEGTM finds and exports records. You send from your own email or sequencing tool." },
      { q: "Can I export UAEGTM lists into my CRM?", a: "You can export CSV files, and Google Sheets delivery is coming at launch. CSV files import into HubSpot, Salesforce, Zoho and most other CRMs." },
      { q: "Can I search UAE local businesses on Apollo?", a: "Apollo's pricing page describes a B2B contact and company database. UAEGTM has a separate search for local businesses by category, emirate and area." },
      { q: "Can I try UAEGTM before buying?", a: "Searching and previewing results are free. Whether a trial is offered, and current prices, are shown on the pricing page." },
    ],
    sources: [
      { label: "Apollo pricing", url: "https://www.apollo.io/pricing" },
    ],
  },
  {
    key: "compare-cognism",
    slug: "cognism",
    logo: { src: "/brand/compare/cognism.png", shape: "icon" },
    name: "Cognism",
    kind: "Sales intelligence platform focused on EMEA and phone-verified mobiles",
    site: "https://www.cognism.com",
    checked: CHECKED,
    mark: "the Emirates",
    pick: { uaegtm: "Your target market is the UAE and you want to start small, buying credits as you go with no sales call.", them: "You're an enterprise team selling across Europe, with a budget for an annual quote and a need for intent data." },
    answer: "Cognism doesn't publish prices; its packages come with five seats on a quote. It names the UK, DACH, Benelux, the Nordics, France and Spain as its strongest regions. UAEGTM covers the UAE only, including local businesses by area.",
    rows: [
      { label: "Market focus", uaegtm: UAEGTM_FACTS.focus, them: "EMEA, North America and APAC; strongest, by its own account, in the UK, DACH, Benelux, Nordics, France and Spain" },
      { label: "How you buy", uaegtm: "Self-serve credit packs, paid as you go", them: "Quote from sales; Standard and Pro packages, each with 5 seats" },
      { label: "Local businesses", uaegtm: UAEGTM_FACTS.local, them: "B2B companies and decision-makers; no local business search on its pricing page" },
      { label: "What a contact costs", uaegtm: UAEGTM_FACTS.reveal, them: "1 credit per revealed contact; viewing it again is free" },
      { label: "Signals", uaegtm: "Filters on what's on file, such as Has / Doesn't have a website", them: "Bombora intent topics on Pro; on-demand mobile verification on Pro" },
      { label: "AI and assistants", uaegtm: UAEGTM_FACTS.ai, them: "AI search, AI company research, AI persona builder, MCP and API" },
      { label: "Where data goes", uaegtm: UAEGTM_FACTS.out, them: "CRM integrations including two-way HubSpot sync; CSV enrichment" },
    ],
    why: [
      { title: "Start without a sales cycle", body: "Buy a pack and search the same day. There's no platform fee and no minimum number of seats to negotiate." },
      { title: "Built around one market", body: "UAEGTM is organised around the seven emirates, not a regional add-on to a European database." },
      { title: "Local businesses in their own search", body: "Restaurants, clinics, salons and workshops by category and area, for sellers whose buyers are not on a company org chart." },
      { title: "Credits stay where you spend them", body: "Search and preview for free, reveal only the fields you need, and never pay twice for the same field in a workspace." },
    ],
    demo: {
      search: "companies",
      title: "Mid-sized logistics firms in Dubai",
      line: "A company list built from the filters a UAE buyer actually uses.",
      filters: ["Industry: Logistics", "HQ emirate: Dubai", "Company size: 51-200 employees", "Has: Website"],
      rows: [["Creekside Freight Services", "Logistics · Dubai · 51-200 employees"], ["Jebel Link Shipping", "Logistics · Dubai · 51-200 employees"], ["Al Khail Cargo Partners", "Logistics · Dubai · 51-200 employees"], ["Gulfgate Forwarding", "Logistics · Dubai · 51-200 employees"], ["Port Rashid Movers", "Logistics · Dubai · 51-200 employees"]],
    },
    pricing: {
      model: "Quote-based annual packages",
      detail: ["Prices aren't published; you request a quote", "Standard and Pro packages, each including 5 seats", "One credit per revealed contact; more credits can be bought", "CRM Enrichment sold as an add-on or on its own"],
    },
    scenarios: [
      { who: "A founder testing the UAE market with a small budget", pick: "UAEGTM", why: "Self-serve packs and free search let them see the market before spending." },
      { who: "An enterprise team selling across Europe that wants intent data", pick: "Them", why: "Cognism's European depth and Bombora intent topics fit that brief." },
      { who: "A European company opening a Dubai office", pick: "Both", why: "Cognism for its European pipeline, UAEGTM for emirate-level lists and local businesses." },
    ],
    faqs: [
      { q: "Is UAEGTM a Cognism alternative for the UAE?", a: "Yes, if the UAE is the market you sell into. UAEGTM covers only the UAE. Cognism describes its strongest coverage as the UK, DACH, Benelux, the Nordics, France and Spain." },
      { q: "How does Cognism pricing work?", a: "Cognism doesn't publish prices. Its Standard and Pro packages each include five seats and are quoted by its sales team." },
      { q: "Do I need a sales call to use UAEGTM?", a: "No. UAEGTM is self-serve: you choose a credit pack on the pricing page, and searching and previewing cost nothing." },
      { q: "Does UAEGTM have intent data?", a: "No. UAEGTM filters on facts in its records, such as industry, size, emirate and the channels a business has or doesn't have. Cognism offers Bombora intent topics on its Pro package." },
      { q: "Are mobile numbers phone-verified on UAEGTM?", a: "No. UAEGTM doesn't phone-verify numbers. Cognism offers on-demand mobile verification on its Pro package." },
      { q: "Which tool covers UAE local businesses?", a: "UAEGTM has a separate Local businesses search by category, emirate and area. Cognism's pricing page describes B2B company and contact data." },
    ],
    sources: [
      { label: "Cognism pricing", url: "https://www.cognism.com/pricing" },
      { label: "Cognism: EMEA B2B data", url: "https://cognism.com/emea-b2b-data" },
    ],
  },
  {
    key: "compare-adapt",
    slug: "adapt",
    logo: { src: "/brand/compare/adapt.png", shape: "icon" },
    name: "Adapt.io",
    kind: "B2B contact database with a prospecting browser extension",
    site: "https://adapt.io",
    checked: CHECKED,
    mark: "UAE lead lists",
    pick: { uaegtm: "You want UAE lists you can build by emirate, area and local business category.", them: "You want a low-cost global contact finder that works from a browser extension." },
    answer: "Adapt is a global B2B contact database priced on contact credits. UAEGTM covers the UAE only, adds local businesses and Opportunity Finder, and charges credits only when you reveal or export.",
    rows: [
      { label: "Market focus", uaegtm: UAEGTM_FACTS.focus, them: "Global B2B contacts and companies" },
      { label: "How you search", uaegtm: UAEGTM_FACTS.searches, them: "Web app and Prospector browser extension" },
      { label: "Local businesses", uaegtm: UAEGTM_FACTS.local, them: "B2B companies and their employees" },
      { label: "How you pay", uaegtm: UAEGTM_FACTS.pay, them: "Monthly or yearly plans priced on contact credits, a free tier and custom plans" },
      { label: "What a contact costs", uaegtm: UAEGTM_FACTS.reveal, them: "Email and phone credits per plan" },
      { label: "Browser extension", uaegtm: "None: UAEGTM is a web app, with MCP for Claude and ChatGPT at launch", them: "Prospector extension for LinkedIn and company websites" },
      { label: "Where data goes", uaegtm: UAEGTM_FACTS.out, them: "CSV and CRM export; API on custom plans" },
    ],
    why: [
      { title: "Lists shaped like the UAE", body: "Pick an emirate, then an area, then a category. The search follows how the country is actually organised." },
      { title: "Businesses without a LinkedIn page", body: "Local businesses have their own search, so clinics, salons and workshops are on the list as well as companies." },
      { title: "Opportunity Finder", body: "Search for what's missing, such as no website or no online booking, to find businesses that need what you sell." },
      { title: "Pay only for what you reveal", body: "Free search and preview, credits on reveals and exports, and fields that stay unlocked for your whole team." },
    ],
    demo: {
      search: "local",
      title: "Sharjah workshops without a website",
      line: "A local business list built for an agency selling websites.",
      filters: ["Category: Car repair", "Emirate: Sharjah", "Area: Industrial Area", "Doesn't have: Website"],
      rows: [["Al Qasimia Auto Works", "Car repair · Industrial Area · Phone on file"], ["Rolla Motor Garage", "Car repair · Industrial Area · WhatsApp on file"], ["Sajaa Service Centre", "Car repair · Industrial Area · Phone on file"], ["Blue Gear Auto Care", "Car repair · Industrial Area · Instagram on file"], ["Maysaloon Car Clinic", "Car repair · Industrial Area · Phone on file"]],
    },
    pricing: {
      model: "Credit plans, monthly or yearly",
      detail: ["A free tier, Starter and Basic plans, and custom plans", "Priced on contact credits rather than user licences", "API access sits under custom plans", "Monthly or yearly billing"],
    },
    scenarios: [
      { who: "A web agency looking for UAE businesses with no website", pick: "UAEGTM", why: "Opportunity Finder searches for exactly that gap." },
      { who: "A recruiter sourcing candidates worldwide from LinkedIn", pick: "Them", why: "A global extension fits profile-by-profile work in many countries." },
      { who: "A team using Adapt for global lists that needs deeper UAE local coverage", pick: "Both", why: "Keep Adapt for other markets and use UAEGTM for the UAE." },
    ],
    faqs: [
      { q: "Is UAEGTM an Adapt.io alternative?", a: "For the UAE, yes. UAEGTM searches companies, people and local businesses across the seven emirates. Adapt is a global contact database used through its web app and browser extension." },
      { q: "How does Adapt pricing compare?", a: "Adapt prices its plans on contact credits, with a free tier and custom plans. UAEGTM sells credit packs you buy when you need them; current packs are on the pricing page." },
      { q: "Does UAEGTM have a free plan?", a: "Searching and previewing results are free on UAEGTM. Whether a trial is offered is shown on the pricing page." },
      { q: "Can I find businesses without a website on UAEGTM?", a: "Yes. Opportunity Finder lets you search local businesses by what they don't have, such as a website or online booking." },
      { q: "Does UAEGTM have a browser extension?", a: "No. UAEGTM is a web app. MCP for Claude and ChatGPT and Google Sheets exports come at launch." },
      { q: "Which is better for UAE local businesses?", a: "UAEGTM has a dedicated Local businesses search with category, emirate and area filters. Adapt focuses on B2B companies and contacts." },
    ],
    sources: [
      { label: "Adapt pricing (blocked automated reading)", url: "https://adapt.io/pricing" },
      { label: "Adapt plans as read on adapt.io/pricing, 22 Nov 2026 (Toolradar)", url: "https://toolradar.com/tools/adapt-io", secondHand: true },
    ],
  },
  {
    key: "compare-gulfleads",
    slug: "gulfleads",
    logo: { src: "/brand/compare/gulfleads.png", shape: "wordmark" },
    name: "GulfLeads",
    kind: "Seller of downloadable B2B contact lists for the Gulf",
    site: "https://www.gulfleads.ae",
    checked: CHECKED,
    mark: "not a file",
    pick: { uaegtm: "You want to choose exactly which UAE records you pay for, filter by emirate, area, job title and size, and come back to search again.", them: "You want a one-off Gulf contact list downloaded in a single purchase." },
    answer: "GulfLeads sells fixed lists by industry, role and country as instant CSV downloads, with sales generally final. UAEGTM is a search: you see the results first and spend credits only on the contacts you reveal or export.",
    rows: [
      { label: "What you get", uaegtm: "A live search of UAE companies, people and local businesses", them: "Fixed contact lists by industry, role and country, downloaded once" },
      { label: "Market focus", uaegtm: UAEGTM_FACTS.focus, them: "UAE, Saudi Arabia, Qatar, Kuwait, Bahrain and Oman" },
      { label: "Choosing records", uaegtm: "Filter by emirate, area, industry, job title, size and more; preview before paying", them: "Pick a list by industry, role or region; the list is bought as a whole" },
      { label: "How you pay", uaegtm: UAEGTM_FACTS.pay, them: "A price per list, no subscription" },
      { label: "Refunds", uaegtm: "You see the price of a reveal or export before you confirm it", them: "Sales are generally final" },
      { label: "Data age", uaegtm: "Each search reads the current published records", them: "Lists carry an 'updated' month; the site doesn't guarantee accuracy over time" },
      { label: "Local businesses", uaegtm: UAEGTM_FACTS.local, them: "Lists of business contacts by department and industry" },
      { label: "Privacy", uaegtm: UAEGTM_FACTS.privacy, them: "Customers must follow privacy and marketing laws and respect opt-outs" },
    ],
    why: [
      { title: "See before you pay", body: "Run the search and look at the results for free. Credits are spent only on the contacts you reveal or export." },
      { title: "Only the rows you need", body: "Narrow by emirate, area, job title and company size instead of buying every contact in an industry." },
      { title: "Search again next month", body: "Your market changes. Run the same search again rather than buying a new file." },
      { title: "Removals honoured on every export", body: "A person who asked to be removed is left out of every search and export, for every customer." },
    ],
    demo: {
      search: "people",
      title: "Only the HR directors you'd call",
      line: "Instead of a whole department list, the people who match your offer.",
      filters: ["Job titles: HR Director", "Location: Dubai", "Industry: Hospitality", "Employer size: 201-500 employees"],
      rows: [["Mariam H.", "HR Director · Palm Crescent Hotels"], ["Daniel O.", "Head of People · Marina Bay Resorts"], ["Aisha N.", "HR Director · Downtown Suites Group"], ["Karan V.", "Director of Talent · Creek Hospitality"], ["Hessa M.", "HR Director · Jumeirah Coast Dining"]],
    },
    pricing: {
      model: "One price per downloadable list",
      detail: ["No subscription: each list is bought and downloaded once", "Listed prices from about US$69 to US$1,499, often shown as sale prices", "Delivered as a CSV download and by email", "Sales are generally final"],
    },
    scenarios: [
      { who: "A sales team that wants only Dubai HR directors at hotels of a certain size", pick: "UAEGTM", why: "Filters pick exactly those people, and you pay only for the ones you reveal." },
      { who: "A one-off campaign that needs a Gulf-wide list in a single file today", pick: "Them", why: "A fixed list across six Gulf countries is what GulfLeads sells." },
      { who: "A team that bought a list and wants to keep it current", pick: "UAEGTM", why: "Run the same search again instead of buying a new file each quarter." },
    ],
    faqs: [
      { q: "Is UAEGTM an alternative to buying a GulfLeads list?", a: "Yes, for the UAE. Instead of buying a fixed list, you search UAE records, preview the results for free and pay credits only for the contacts you reveal or export." },
      { q: "What's the difference between a database search and a downloaded list?", a: "A list is fixed on the day you buy it. A search lets you choose the exact filters, see results before paying, and run it again later." },
      { q: "Does GulfLeads offer refunds?", a: "According to its own site, sales are generally final, with support for access or delivery problems." },
      { q: "Does UAEGTM cover Saudi Arabia or Qatar?", a: "No. UAEGTM covers the UAE only. GulfLeads sells lists for the UAE, Saudi Arabia, Qatar, Kuwait, Bahrain and Oman." },
      { q: "How does UAEGTM pricing work?", a: "You buy credit packs and spend credits on reveals and exports; searching and previewing are free. Current packs and reveal costs are on the pricing page." },
      { q: "Can I export UAEGTM results to Excel?", a: "Yes. Exports download as CSV files, which open in Excel and Google Sheets." },
      { q: "How does UAEGTM handle opt-outs?", a: "UAEGTM keeps one removal list that every search, reveal and export checks, so a person who asked to be removed doesn't come back in later exports." },
    ],
    sources: [
      { label: "GulfLeads home and list pages", url: "https://www.gulfleads.ae/" },
      { label: "GulfLeads site summary (llms.txt)", url: "https://www.gulfleads.ae/llms.txt" },
    ],
  },
];

export const competitorFor = (slug: string) => COMPETITORS.find((c) => c.slug === slug);
export const compareSlugs = () => COMPETITORS.map((c) => ({ competitor: c.slug }));
