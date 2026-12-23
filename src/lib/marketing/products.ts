/**
 * Core product landing pages (C-105, phase 1). Headline, SEO title and meta come from the content inventory;
 * this file holds each page's own sections. Rules:
 * - Fields and filters listed here exist in the product today (see src/lib/search/*types.ts and the flag lists
 *   in b2b-index.ts / local-index.ts). No coverage counts, no "verified" claims, no customer names.
 * - Sample rows are fictional (made-up businesses, reserved example domains) and labelled as demonstration
 *   data. Contact values are never shown, only whether one is on file.
 */

export type { Cell } from "@/components/marketing/kit";
import type { Cell } from "@/components/marketing/kit";
export type ProductContent = {
  key: "b2b" | "companies" | "local" | "people";
  crumb: string;
  category: string;
  /** Exact phrase of the inventory H1 to paint with the highlight. */
  mark: string;
  visual: { tab: string; query: string; chips: string[]; rows: [string, string][] };
  discover: { title: string; mark: string; intro: string; groups: { name: string; fields: [string, string][] }[] };
  users: { title: string; mark: string; items: { who: string; why: string }[] };
  filters: { title: string; mark: string; intro: string; items: [string, string][] };
  sample: { caption: string; columns: string[]; rows: Cell[][] };
  audience: string;
  related: ProductContent["key"][];
  faqs: { q: string; a: string }[];
  final: { title: string; mark: string; line: string };
};

const CO_CHANNELS = "Website, LinkedIn, phone, a generic company inbox, Facebook and X";
const LOCAL_CHANNELS = "website, email, phone, WhatsApp, Instagram, Facebook, LinkedIn, X, YouTube, TikTok, Pinterest, Snapchat and Telegram";

export const PRODUCTS: ProductContent[] = [
  {
    key: "b2b",
    crumb: "UAE B2B Database",
    category: "Platform",
    mark: "put some names against it.",
    visual: {
      tab: "All of UAEGTM",
      query: "Hospitality in Dubai",
      chips: ["Emirate: Dubai", "Industry: Hospitality"],
      rows: [["Coral Gate Hotels", "Company · 51–200 people"], ["Layla H. · General Manager", "Person · Coral Gate Hotels"], ["Saffron Lane Café", "Local business · Jumeirah"]],
    },
    discover: {
      title: "Three kinds of records. One way to search them.",
      mark: "One way",
      intro: "A real market isn't only companies with a head office. It's the people who sign, and the shops, clinics and cafés that never show up in a corporate directory.",
      groups: [
        { name: "Companies", fields: [["Firmographics", "Industry, size band, exact headcount where on file, founded year"], ["Where they are", "Head-office emirate and country"], ["Channels on file", CO_CHANNELS]] },
        { name: "Decision-makers", fields: [["Who they are", "Name, job title, seniority and function"], ["Where they work", "Employer, its industry and size, and their location"], ["Channels on file", "Work email, direct phone, LinkedIn, company phone (values hidden until you reveal them)"]] },
        { name: "Local businesses", fields: [["What they do", "Primary and secondary categories"], ["Where they trade", "Emirate and area"], ["Reputation and reach", "Source-stated rating and review count, plus 13 channels from website to WhatsApp"]] },
      ],
    },
    users: {
      title: "Built for teams who sell to more than one kind of buyer.",
      mark: "more than one",
      items: [
        { who: "Sales teams", why: "Cover a territory end to end: the head offices, the people inside them and the independents next door." },
        { who: "Agencies", why: "Win corporate retainers and local clients from the same list, without paying for two tools." },
        { who: "Market-entry founders", why: "See how a sector spreads across the emirates before you hire your first salesperson." },
        { who: "Recruiters", why: "Map the companies in a sector and the senior people by function." },
      ],
    },
    filters: {
      title: "Narrow any of the three without starting over.",
      mark: "without starting over.",
      intro: "Switch between companies, people and local businesses in one click. The filters that make sense for each come with it.",
      items: [
        ["Emirate and area", "Emirate for every record type; area for people and local businesses"],
        ["Industry or category", "Company industry, or a local business's categories"],
        ["Size and headcount", "Size bands and exact headcount ranges for companies and employers"],
        ["Job title, seniority, function", "For people: titles matched exactly, 11 seniority levels, 20 functions"],
        ["Channels on file", "Has, or doesn't have, a website, phone, email or social channel"],
        ["Plain-words search", "Describe the list to Habibi and it sets the filters for you"],
      ],
    },
    sample: {
      caption: "One search for \"Hospitality in Dubai\", across all three record types",
      columns: ["Record", "Type", "Detail", "Emirate", "Channels on file"],
      rows: [
        ["Coral Gate Hotels", "Company", "Hospitality · 51–200", "Dubai", { channels: [["Website", true], ["Phone", true], ["LinkedIn", true]] }],
        ["Layla H.", "Person", "General Manager, Coral Gate Hotels", "Dubai", { channels: [["Work email", true], ["Direct phone", false], ["LinkedIn", true]] }],
        ["Saffron Lane Café", "Local business", "Café · Jumeirah", "Dubai", { channels: [["Website", false], ["WhatsApp", true], ["Instagram", true]] }],
        ["Dune Harbour Events", "Company", "Hospitality · 11–50", "Dubai", { channels: [["Website", true], ["Phone", true], ["LinkedIn", false]] }],
      ],
    },
    audience: "a market: a sector, an emirate or both",
    related: ["companies", "people", "local"],
    faqs: [
      { q: "How is this different from the separate company, people and local business pages?", a: "It's the same platform. This page is about using all three together. The others go deeper into one record type each, with the fields and filters specific to it." },
      { q: "Is it just Dubai?", a: "No. Every record carries its emirate, and you can include or exclude any of the seven. People and local businesses can also be narrowed to an area inside an emirate, where one is on file." },
      { q: "Can I see results before paying?", a: "Yes. Searching, filtering and previewing are free. You see who matches and which channels are on file before spending a credit." },
      { q: "Do I need a subscription?", a: "No. You buy credit packs once and spend them only when you reveal a contact or export records. There's no monthly fee." },
    ],
    final: { title: "Build a list that covers the whole market.", mark: "the whole market.", line: "Start free. Search all three record types and pay only for the contacts you keep." },
  },
  {
    key: "companies",
    crumb: "UAE Company Database",
    category: "Companies",
    mark: "company by company.",
    visual: {
      tab: "Companies",
      query: "Logistics",
      chips: ["Emirate: Dubai, Abu Dhabi", "Size: 51–200", "Has: website"],
      rows: [["Falcon Route Freight", "Logistics · 51–200 · Dubai"], ["Qasr Cargo Services", "Logistics · 51–200 · Abu Dhabi"], ["Bluewater 3PL", "Logistics · 51–200 · Dubai"]],
    },
    discover: {
      title: "The facts that decide whether a company is worth a call.",
      mark: "worth a call.",
      intro: "Company records carry the firmographics sales teams actually qualify on, and show which channels exist before you spend anything.",
      groups: [
        { name: "Identity", fields: [["Company name", "As the source gives it"], ["Website domain", "Searchable on its own"], ["Head office", "Emirate and country"]] },
        { name: "Size and age", fields: [["Size band", "Standard employee-size bands"], ["Exact headcount", "Where the source states it"], ["Founded year and revenue", "Where the source states them (revenue as reported)"]] },
        { name: "Reachability", fields: [["Channels on file", CO_CHANNELS], ["People at the company", "Open the company and see its decision-makers"]] },
      ],
    },
    users: {
      title: "For teams who qualify on the company first.",
      mark: "the company first.",
      items: [
        { who: "SDR teams", why: "Build territory lists by emirate, sector and size, then work them account by account." },
        { who: "Account-based marketers", why: "Shortlist target accounts that match your ICP before anyone writes an email." },
        { who: "Partnership managers", why: "Find companies of the right size in adjacent sectors to co-sell with." },
        { who: "Analysts and investors", why: "See how companies in a sector spread across emirates and size bands." },
      ],
    },
    filters: {
      title: "Every filter has an exclude.",
      mark: "an exclude.",
      intro: "Include what fits, exclude what doesn't, and the count updates for exactly the combination you chose.",
      items: [
        ["Industry", "Include or exclude any industry"],
        ["Emirate and country", "Head office in one emirate, several, or anywhere but"],
        ["Size band and headcount", "Bands, or an exact employee range"],
        ["Founded year and revenue", "Ranges, where the source states them"],
        ["Channels on file", "Has, or doesn't have, a website, LinkedIn, phone, generic email, Facebook or X"],
        ["Name or domain", "Keyword search on the company name or website"],
      ],
    },
    sample: {
      caption: "Logistics companies with 51–200 people in Dubai and Abu Dhabi",
      columns: ["Company", "Domain", "Industry", "Size", "Founded", "Emirate", "Channels on file"],
      rows: [
        ["Falcon Route Freight", "falconroute.example", "Logistics", "51–200", "2009", "Dubai", { channels: [["Website", true], ["Phone", true], ["LinkedIn", true]] }],
        ["Qasr Cargo Services", "qasrcargo.example", "Logistics", "51–200", "2014", "Abu Dhabi", { channels: [["Website", true], ["Phone", true], ["LinkedIn", false]] }],
        ["Bluewater 3PL", "bluewater3pl.example", "Logistics", "51–200", "2017", "Dubai", { channels: [["Website", true], ["Phone", false], ["LinkedIn", true]] }],
        ["Sandline Couriers", "sandline.example", "Logistics", "51–200", "2011", "Dubai", { channels: [["Website", true], ["Phone", true], ["LinkedIn", true]] }],
      ],
    },
    audience: "an industry, an emirate and a company size",
    related: ["people", "b2b", "local"],
    faqs: [
      { q: "Which company details can I filter by?", a: "Industry, head-office emirate and country, size band, exact headcount, founded year, reported revenue, website domain, and which channels the company has on file. Every filter can include or exclude." },
      { q: "Does a company record include contact details?", a: "It shows which channels are on file: website, LinkedIn, phone, a generic email, Facebook and X. Contact values stay hidden until you reveal them with credits." },
      { q: "How do I get from a company to the people who work there?", a: "Open the company and its decision-makers are listed on the same page, with their titles and which channels are on file for each." },
      { q: "Why do some companies have no headcount or revenue?", a: "We only show what the source states. A missing value stays missing; we don't estimate it, and a headcount range never matches a company without one." },
    ],
    final: { title: "Your next territory is already in here.", mark: "already in here.", line: "Filter UAE companies free, save the ones worth a call, and unlock contacts when you're ready." },
  },
  {
    key: "local",
    crumb: "UAE Local Business Database",
    category: "Local businesses",
    mark: "searchable.",
    visual: {
      tab: "Local businesses",
      query: "Dental clinics",
      chips: ["Emirate: Sharjah", "Doesn't have: website", "Rating: 4+"],
      rows: [["Pearl Smile Dental", "Dental clinic · Al Majaz"], ["Bright Arch Dental Centre", "Dental clinic · Al Nahda"], ["Al Khan Family Dental", "Dental clinic · Al Khan"]],
    },
    discover: {
      title: "The businesses corporate databases skip.",
      mark: "corporate databases skip.",
      intro: "Shops, clinics, salons, restaurants, garages and gyms: the local economy, searchable by what they do, where they trade and how they show up online.",
      groups: [
        { name: "What and where", fields: [["Business name", "As listed by the source"], ["Categories", "Primary and secondary, so a café-bakery shows up as both"], ["Location", "Emirate and area"]] },
        { name: "Reputation", fields: [["Rating", "Average rating as the source states it"], ["Review count", "How many reviews the source shows"]] },
        { name: "Online presence", fields: [["13 channels", `Whether each has a ${LOCAL_CHANNELS} on file`]] },
      ],
    },
    users: {
      title: "For anyone who sells to the high street.",
      mark: "the high street.",
      items: [
        { who: "Digital agencies", why: "Find businesses with no website or no Instagram, and open with the gap you'd fix." },
        { who: "SME software and POS sellers", why: "List restaurants, salons or clinics in the areas your reps cover." },
        { who: "Delivery and payments platforms", why: "Spot well-rated venues that aren't reachable online yet." },
        { who: "Suppliers and distributors", why: "Build route lists of shops and outlets, area by area." },
      ],
    },
    filters: {
      title: "Search by what's missing, not just what's there.",
      mark: "what's missing,",
      intro: "Every channel works both ways: has it, or doesn't. That's the whole idea behind Opportunity Finder.",
      items: [
        ["Category", "Include or exclude business categories"],
        ["Emirate and area", "One area, a few, or a whole emirate"],
        ["Has / doesn't have", "Any of the 13 channels, from website to Telegram"],
        ["Minimum rating", "Only businesses rated at least, say, 4.0"],
        ["Minimum reviews", "Only businesses with enough reviews to matter"],
        ["Keyword", "Words in the business name or its categories"],
      ],
    },
    sample: {
      caption: "Dental clinics in Sharjah rated 4+, with no website on file",
      columns: ["Business", "Category", "Area", "Rating", "Reviews", "Channels on file"],
      rows: [
        ["Pearl Smile Dental", "Dental clinic", "Al Majaz", "4.6", "184", { channels: [["Website", false], ["Phone", true], ["WhatsApp", true]] }],
        ["Bright Arch Dental Centre", "Dental clinic", "Al Nahda", "4.4", "97", { channels: [["Website", false], ["Phone", true], ["Instagram", true]] }],
        ["Al Khan Family Dental", "Dental clinic", "Al Khan", "4.8", "263", { channels: [["Website", false], ["Phone", true], ["WhatsApp", false]] }],
        ["Corniche Care Dental", "Dental clinic", "Al Majaz", "4.1", "58", { channels: [["Website", false], ["Phone", true], ["Facebook", true]] }],
      ],
    },
    audience: "a category and an area",
    related: ["b2b", "companies", "people"],
    faqs: [
      { q: "What counts as a local business?", a: "A place that trades from a location: shops, clinics, salons, restaurants, cafés, garages, gyms and similar. Larger registered companies are in the company database." },
      { q: "Can I find businesses without a website?", a: "Yes. Every channel can be filtered as \"doesn't have\": website, WhatsApp, Instagram and ten more. Opportunity Finder is built around exactly that." },
      { q: "Where do ratings and review counts come from?", a: "They're what the source states at the time we recorded it. We show them as given and never calculate or adjust them." },
      { q: "Can I search a single neighbourhood?", a: "Yes, where the business has an area on file. Pick one or several areas, or a whole emirate." },
    ],
    final: { title: "The gap in their online presence is your opening.", mark: "your opening.", line: "Filter by what local businesses don't have yet, free, then reach the ones worth it." },
  },
  {
    key: "people",
    crumb: "Decision-Maker Database",
    category: "Decision-makers",
    mark: "the person who decides.",
    visual: {
      tab: "People",
      query: "Head of Procurement",
      chips: ["Industry: Construction", "Location: Abu Dhabi", "Seniority: Head +"],
      rows: [["Rashid M. · Head of Procurement", "Gulfstone Contracting · Abu Dhabi"], ["Anita P. · Head of Procurement", "Masdar Line Fit-Out · Abu Dhabi"], ["Faisal K. · Procurement Director", "Saadiyat MEP Works · Abu Dhabi"]],
    },
    discover: {
      title: "Who they are, where they sit, and how to reach them.",
      mark: "how to reach them.",
      intro: "Each person comes with the context you need to judge whether they own the decision, plus which channels are on file. The values stay hidden until you reveal them.",
      groups: [
        { name: "Role", fields: [["Job title", "As recorded, searchable as exact phrases"], ["Seniority", "Owner, founder, C-suite, partner, VP, head, director, manager, senior, entry, intern"], ["Function", "20 functions, from sales and finance to procurement and IT"]] },
        { name: "Employer", fields: [["Company", "With its industry, size band and headcount"], ["Technologies", "The tools the employer lists"], ["Location", "Emirate or area"]] },
        { name: "Reachability", fields: [["Channels on file", "Work email, direct phone, LinkedIn and the company's main number"], ["Email status", "Whether the source reported the email as verified (their claim, shown as such)"]] },
      ],
    },
    users: {
      title: "For teams who are tired of pitching the wrong desk.",
      mark: "the wrong desk.",
      items: [
        { who: "SDRs and account executives", why: "Go straight to the title that signs, not the generic inbox." },
        { who: "ABM and demand teams", why: "Build role-based audiences inside your target accounts." },
        { who: "Recruiters", why: "Map senior people by function, seniority and emirate." },
        { who: "Agencies selling to founders", why: "Reach owners and founders of companies the right size for you." },
      ],
    },
    filters: {
      title: "Type the title you want. Get exactly that title.",
      mark: "exactly that title.",
      intro: "Job titles, industries and places are matched exactly to the words you type, so \"Head of Procurement\" doesn't come back full of procurement officers.",
      items: [
        ["Job titles", "Up to five phrases at once, matched exactly"],
        ["Seniority and function", "11 seniority levels and 20 functions, include or exclude"],
        ["Industry and location", "Typed, exact: an industry, an emirate or an area"],
        ["Employer size", "Size bands and exact headcount ranges"],
        ["Technologies", "The tools their employer lists, like Salesforce"],
        ["Contact on file", "Work email, direct phone or LinkedIn on file"],
      ],
    },
    sample: {
      caption: "Procurement heads at construction firms in Abu Dhabi",
      columns: ["Name", "Job title", "Company", "Location", "Seniority", "Email", "Phone"],
      rows: [
        ["Rashid M.", "Head of Procurement", "Gulfstone Contracting", "Abu Dhabi", "Head", { mask: "Work email" }, { mask: "Direct phone" }],
        ["Anita P.", "Head of Procurement", "Masdar Line Fit-Out", "Abu Dhabi", "Head", { mask: "Work email" }, "Not on file"],
        ["Faisal K.", "Procurement Director", "Saadiyat MEP Works", "Abu Dhabi", "Director", { mask: "Work email" }, { mask: "Direct phone" }],
        ["Mei L.", "Head of Procurement", "Reem Isle Builders", "Abu Dhabi", "Head", "Not on file", { mask: "Direct phone" }],
      ],
    },
    audience: "a job title, a seniority or a function",
    related: ["companies", "b2b", "local"],
    faqs: [
      { q: "How exact is job-title search?", a: "Each phrase you type must match the title word for word (every word has to start a word in the title). You can search up to five titles at once, and they combine as any of them." },
      { q: "Are the emails verified?", a: "We show whether an email is on file and whether the source reported it as verified. That's the source's claim, and we label it that way; we don't present it as our own verification." },
      { q: "Will I pay twice for the same contact?", a: "No. Once your workspace has unlocked a contact detail, it stays unlocked for everyone in the workspace, in search and in exports." },
      { q: "Can I target people by the tools their company uses?", a: "Yes. Type a technology like Salesforce and you'll see people whose employer lists it." },
    ],
    final: { title: "Stop pitching inboxes. Start pitching owners.", mark: "pitching owners.", line: "Search UAE decision-makers by exact title, free. Reveal a contact only when the fit is right." },
  },
];

export const productFor = (key: ProductContent["key"]) => PRODUCTS.find((p) => p.key === key)!;
