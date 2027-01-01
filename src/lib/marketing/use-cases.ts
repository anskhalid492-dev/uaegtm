/**
 * Use case landing pages (C-126, founder brief 2026-12-24, routes /use-cases/[slug]). Each page is one
 * recognisable commercial job: who is doing it, who they are trying to reach and how they do it in UAEGTM.
 * Rules: only the app's own filter names (FILTER_NAMES, test-enforced); segments link to real keyword searches
 * (no category filters that don't exist: local categories are only set for some sectors); fictional records on
 * example domains; no counts, prices, coverage or success claims; a listing gap never means the business wants
 * to buy; no "we don't contact anyone" disclaimers (founder, 2026-12-24). Copy for the H1, tagline, SEO title and meta lives in the inventory.
 */
import type { ShotKind } from "./app-shots";

export type Mark = "on" | "off";
export type WorkRow = { name: string; line: string; on: string[]; picked?: boolean };
export type UseCase = {
  key: string;
  /** Short page title, as in the menu and breadcrumbs. */
  name: string;
  /** Who this page is for, in one line. */
  audience: string;
  /** The search the hero screenshot and primary button open. */
  kind: ShotKind;
  /** Highlighted phrase in the H1 (must appear in it). */
  mark: string;
  /** Primary button: the app search it opens. */
  start: [ShotKind, string];
  situation: { title: string; mark: string; story: string[]; not: string[]; need: string[] };
  /** Who you're trying to reach: a segment, what's in it, and the real keyword search for it. */
  reach: { name: string; examples: string; search: [ShotKind, string] }[];
  /** How UAEGTM fits: what the feature does for this job, and the filters it uses. */
  fit: { title: string; text: string; kind: ShotKind; filters: string[] }[];
  /** Build the audience: one search, narrowed step by step (NarrowDemo). */
  build: { kind: ShotKind; filters: string[]; rows: [string, string][] };
  /** Inside the workflow: criteria, results with on-file markers, one profile preview and the list. */
  workflow: {
    kind: ShotKind;
    criteria: string[];
    rows: WorkRow[];
    profile: { name: string; sub: string; facts: [string, string][]; onFile: [string, Mark][] };
    list: string;
  };
  next: [string, string][];
  related: { products: string[]; industries: string[]; roles: string[]; emirates: string[]; cases: string[] };
  faqs: { q: string; a: string }[];
  closing: { title: string; mark: string; line: string };
};

export const USE_CASES: UseCase[] = [
  {
    key: "lead-generation", name: "Lead Generation", kind: "companies", mark: "put some businesses behind it.",
    audience: "Lead generation agencies, B2B agencies and independent lead researchers.",
    start: ["companies", "hospitality"],
    situation: {
      title: "A client wants hotel and restaurant groups in two emirates.", mark: "in two emirates.",
      story: [
        "An agency signs a client that sells to hospitality businesses. The brief is short: hospitality companies in Dubai and Abu Dhabi, the people who run them, and a list the client can work through.",
        "The agency's job is to turn that brief into records the client recognises, quickly, and to show its working: which searches, which filters, why each company is there.",
      ],
      not: ["A spreadsheet of every UAE business with 'hospitality' somewhere in the row", "Names nobody can trace back to a search", "Contacts bought before anyone has checked the companies"],
      need: ["Companies that match the brief, emirate by emirate", "The managers and directors behind them", "A list the client can see, with a reason for every row"],
    },
    reach: [
      { name: "Hotel groups and operators", examples: "Hotel companies, resort operators, serviced apartment firms", search: ["companies", "hotel"] },
      { name: "Restaurant groups", examples: "Multi-brand restaurant companies, catering and food service firms", search: ["companies", "restaurant"] },
      { name: "Hospitality decision-makers", examples: "General managers, operations directors, procurement heads", search: ["people", "general manager"] },
    ],
    fit: [
      { title: "Turn the brief into filters", text: "Industry and HQ emirate do most of the work; company size takes out the single-site businesses the client can't serve.", kind: "companies", filters: ["Industry: Hospitality", "HQ emirate: Dubai, Abu Dhabi", "Company size: 51-200"] },
      { title: "Find the people behind each company", text: "Search by exact job title and seniority inside the same industry, so the people match the companies.", kind: "people", filters: ["Job titles: General Manager", "Seniority: Director", "Industry: Hospitality"] },
      { title: "Check before anyone pays", text: "Profiles show which contact details are on file before a credit is spent, so weak records come out first.", kind: "companies", filters: ["Has: Website", "Has: Phone"] },
    ],
    build: { kind: "companies", filters: ["Industry: Hospitality", "HQ emirate: Dubai", "Company size: 51-200", "Has: Website"], rows: [["Coral Gate Hotels", "Hospitality · 201-500 · Dubai"], ["Saffron Table Group", "Hospitality · 51-200 · Dubai"], ["Dune Harbour Resorts", "Hospitality · 501-1000 · Abu Dhabi"], ["Pearl Arc Dining", "Hospitality · 51-200 · Dubai"], ["Falcon Crest Hotels", "Hospitality · 201-500 · Abu Dhabi"]] },
    workflow: {
      kind: "companies", criteria: ["Industry: Hospitality", "HQ emirate: Dubai, Abu Dhabi", "Has: Website"],
      rows: [
        { name: "Coral Gate Hotels", line: "Hospitality · 201-500 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Saffron Table Group", line: "Hospitality · 51-200 employees · Dubai", on: ["Website", "Phone"], picked: true },
        { name: "Dune Harbour Resorts", line: "Hospitality · 501-1000 employees · Abu Dhabi", on: ["Website", "LinkedIn"], picked: true },
        { name: "Mirage Lane Cafés", line: "Hospitality · 11-50 employees · Dubai", on: ["Website"] },
      ],
      profile: { name: "Coral Gate Hotels", sub: "Hospitality · Dubai", facts: [["Company size", "201-500 employees"], ["HQ emirate", "Dubai"], ["Website", "coralgatehotels.example"]], onFile: [["Phone", "on"], ["LinkedIn", "on"], ["Generic email", "off"]] },
      list: "Client brief: hospitality, DXB + AUH",
    },
    next: [
      ["Save to a shared list", "Share it with the account team, so everyone works from the same companies."],
      ["Add the people", "Open each company's people and save the managers who fit the brief to the same list."],
      ["Reveal what's needed", "Reveal contact details where available, for credits, with the cost shown before you confirm."],
      ["Hand it over", "Export the list as a CSV when exports open, or keep working on it in UAEGTM."],
    ],
    related: { products: ["b2b", "companies", "people"], industries: ["hospitality"], roles: ["operations-managers", "procurement-managers"], emirates: ["dubai", "abu-dhabi"], cases: ["hotel-prospecting", "restaurant-prospecting", "decision-maker-research"] },
    faqs: [
      { q: "Can I run several client briefs in one workspace?", a: "Yes. Keep one list per brief and name it after the client and the market. Lists can be shared with the whole workspace or kept to yourself." },
      { q: "How do I show a client why a company is on the list?", a: "Every company is there because of the filters you set, and the search shows them as chips. Save the search alongside the list so you can show the exact criteria." },
      { q: "Do I need to reveal contacts before the client agrees the list?", a: "No. Searching, previewing and saving to lists are free. Reveal contact details only for the records the client signs off." },
      { q: "Can I search companies and people for the same brief?", a: "Yes. Use the same industry and emirate in the Companies search and the People search, then save both to one list." },
      { q: "What if the brief names an emirate you don't have much in?", a: "The search shows what's there. If a combination returns few companies, widen the emirate or the company size rather than relaxing the industry." },
      { q: "Can I hand the list over to my client?", a: "Yes. Invite your client to your workspace to see the list, or export the fields you have revealed as a CSV when exports open." },
    ],
    closing: { title: "Next brief in? Have the first list ready by the call.", mark: "ready by the call.", line: "Turn the client's market into companies and people they recognise, with every filter on show." },
  },
  {
    key: "agency-prospecting", name: "Agency Prospecting", kind: "local", mark: "Who's on your prospect list?",
    audience: "Web design, SEO, digital marketing and advertising agencies.",
    start: ["local", "salon"],
    situation: {
      title: "A web agency needs businesses that might want a site built.", mark: "might want a site built.",
      story: [
        "A small web design agency in Sharjah wants ten new local clients this quarter. The partners know the pitch: a proper website for businesses that are getting by on a phone number and an Instagram account.",
        "What they don't have is a way to find those businesses without scrolling maps for hours. They want listings with no website recorded, in the categories and areas they already know.",
      ],
      not: ["Businesses that already run three websites", "Cold lists from another country's directory", "A promise that every business without a site wants one"],
      need: ["Local businesses with no website on file", "Ones with a social channel, so there's something to look at", "A short list per area, checked before the first message"],
    },
    reach: [
      { name: "Salons and beauty studios", examples: "Hair salons, nail bars, beauty centres", search: ["local", "salon"] },
      { name: "Clinics and practices", examples: "Dental clinics, physiotherapy, small medical centres", search: ["local", "clinic"] },
      { name: "Cafés and small restaurants", examples: "Independent cafés, bakeries, takeaways", search: ["local", "cafe"] },
      { name: "Trades and workshops", examples: "Car repair, tailoring, printing, laundries", search: ["local", "garage"] },
    ],
    fit: [
      { title: "Opportunity Finder", text: "Search local businesses by what is and isn't on file. \"Doesn't have: Website\" with \"Has: Instagram\" gives businesses with a social presence and no site recorded.", kind: "local", filters: ["Has: Instagram", "Doesn't have: Website"] },
      { title: "Your patch, not the whole country", text: "Pick the emirate and the areas inside it that you can actually visit or serve.", kind: "local", filters: ["Emirate: Sharjah", "Area: Al Nahda"] },
      { title: "Categories by keyword", text: "Keywords match business names and category words, so 'salon' or 'clinic' gives you the trade you pitch best.", kind: "local", filters: ["Keywords: salon"] },
    ],
    build: { kind: "local", filters: ["Keywords: salon", "Emirate: Sharjah", "Has: Instagram", "Doesn't have: Website"], rows: [["Jasmine Lane Salon", "Beauty salon · Al Nahda, Sharjah"], ["Velvet Rose Studio", "Beauty salon · Al Majaz, Sharjah"], ["Amber Glow Salon", "Beauty salon · Al Nahda, Sharjah"], ["Silk Thread Beauty", "Beauty salon · Muwaileh, Sharjah"], ["Opal Nails", "Nail salon · Al Qasimia, Sharjah"]] },
    workflow: {
      kind: "local", criteria: ["Keywords: salon", "Emirate: Sharjah", "Has: Instagram", "Doesn't have: Website"],
      rows: [
        { name: "Jasmine Lane Salon", line: "Beauty salon · Al Nahda, Sharjah", on: ["Phone", "Instagram", "WhatsApp"], picked: true },
        { name: "Velvet Rose Studio", line: "Beauty salon · Al Majaz, Sharjah", on: ["Phone", "Instagram"], picked: true },
        { name: "Amber Glow Salon", line: "Beauty salon · Al Nahda, Sharjah", on: ["Instagram"] },
        { name: "Opal Nails", line: "Nail salon · Al Qasimia, Sharjah", on: ["Phone", "Instagram", "Facebook"], picked: true },
      ],
      profile: { name: "Jasmine Lane Salon", sub: "Beauty salon · Al Nahda, Sharjah", facts: [["Category", "Beauty salon"], ["Area", "Al Nahda"], ["Website", "Not on file"]], onFile: [["Phone", "on"], ["WhatsApp", "on"], ["Instagram", "on"], ["Email", "off"]] },
      list: "Sharjah salons, no website listed",
    },
    next: [
      ["Check before you pitch", "Open each business and look it up. 'No website listed' means none in our record, not that they have none."],
      ["Save the ones that fit", "Keep a list per area or trade, shared with whoever does the outreach."],
      ["Reveal where needed", "Reveal a phone or WhatsApp contact where available, for credits, with the cost shown first."],
      ["Export the full record", "An Opportunity Finder export holds every field on file; email and phone cost credits, with the total shown before you confirm. Exports open at launch."],
    ],
    related: { products: ["opportunity", "local"], industries: ["retail", "healthcare"], roles: ["owners"], emirates: ["sharjah", "dubai", "ajman"], cases: ["clinic-prospecting", "restaurant-prospecting", "retail-prospecting"] },
    faqs: [
      { q: "Does 'no website listed' mean the business has no website?", a: "No. It means no website is recorded in the listing we hold. Search the business name before you pitch; some will have a site we haven't seen." },
      { q: "Does a missing website mean they want one?", a: "No. It tells you where to look, not who will buy. Treat it as a reason to research the business, and a better first line than a generic pitch." },
      { q: "Can SEO agencies use this too?", a: "Yes, the other way round: 'Has: Website' gives you businesses that already have a site to improve, in the categories and areas you know." },
      { q: "Can I search for businesses with Instagram but no Facebook?", a: "Yes. Any channel can go in 'Has' or 'Doesn't have'. A business must have every 'Has' channel and none of the 'Doesn't have' ones." },
      { q: "Can I keep to one area of an emirate?", a: "Yes. Choose the emirate, then the areas inside it. Combine that with a keyword for the trade you pitch best." },
      { q: "Will UAEGTM message the businesses for me?", a: "No. It finds and lists them. You write and send any message yourself." },
    ],
    closing: { title: "Your next website client is already trading. Go find them.", mark: "Go find them.", line: "Start from listings with gaps in the areas you serve, and check every one before you pitch." },
  },
  {
    key: "restaurant-prospecting", name: "Restaurant Prospecting", kind: "local", mark: "the right places.",
    audience: "POS providers, payment technology companies, restaurant software vendors and hospitality suppliers.",
    start: ["local", "restaurant"],
    situation: {
      title: "A POS provider wants restaurants and cafés, not everything else.", mark: "not everything else.",
      story: [
        "A POS provider is expanding across Dubai, Sharjah and Abu Dhabi. The sales team needs restaurants and cafés in the emirates it covers, rather than a spreadsheet full of unrelated businesses.",
        "Its reps sell in person and on WhatsApp, so a listing with a phone or WhatsApp on file is worth more to them than one with only an address.",
      ],
      not: ["Every business with 'food' in its name", "Restaurants in emirates the team doesn't cover", "Records with no way to get in touch"],
      need: ["Restaurants and cafés by emirate and area", "Phone and WhatsApp availability, before anyone reveals anything", "A list per rep or per area"],
    },
    reach: [
      { name: "Restaurants", examples: "Independent restaurants, family restaurants, multi-branch outlets", search: ["local", "restaurant"] },
      { name: "Cafés and coffee shops", examples: "Specialty coffee, cafés, dessert shops", search: ["local", "cafe"] },
      { name: "Bakeries and sweets", examples: "Bakeries, patisseries, sweet shops", search: ["local", "bakery"] },
      { name: "Restaurant companies", examples: "Restaurant groups and food service companies in the Companies search", search: ["companies", "restaurant"] },
    ],
    fit: [
      { title: "Restaurants by keyword and place", text: "Keywords find the trade; Emirate and Area keep it to the patch each rep covers.", kind: "local", filters: ["Keywords: restaurant", "Emirate: Dubai", "Area: Al Barsha"] },
      { title: "Reachable first", text: "'Has: Phone' or 'Has: WhatsApp' keeps the list to businesses with a way in. The values stay hidden until revealed.", kind: "local", filters: ["Has: Phone", "Has: WhatsApp"] },
      { title: "Source ratings, when you want them", text: "Where the source states a rating and review count, you can set a minimum. It's the source's figure, not ours.", kind: "local", filters: ["Rating & reviews: 4+"] },
    ],
    build: { kind: "local", filters: ["Keywords: restaurant", "Emirate: Dubai", "Area: Al Barsha", "Has: WhatsApp"], rows: [["Saffron Corner Café", "Café · Al Barsha, Dubai"], ["Spice Route Kitchen", "Restaurant · Al Barsha, Dubai"], ["Olive & Ember", "Restaurant · Al Barsha, Dubai"], ["Marina Grill House", "Restaurant · Al Barsha, Dubai"], ["Little Karak Co.", "Café · Al Barsha, Dubai"]] },
    workflow: {
      kind: "local", criteria: ["Keywords: restaurant", "Emirate: Dubai, Sharjah", "Has: Phone"],
      rows: [
        { name: "Spice Route Kitchen", line: "Restaurant · Al Barsha, Dubai", on: ["Phone", "WhatsApp", "Instagram"], picked: true },
        { name: "Olive & Ember", line: "Restaurant · Al Barsha, Dubai", on: ["Phone", "Website"], picked: true },
        { name: "Corniche Fish House", line: "Restaurant · Al Majaz, Sharjah", on: ["Phone", "WhatsApp"], picked: true },
        { name: "Date Palm Diner", line: "Restaurant · Al Nahda, Sharjah", on: ["Phone"] },
      ],
      profile: { name: "Spice Route Kitchen", sub: "Restaurant · Al Barsha, Dubai", facts: [["Category", "Restaurant"], ["Area", "Al Barsha"], ["Emirate", "Dubai"]], onFile: [["Phone", "on"], ["WhatsApp", "on"], ["Instagram", "on"], ["Website", "off"]] },
      list: "POS: Al Barsha restaurants",
    },
    next: [
      ["One list per rep", "Save restaurants by area so each rep has a route, not a random spreadsheet."],
      ["Check the venue", "Open each record and confirm it's still trading before a visit."],
      ["Reveal phone or WhatsApp", "Reveal contact details where available, for credits, with the cost shown before you confirm."],
      ["Track progress", "Move saved businesses through lead statuses as your team works the list."],
    ],
    related: { products: ["local", "opportunity"], industries: ["hospitality", "retail"], roles: ["owners", "operations-managers"], emirates: ["dubai", "sharjah", "abu-dhabi"], cases: ["hotel-prospecting", "retail-prospecting", "agency-prospecting"] },
    faqs: [
      { q: "Can I find restaurants in one area of Dubai?", a: "Yes. Choose Dubai, then the area, such as Al Barsha, and add the keyword 'restaurant' or 'cafe'." },
      { q: "Can I see which restaurants have WhatsApp?", a: "Yes. The results show which channels are on file for each business. 'Has: WhatsApp' keeps only those with WhatsApp recorded." },
      { q: "Are phone numbers shown in the results?", a: "No. Results show that a phone is on file, not the number. Contact values stay hidden until revealed." },
      { q: "Can I filter by rating?", a: "Where the source states a rating and review count, you can set a minimum. Businesses without a stated rating don't appear when that filter is on." },
      { q: "Do you list restaurant chains as companies?", a: "Restaurant groups with company records appear in the Companies search. Individual outlets are in the Local business search." },
      { q: "Can my reps share one list?", a: "Yes. Lists can be shared with the workspace, and lead statuses show who has worked which business." },
    ],
    closing: { title: "Every restaurant needs a till. Start with the ones on your route.", mark: "the ones on your route.", line: "Restaurants and cafés by emirate and area, with phone and WhatsApp availability shown before you spend." },
  },
  {
    key: "clinic-prospecting", name: "Clinic Prospecting", kind: "local", mark: "your healthcare list.",
    audience: "Healthcare technology providers, digital agencies, web development agencies and healthcare suppliers.",
    start: ["local", "clinic"],
    situation: {
      title: "A digital agency wants clinics it can actually help.", mark: "it can actually help.",
      story: [
        "A digital agency has built websites for two dental practices and wants more healthcare work. It wants dental clinics and medical centres across the UAE, starting with the ones that have no website recorded.",
        "It needs business details only: names, areas and which channels are on file. UAEGTM holds business listings, never patient or medical records.",
      ],
      not: ["Hospitals it has no chance of winning", "Anything to do with patients", "Clinics in emirates it can't serve"],
      need: ["Dental clinics and medical centres by emirate", "Which ones have no website on file", "A list it can research before calling"],
    },
    reach: [
      { name: "Dental clinics", examples: "Dental practices, orthodontists, dental centres", search: ["local", "dental"] },
      { name: "Medical centres", examples: "Polyclinics, family medicine centres, specialist clinics", search: ["local", "medical centre"] },
      { name: "Therapy and wellness", examples: "Physiotherapy, chiropractic, wellness clinics", search: ["local", "physiotherapy"] },
      { name: "Healthcare companies", examples: "Healthcare groups and suppliers in the Companies search", search: ["companies", "healthcare"] },
    ],
    fit: [
      { title: "Clinics by keyword", text: "Keywords match business names and category words: 'dental', 'clinic' or 'physiotherapy'.", kind: "local", filters: ["Keywords: dental"] },
      { title: "The ones with a gap", text: "'Doesn't have: Website' lists clinics with no website recorded. Check each one; some will have a site we haven't seen.", kind: "local", filters: ["Doesn't have: Website", "Has: Phone"] },
      { title: "Healthcare companies too", text: "Larger groups and suppliers are in the Companies search, filtered by industry and emirate.", kind: "companies", filters: ["Industry: Healthcare", "HQ emirate: Dubai"] },
    ],
    build: { kind: "local", filters: ["Keywords: dental", "Emirate: Dubai", "Has: Phone", "Doesn't have: Website"], rows: [["Bright Smile Dental", "Dental clinic · Al Qusais, Dubai"], ["Palm Crown Dental", "Dental clinic · Deira, Dubai"], ["Pearl Point Dental", "Dental clinic · Karama, Dubai"], ["Gulf Bay Orthodontics", "Dental clinic · Al Barsha, Dubai"], ["Seabreeze Dental", "Dental clinic · Mirdif, Dubai"]] },
    workflow: {
      kind: "local", criteria: ["Keywords: dental", "Emirate: Dubai", "Doesn't have: Website"],
      rows: [
        { name: "Bright Smile Dental", line: "Dental clinic · Al Qusais, Dubai", on: ["Phone", "Instagram"], picked: true },
        { name: "Palm Crown Dental", line: "Dental clinic · Deira, Dubai", on: ["Phone", "WhatsApp"], picked: true },
        { name: "Pearl Point Dental", line: "Dental clinic · Karama, Dubai", on: ["Phone"] },
        { name: "Seabreeze Dental", line: "Dental clinic · Mirdif, Dubai", on: ["Phone", "Facebook"], picked: true },
      ],
      profile: { name: "Bright Smile Dental", sub: "Dental clinic · Al Qusais, Dubai", facts: [["Category", "Dental clinic"], ["Area", "Al Qusais"], ["Website", "Not on file"]], onFile: [["Phone", "on"], ["Instagram", "on"], ["Email", "off"], ["WhatsApp", "off"]] },
      list: "Dubai dental, no website listed",
    },
    next: [
      ["Research each clinic", "Look up each clinic before you pitch, and confirm what you'd improve."],
      ["Save by emirate", "Keep a list per emirate or per type of practice."],
      ["Reveal a phone", "Reveal a clinic's phone where available, for credits, with the cost shown first."],
      ["Keep your own notes", "Lead statuses show which clinics you've approached and which to come back to."],
    ],
    related: { products: ["local", "opportunity"], industries: ["healthcare"], roles: ["owners", "managing-directors"], emirates: ["dubai", "abu-dhabi", "sharjah"], cases: ["agency-prospecting", "retail-prospecting", "market-research"] },
    faqs: [
      { q: "Does UAEGTM hold patient or medical data?", a: "No. It holds business listings: the clinic's name, category, area and which channels are on file. Nothing about patients or treatments." },
      { q: "Can I find dental clinics with no website listed?", a: "Yes. Search 'dental', choose the emirate and add 'Doesn't have: Website'. Check each clinic; a missing website in our record isn't proof they have none." },
      { q: "Can I search medical centres and dental clinics together?", a: "Run them as two keyword searches and save both to the same list, so each result is clearly one or the other." },
      { q: "Are hospitals included?", a: "Hospitals that are in our listings appear in keyword searches like any business. Filter by keyword and area to keep to the size of practice you serve." },
      { q: "Can I find the owner of a clinic?", a: "Local listings are businesses, not people. For healthcare companies with company records, the People search finds owners and directors by title and industry." },
      { q: "What does a clinic's profile show?", a: "Its category, area, emirate and which channels are on file: phone, WhatsApp, email, website and social. Values stay hidden until revealed." },
    ],
    closing: { title: "Clinics run on appointments. Get yours on their calendar.", mark: "on their calendar.", line: "Dental clinics and medical centres by emirate and area, with the gaps in their listings shown." },
  },
  {
    key: "construction-prospecting", name: "Construction Prospecting", kind: "companies", mark: "who's building.",
    audience: "Construction software vendors, equipment suppliers, engineering service providers and B2B contractors.",
    start: ["companies", "construction"],
    situation: {
      title: "A construction software firm needs contractors with real projects.", mark: "with real projects.",
      story: [
        "A project management software company sells to contractors and engineering consultancies. Its best customers have between 50 and 500 staff: big enough to run several sites, small enough to decide quickly.",
        "Its sales team wants those companies by emirate, then the people who buy software for them: operations directors, IT heads and managing directors.",
      ],
      not: ["One-person trading licences", "Suppliers that only sell materials", "Directors at companies far too big to move"],
      need: ["Contractors and consultancies by size and emirate", "The roles that sign off on software", "A target-account list for the sales team"],
    },
    reach: [
      { name: "Contractors", examples: "General contractors, fit-out firms, MEP contractors", search: ["companies", "contracting"] },
      { name: "Engineering consultancies", examples: "Structural, civil and MEP consultancies", search: ["companies", "engineering"] },
      { name: "Construction decision-makers", examples: "Operations directors, project directors, IT heads", search: ["people", "project director"] },
    ],
    fit: [
      { title: "Accounts by size and place", text: "Industry, Company size and HQ emirate turn 'construction' into the accounts you can sell to.", kind: "companies", filters: ["Industry: Construction", "Company size: 51-200", "HQ emirate: Dubai"] },
      { title: "The buyers inside them", text: "The People search finds exact job titles inside construction companies, with seniority to keep it senior.", kind: "people", filters: ["Job titles: Operations Director", "Industry: Construction", "Seniority: Director"] },
      { title: "Technology on file", text: "Where a company's technologies are recorded, the People search can filter by them.", kind: "people", filters: ["Technologies: Microsoft 365"] },
    ],
    build: { kind: "companies", filters: ["Industry: Construction", "HQ emirate: Dubai", "Company size: 51-200", "Has: Website"], rows: [["Gulfstone Contracting", "Construction · 201-500 · Dubai"], ["Al Noor Fit-Out", "Construction · 51-200 · Dubai"], ["Sandline Engineering", "Construction · 51-200 · Dubai"], ["Cedar Point Builders", "Construction · 201-500 · Sharjah"], ["Harbour Rise MEP", "Construction · 51-200 · Dubai"]] },
    workflow: {
      kind: "companies", criteria: ["Industry: Construction", "Company size: 51-200, 201-500", "HQ emirate: Dubai"],
      rows: [
        { name: "Gulfstone Contracting", line: "Construction · 201-500 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Al Noor Fit-Out", line: "Construction · 51-200 employees · Dubai", on: ["Website", "LinkedIn"], picked: true },
        { name: "Sandline Engineering", line: "Construction · 51-200 employees · Dubai", on: ["Website", "Phone"] },
        { name: "Harbour Rise MEP", line: "Construction · 51-200 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
      ],
      profile: { name: "Gulfstone Contracting", sub: "Construction · Dubai", facts: [["Company size", "201-500 employees"], ["HQ emirate", "Dubai"], ["Website", "gulfstonecontracting.example"]], onFile: [["Phone", "on"], ["LinkedIn", "on"], ["Generic email", "off"]] },
      list: "Target accounts: Dubai contractors",
    },
    next: [
      ["Save the accounts", "Keep the target accounts in one list the sales team shares."],
      ["Add the buyers", "Save the operations and IT people at each account to the same list."],
      ["Reveal for the shortlist", "Reveal work emails where available, for credits, only for the accounts you'll work this month."],
      ["Export when ready", "Export the list as a CSV when exports open, for your CRM."],
    ],
    related: { products: ["companies", "people", "b2b"], industries: ["construction", "real-estate"], roles: ["operations-managers", "it-directors", "managing-directors"], emirates: ["dubai", "abu-dhabi"], cases: ["real-estate-prospecting", "decision-maker-research", "business-development"] },
    faqs: [
      { q: "Can I separate contractors from consultancies?", a: "Use keywords such as 'contracting' and 'engineering' inside the Construction industry, and save them to separate lists." },
      { q: "Can I filter construction companies by size?", a: "Yes. Company size and Employees narrow the industry to the range you sell to." },
      { q: "Who should a construction software vendor search for?", a: "Typically operations directors, project directors, IT heads and managing directors. Search the exact titles in the People search with Industry: Construction." },
      { q: "Do you show which projects a company is working on?", a: "No. UAEGTM holds company and people records, not project or tender data." },
      { q: "Can I find companies by the software they use?", a: "Where technologies are recorded for an employer, the People search can filter by them. Not every company has technologies on file." },
      { q: "Can I build an account list and a contact list together?", a: "Yes. Save companies and people to the same list, so each account sits with its buyers." },
    ],
    closing: { title: "The cranes are up. Find the companies behind them.", mark: "the companies behind them.", line: "Contractors and consultancies by size and emirate, and the people who buy for them." },
  },
  {
    key: "real-estate-prospecting", name: "Real Estate Prospecting", kind: "companies", mark: "which firms to approach.",
    audience: "PropTech companies, CRM vendors, property service providers and real estate suppliers.",
    start: ["companies", "real estate"],
    situation: {
      title: "A CRM vendor wants brokerages and developers that will use it.", mark: "that will use it.",
      story: [
        "A CRM provider built for property teams wants brokerages, developers and property management companies across the UAE. A brokerage with twenty agents is a better fit than a two-person office.",
        "The team wants to see the companies first, then the managing directors and sales heads who choose the tools their agents use.",
      ],
      not: ["Individual agents with no company record", "Every company with 'properties' in its name", "Contacts before the account is qualified"],
      need: ["Brokerages, developers and property managers", "Company size, so the fit is right", "The people who pick the tools"],
    },
    reach: [
      { name: "Brokerages", examples: "Residential and commercial brokerages", search: ["companies", "brokerage"] },
      { name: "Developers", examples: "Property developers and master developers", search: ["companies", "developer"] },
      { name: "Property management", examples: "Facilities and property management companies", search: ["companies", "property management"] },
      { name: "Real estate leaders", examples: "Managing directors, sales directors, heads of leasing", search: ["people", "sales director"] },
    ],
    fit: [
      { title: "Firms that fit", text: "Industry and Company size separate the brokerages with teams from the single-agent offices.", kind: "companies", filters: ["Industry: Real estate", "Company size: 11-50", "HQ emirate: Dubai"] },
      { title: "Who picks the tools", text: "Search managing directors and sales directors inside real estate companies.", kind: "people", filters: ["Job titles: Sales Director", "Industry: Real estate"] },
      { title: "Check what's on file", text: "Profiles show whether a website, phone or LinkedIn is recorded before you spend.", kind: "companies", filters: ["Has: Website", "Has: LinkedIn"] },
    ],
    build: { kind: "companies", filters: ["Industry: Real estate", "HQ emirate: Dubai", "Company size: 11-50", "Has: Website"], rows: [["Dune Harbour Homes", "Real estate · 201-500 · Dubai"], ["Palm Key Realty", "Real estate · 51-200 · Dubai"], ["Marina Gate Brokers", "Real estate · 11-50 · Dubai"], ["Sand Pearl Properties", "Real estate · 11-50 · Dubai"], ["Crescent Living", "Real estate · 51-200 · Dubai"]] },
    workflow: {
      kind: "companies", criteria: ["Industry: Real estate", "HQ emirate: Dubai", "Company size: 11-50, 51-200"],
      rows: [
        { name: "Palm Key Realty", line: "Real estate · 51-200 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Marina Gate Brokers", line: "Real estate · 11-50 employees · Dubai", on: ["Website", "Phone"], picked: true },
        { name: "Sand Pearl Properties", line: "Real estate · 11-50 employees · Dubai", on: ["Website"] },
        { name: "Crescent Living", line: "Real estate · 51-200 employees · Dubai", on: ["Website", "LinkedIn"], picked: true },
      ],
      profile: { name: "Palm Key Realty", sub: "Real estate · Dubai", facts: [["Company size", "51-200 employees"], ["HQ emirate", "Dubai"], ["Website", "palmkeyrealty.example"]], onFile: [["Phone", "on"], ["LinkedIn", "on"], ["Generic email", "off"]] },
      list: "CRM: Dubai brokerages",
    },
    next: [
      ["Qualify the accounts", "Save the brokerages and developers that fit your size range."],
      ["Add the decision-makers", "Save the managing director and sales head at each one."],
      ["Reveal the shortlist", "Reveal contact details where available, for credits, with the cost shown first."],
      ["Work it as a team", "Share the list and move each account through lead statuses."],
    ],
    related: { products: ["companies", "people", "b2b"], industries: ["real-estate", "construction"], roles: ["managing-directors", "sales-directors", "ceos"], emirates: ["dubai", "abu-dhabi"], cases: ["construction-prospecting", "decision-maker-research", "business-development"] },
    faqs: [
      { q: "Can I tell brokerages from developers?", a: "Use keywords like 'brokerage' and 'developer' within the Real estate industry, and keep them in separate lists." },
      { q: "Do you list individual property agents?", a: "UAEGTM lists companies and the people who work at them. Agents appear where they have a professional record at a company." },
      { q: "Do you show property listings or prices?", a: "No. UAEGTM holds company and people records, not property listings, transactions or prices." },
      { q: "Who decides on a CRM at a brokerage?", a: "Usually the managing director or the sales director. Search those exact titles with Industry: Real estate." },
      { q: "Can I keep to Dubai and Abu Dhabi?", a: "Yes. HQ emirate takes one or several emirates." },
      { q: "Can I save companies and their people to one list?", a: "Yes. A list can hold both, so each account sits with its contacts." },
    ],
    closing: { title: "Every brokerage runs on its pipeline. Get into theirs.", mark: "Get into theirs.", line: "Brokerages, developers and property managers by size and emirate, and the people who choose their tools." },
  },
  {
    key: "hotel-prospecting", name: "Hotel Prospecting", kind: "companies", mark: "the right properties.",
    audience: "Hospitality technology companies, hotel suppliers, staffing providers and business service companies.",
    start: ["companies", "hotel"],
    situation: {
      title: "A hotel tech provider wants properties and the groups behind them.", mark: "the groups behind them.",
      story: [
        "A guest messaging platform wants hotels and hospitality groups in Dubai, Abu Dhabi and the other emirates. Single properties buy differently from groups, so it wants both, kept apart.",
        "It needs the hotel companies, the general managers and operations heads where their records are available, and a list it can split by emirate.",
      ],
      not: ["Restaurants and cafés mixed in with hotels", "Every holiday-home listing", "People it can't place at a property"],
      need: ["Hotel companies and groups by emirate", "General managers and operations heads where available", "Separate lists for groups and single properties"],
    },
    reach: [
      { name: "Hotel companies", examples: "Hotels, resorts, hotel apartments", search: ["companies", "hotel"] },
      { name: "Hotels as local businesses", examples: "Individual hotel listings by area", search: ["local", "hotel"] },
      { name: "Hotel management", examples: "General managers, operations directors, revenue managers", search: ["people", "hotel general manager"] },
    ],
    fit: [
      { title: "Hotels by emirate", text: "Industry and HQ emirate find hotel companies; keywords separate hotels from the rest of hospitality.", kind: "companies", filters: ["Keywords: hotel", "Industry: Hospitality", "HQ emirate: Abu Dhabi"] },
      { title: "Properties by area", text: "The Local business search lists hotels by area, with the channels on file for each.", kind: "local", filters: ["Keywords: hotel", "Emirate: Dubai", "Area: Jumeirah"] },
      { title: "The managers, where available", text: "Search general managers and operations heads within hospitality.", kind: "people", filters: ["Job titles: General Manager", "Industry: Hospitality"] },
    ],
    build: { kind: "companies", filters: ["Keywords: hotel", "Industry: Hospitality", "HQ emirate: Dubai", "Company size: 201-500"], rows: [["Coral Gate Hotels", "Hospitality · 201-500 · Dubai"], ["Falcon Crest Hotels", "Hospitality · 201-500 · Dubai"], ["Azure Bay Resorts", "Hospitality · 501-1000 · Dubai"], ["Oasis Rest Hotel Apartments", "Hospitality · 51-200 · Dubai"], ["Sunset Dunes Hotels", "Hospitality · 201-500 · Dubai"]] },
    workflow: {
      kind: "companies", criteria: ["Keywords: hotel", "Industry: Hospitality", "HQ emirate: Dubai, Abu Dhabi"],
      rows: [
        { name: "Coral Gate Hotels", line: "Hospitality · 201-500 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Azure Bay Resorts", line: "Hospitality · 501-1000 employees · Dubai", on: ["Website", "LinkedIn"], picked: true },
        { name: "Corniche Pearl Hotel", line: "Hospitality · 51-200 employees · Abu Dhabi", on: ["Website", "Phone"] },
        { name: "Falcon Crest Hotels", line: "Hospitality · 201-500 employees · Abu Dhabi", on: ["Website", "Phone"], picked: true },
      ],
      profile: { name: "Azure Bay Resorts", sub: "Hospitality · Dubai", facts: [["Company size", "501-1000 employees"], ["HQ emirate", "Dubai"], ["Website", "azurebayresorts.example"]], onFile: [["Phone", "off"], ["LinkedIn", "on"], ["Generic email", "on"]] },
      list: "Hotel groups: Dubai + Abu Dhabi",
    },
    next: [
      ["Split groups and properties", "Keep hotel groups and single properties in separate lists."],
      ["Add the managers", "Save general managers and operations heads where their records are available."],
      ["Reveal what you'll use", "Reveal contact details where available, for credits, with the cost shown before you confirm."],
      ["Export for the CRM", "Export the list as a CSV when exports open."],
    ],
    related: { products: ["companies", "local", "people"], industries: ["hospitality"], roles: ["operations-managers", "procurement-managers"], emirates: ["dubai", "abu-dhabi", "ras-al-khaimah"], cases: ["restaurant-prospecting", "lead-generation", "decision-maker-research"] },
    faqs: [
      { q: "Can I find hotels in one area?", a: "Yes. In the Local business search, choose the emirate and area and use the keyword 'hotel'." },
      { q: "Are hotel groups and single hotels listed differently?", a: "Groups with company records are in the Companies search; individual properties also appear in the Local business search. Use both and keep them apart." },
      { q: "Can I find hotel general managers?", a: "Where their records are available, yes: search 'General Manager' in the People search with Industry: Hospitality." },
      { q: "Do you show occupancy, star ratings or room counts?", a: "No. UAEGTM holds business and people records. Where a source states a rating and review count, the Local business search can filter by them." },
      { q: "Can I cover all seven emirates?", a: "Yes. Choose any or all of them; Ras Al Khaimah and Fujairah have their own resort markets worth running separately." },
      { q: "Can I keep one list per hotel group?", a: "Yes. Save each group and its properties to their own list, then add the managers you find in the People search." },
    ],
    closing: { title: "Hotels never close. Neither does your pipeline.", mark: "Neither does your pipeline.", line: "Hotel companies, properties and their managers, emirate by emirate." },
  },
  {
    key: "logistics-prospecting", name: "Logistics Prospecting", kind: "companies", mark: "where to start.",
    audience: "Freight forwarders, supply-chain providers, warehouse technology vendors and logistics service companies.",
    start: ["companies", "logistics"],
    situation: {
      title: "A freight provider wants shippers and partners, not rivals.", mark: "not rivals.",
      story: [
        "A freight service provider wants new accounts and partners around Jebel Ali, Dubai South and Khalifa Port. Some logistics companies are customers, some are partners, and some are competitors.",
        "It needs to see logistics companies by emirate and size, read their profiles, and reach the operations and supply-chain people who make the calls.",
      ],
      not: ["Every company with 'trading' in its name", "Competitors it can't sell to", "Contacts with no company behind them"],
      need: ["Logistics companies by emirate and size", "Profiles to tell customers from competitors", "Operations and supply-chain heads"],
    },
    reach: [
      { name: "Logistics companies", examples: "Freight forwarders, 3PLs, courier firms", search: ["companies", "logistics"] },
      { name: "Warehousing", examples: "Warehouses, cold storage, distribution centres", search: ["local", "warehouse"] },
      { name: "Supply-chain people", examples: "Supply chain managers, logistics managers, operations heads", search: ["people", "supply chain manager"] },
    ],
    fit: [
      { title: "Companies by size and emirate", text: "Industry, HQ emirate and Employees give you the logistics firms in your range.", kind: "companies", filters: ["Industry: Logistics", "HQ emirate: Dubai", "Employees: 50-500"] },
      { title: "Places on the map", text: "The Local business search finds warehouses and depots by area, such as Jebel Ali.", kind: "local", filters: ["Keywords: warehouse", "Emirate: Dubai", "Area: Jebel Ali"] },
      { title: "The people who book freight", text: "Search supply-chain and logistics managers by exact title and industry.", kind: "people", filters: ["Job titles: Supply Chain Manager", "Seniority: Manager"] },
    ],
    build: { kind: "companies", filters: ["Industry: Logistics", "HQ emirate: Dubai", "Company size: 51-200", "Has: LinkedIn"], rows: [["Bluewater 3PL", "Logistics · 201-500 · Dubai"], ["Sandline Freight", "Logistics · 51-200 · Dubai"], ["Harbour Link Cargo", "Logistics · 51-200 · Dubai"], ["Falcon Route Logistics", "Logistics · 201-500 · Dubai"], ["Dhow Point Shipping", "Logistics · 51-200 · Dubai"]] },
    workflow: {
      kind: "companies", criteria: ["Industry: Logistics", "HQ emirate: Dubai, Abu Dhabi", "Company size: 51-200"],
      rows: [
        { name: "Sandline Freight", line: "Logistics · 51-200 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Harbour Link Cargo", line: "Logistics · 51-200 employees · Dubai", on: ["Website", "LinkedIn"], picked: true },
        { name: "Corniche Cold Chain", line: "Logistics · 51-200 employees · Abu Dhabi", on: ["Website"] },
        { name: "Dhow Point Shipping", line: "Logistics · 51-200 employees · Dubai", on: ["Website", "Phone"], picked: true },
      ],
      profile: { name: "Harbour Link Cargo", sub: "Logistics · Dubai", facts: [["Company size", "51-200 employees"], ["HQ emirate", "Dubai"], ["Website", "harbourlinkcargo.example"]], onFile: [["Phone", "off"], ["LinkedIn", "on"], ["Generic email", "on"]] },
      list: "Freight: Dubai prospects",
    },
    next: [
      ["Sort customers from partners", "Keep prospects, partners and competitors in separate lists."],
      ["Add the operations people", "Save supply-chain and operations heads at each account."],
      ["Reveal the shortlist", "Reveal contact details where available, for credits, with the cost shown first."],
      ["Keep it current", "Lead statuses show which accounts are in conversation."],
    ],
    related: { products: ["companies", "local", "people"], industries: ["logistics", "manufacturing", "retail"], roles: ["operations-managers", "procurement-managers", "coos"], emirates: ["dubai", "abu-dhabi"], cases: ["business-development", "construction-prospecting", "market-research"] },
    faqs: [
      { q: "Can I find logistics companies near Jebel Ali?", a: "The Local business search filters by area, such as Jebel Ali. The Companies search filters by HQ emirate." },
      { q: "Can I tell freight forwarders from couriers?", a: "Use keywords such as 'freight' and 'courier' within the Logistics industry, and keep separate lists." },
      { q: "Do you show shipment volumes or routes?", a: "No. UAEGTM holds company and people records, not trade or shipment data." },
      { q: "Who should a freight provider search for?", a: "Supply chain managers, logistics managers and operations heads at companies that ship goods. Search those titles with the industries you serve." },
      { q: "Can I leave out companies outside the emirates I cover?", a: "Yes. Choose only the HQ emirates you serve, or exclude the ones you don't." },
      { q: "Can my team share the list?", a: "Yes. Lists can be shared with the workspace." },
    ],
    closing: { title: "Freight moves fast. Your next account list should too.", mark: "should too.", line: "Logistics companies by size and emirate, warehouses by area, and the people who book freight." },
  },
  {
    key: "retail-prospecting", name: "Retail Prospecting", kind: "local", mark: "the businesses to pitch.",
    audience: "Payment providers, POS vendors, retail software companies and suppliers.",
    start: ["local", "shop"],
    situation: {
      title: "A payments company wants shops it can actually sign up.", mark: "it can actually sign up.",
      story: [
        "A payment technology company wants UAE retailers for its card terminals and payment links: independent shops, small chains and the retail companies behind larger brands.",
        "Shops are easiest to reach in person or by phone, and chains decide at head office. It needs both views, kept separate.",
      ],
      not: ["Shopping malls instead of the shops in them", "Global brands it will never win", "Shops with no way to get in touch"],
      need: ["Independent shops by area, with channels on file", "Retail companies by size", "Separate lists for shops and chains"],
    },
    reach: [
      { name: "Independent shops", examples: "Electronics, mobile phones, clothing, gift shops", search: ["local", "shop"] },
      { name: "Supermarkets and groceries", examples: "Groceries, mini markets, supermarkets", search: ["local", "supermarket"] },
      { name: "Retail companies", examples: "Retail chains and groups in the Companies search", search: ["companies", "retail"] },
    ],
    fit: [
      { title: "Shops by area", text: "Keywords and areas give you the shops on a route; 'Has: Phone' keeps the reachable ones.", kind: "local", filters: ["Keywords: mobile", "Emirate: Dubai", "Area: Deira", "Has: Phone"] },
      { title: "Chains by size", text: "Retail companies by industry, size and HQ emirate, for head-office conversations.", kind: "companies", filters: ["Industry: Retail", "Company size: 51-200"] },
      { title: "Channels on file", text: "Each result shows which channels are on file: phone, WhatsApp, website, social.", kind: "local", filters: ["Has: WhatsApp"] },
    ],
    build: { kind: "local", filters: ["Keywords: mobile", "Emirate: Dubai", "Area: Deira", "Has: Phone"], rows: [["Al Nahda Electronics", "Mobile phones · Deira, Dubai"], ["Gold Souk Gadgets", "Mobile phones · Deira, Dubai"], ["Creek Side Mobiles", "Mobile phones · Deira, Dubai"], ["Murshid Phone Centre", "Mobile phones · Deira, Dubai"], ["Naif Tech Store", "Electronics · Deira, Dubai"]] },
    workflow: {
      kind: "local", criteria: ["Keywords: mobile", "Emirate: Dubai", "Area: Deira", "Has: Phone"],
      rows: [
        { name: "Gold Souk Gadgets", line: "Mobile phones · Deira, Dubai", on: ["Phone", "WhatsApp"], picked: true },
        { name: "Creek Side Mobiles", line: "Mobile phones · Deira, Dubai", on: ["Phone", "Instagram"], picked: true },
        { name: "Murshid Phone Centre", line: "Mobile phones · Deira, Dubai", on: ["Phone"] },
        { name: "Naif Tech Store", line: "Electronics · Deira, Dubai", on: ["Phone", "Website", "WhatsApp"], picked: true },
      ],
      profile: { name: "Gold Souk Gadgets", sub: "Mobile phones · Deira, Dubai", facts: [["Category", "Mobile phones"], ["Area", "Deira"], ["Emirate", "Dubai"]], onFile: [["Phone", "on"], ["WhatsApp", "on"], ["Website", "off"], ["Email", "off"]] },
      list: "Payments: Deira mobile shops",
    },
    next: [
      ["One list per route", "Save shops by area so field reps can work a street, not a spreadsheet."],
      ["Keep chains apart", "Save retail companies to their own list for head-office calls."],
      ["Reveal where needed", "Reveal a phone or WhatsApp where available, for credits, with the cost shown first."],
      ["Track visits", "Move shops through lead statuses as reps visit them."],
    ],
    related: { products: ["local", "companies", "opportunity"], industries: ["retail"], roles: ["owners", "procurement-managers"], emirates: ["dubai", "sharjah", "ajman"], cases: ["restaurant-prospecting", "agency-prospecting", "market-research"] },
    faqs: [
      { q: "Can I find shops on one street or area?", a: "The Local business search filters by emirate and area. Combine that with a keyword for the type of shop." },
      { q: "Can I see which shops have WhatsApp?", a: "Yes. Results show which channels are on file; 'Has: WhatsApp' keeps only those." },
      { q: "Are retail chains in the same search?", a: "Retail companies with company records are in the Companies search. Individual shops are in the Local business search." },
      { q: "Do you show a shop's sales or card volumes?", a: "No. UAEGTM holds business records and which channels are on file, never sales or payment data." },
      { q: "Can I search by type of shop?", a: "By keyword: 'mobile', 'electronics', 'grocery', 'abaya'. Keywords match business names and category words." },
      { q: "Does UAEGTM sell to the shops for me?", a: "No. It lists them; your team does the selling." },
    ],
    closing: { title: "Every shop takes payments. Make it yours.", mark: "Make it yours.", line: "Shops by area with their channels on file, and retail companies for head-office conversations." },
  },
  {
    key: "decision-maker-research", name: "Decision-Maker Research", kind: "people", mark: "the person to speak to.",
    audience: "B2B sales teams, SaaS companies, recruitment business development teams and enterprise vendors.",
    start: ["people", "head of"],
    situation: {
      title: "A software company knows its accounts. Now it needs names.", mark: "Now it needs names.",
      story: [
        "A SaaS company sells HR software to companies with 200 to 1,000 staff in financial services and technology. It already knows which industries it wants. What it doesn't have is the person to write to at each account.",
        "It wants exact job titles, not 'anyone senior', at companies of the right size in Dubai and Abu Dhabi, and to see what's on file before spending credits.",
      ],
      not: ["Everyone with 'manager' in their title", "People at companies too small to buy", "Contacts revealed before anyone checked the role"],
      need: ["Exact titles: HR Director, Head of People", "Employer size and industry filters", "On-file markers before any reveal"],
    },
    reach: [
      { name: "HR leaders", examples: "HR Directors, Heads of People, HR Managers", search: ["people", "hr director"] },
      { name: "Finance leaders", examples: "CFOs, Finance Directors, Financial Controllers", search: ["people", "finance director"] },
      { name: "Technology leaders", examples: "CTOs, IT Directors, Heads of IT", search: ["people", "it director"] },
    ],
    fit: [
      { title: "Exact job titles", text: "Job titles match exactly, so 'HR Director' doesn't drag in every HR assistant.", kind: "people", filters: ["Job titles: HR Director, Head of People"] },
      { title: "The right accounts", text: "Employer size and Industry keep the people to the companies you sell to.", kind: "people", filters: ["Employer size: 201-500", "Industry: Financial services"] },
      { title: "Where they are", text: "Location takes an emirate or a recorded area.", kind: "people", filters: ["Location: Dubai", "Seniority: Director"] },
    ],
    build: { kind: "people", filters: ["Job titles: HR Director", "Industry: Financial services", "Employer size: 201-500", "Location: Dubai"], rows: [["Reem A.", "HR Director · Gulf Crescent Capital · Dubai"], ["Joseph K.", "Head of People · Cedar Point Capital · Dubai"], ["Mariam S.", "HR Director · Falcon Ridge Finance · Dubai"], ["Anil V.", "HR Director · Meridian Gulf Bank · Dubai"], ["Hessa M.", "Head of People · Pearl Arc Insurance · Dubai"]] },
    workflow: {
      kind: "people", criteria: ["Job titles: HR Director, Head of People", "Industry: Financial services", "Location: Dubai"],
      rows: [
        { name: "Reem A.", line: "HR Director · Gulf Crescent Capital · Dubai", on: ["Work email", "LinkedIn"], picked: true },
        { name: "Joseph K.", line: "Head of People · Cedar Point Capital · Dubai", on: ["Work email", "Direct phone", "LinkedIn"], picked: true },
        { name: "Mariam S.", line: "HR Director · Falcon Ridge Finance · Dubai", on: ["LinkedIn"] },
        { name: "Hessa M.", line: "Head of People · Pearl Arc Insurance · Dubai", on: ["Work email", "LinkedIn"], picked: true },
      ],
      profile: { name: "Joseph K.", sub: "Head of People · Cedar Point Capital", facts: [["Seniority", "Head"], ["Job function", "Human resources"], ["Location", "Dubai"]], onFile: [["Work email", "on"], ["Direct phone", "on"], ["LinkedIn", "on"]] },
      list: "HR leaders: financial services DXB",
    },
    next: [
      ["Save by account", "Keep people with their companies, so each account has its names."],
      ["Check the role", "Open each profile: title, seniority, function and what's on file."],
      ["Reveal the ones you'll use", "Reveal a work email or direct phone where available, for credits, with the cost shown before you confirm."],
      ["Export for outreach", "Export the list as a CSV when exports open, for your own outreach tools."],
    ],
    related: { products: ["people", "companies", "b2b"], industries: ["finance", "technology"], roles: ["hr-directors", "cfos", "it-directors"], emirates: ["dubai", "abu-dhabi"], cases: ["construction-prospecting", "business-development", "lead-generation"] },
    faqs: [
      { q: "Do job titles match exactly?", a: "Yes. 'HR Director' finds people recorded with that title, not everyone in HR. Add each title you want." },
      { q: "Can I search several titles at once?", a: "Yes. Add titles such as 'HR Director' and 'Head of People' to one search." },
      { q: "Can I limit people to companies of a certain size?", a: "Yes. Employer size and Headcount filter people by their employer." },
      { q: "Is a person's email shown in the results?", a: "No. Results and profiles show what's on file, such as a work email or direct phone. Values stay hidden until revealed." },
      { q: "Is a company switchboard shown as someone's phone?", a: "No. A company number is never shown as a person's direct phone." },
      { q: "Can I search people at one company?", a: "Yes. Open a company and view its people, or search with the company filter." },
    ],
    closing: { title: "You know the account. Now meet the person.", mark: "meet the person.", line: "Exact job titles at the companies you sell to, with what's on file shown before you spend." },
  },
  {
    key: "market-research", name: "Market Research", kind: "companies", mark: "who's already there.",
    audience: "Founders, business expansion teams, consultants and market researchers.",
    start: ["companies", "fitness"],
    situation: {
      title: "A company is weighing a new UAE market. First, the landscape.", mark: "First, the landscape.",
      story: [
        "A fitness equipment company is thinking about entering the UAE. Before it hires anyone, it wants to know which businesses already operate in its space, how they're spread across the emirates, and who the larger companies are.",
        "It doesn't need market share or revenue figures, which UAEGTM doesn't hold. It needs a structured picture of who is there and where.",
      ],
      not: ["A market report full of estimates", "Revenue figures nobody can check", "A single list with everything mixed together"],
      need: ["Businesses in the category, by emirate and area", "The larger companies in the space", "Research lists it can come back to"],
    },
    reach: [
      { name: "Local businesses in the category", examples: "Gyms, studios, sports clubs by area", search: ["local", "gym"] },
      { name: "Companies in the industry", examples: "Fitness and sports companies by size", search: ["companies", "fitness"] },
      { name: "People who run them", examples: "Owners, founders and managing directors", search: ["people", "founder"] },
    ],
    fit: [
      { title: "Where they are", text: "Run the same local search emirate by emirate to see how businesses are spread.", kind: "local", filters: ["Keywords: gym", "Emirate: Dubai"] },
      { title: "Who the bigger players are", text: "Companies by industry and size show the larger operators.", kind: "companies", filters: ["Keywords: fitness", "Company size: 51-200", "HQ emirate: Dubai"] },
      { title: "Categories where they're set", text: "Some sectors, such as fitness, have business categories you can filter by; elsewhere use keywords.", kind: "local", filters: ["Category: Gyms and fitness centres", "Area: Al Barsha"] },
    ],
    build: { kind: "local", filters: ["Keywords: gym", "Emirate: Dubai", "Area: Al Barsha", "Has: Website"], rows: [["Coral Bay Fitness", "Gym · Al Barsha, Dubai"], ["Iron Dune Gym", "Gym · Al Barsha, Dubai"], ["Pulse Point Studio", "Fitness studio · Al Barsha, Dubai"], ["Palm Strong Club", "Gym · Al Barsha, Dubai"], ["Core Line Fitness", "Fitness studio · Al Barsha, Dubai"]] },
    workflow: {
      kind: "local", criteria: ["Keywords: gym", "Emirate: Dubai", "Has: Website"],
      rows: [
        { name: "Coral Bay Fitness", line: "Gym · Al Nakheel, Ras Al Khaimah", on: ["Website", "Phone", "Instagram"], picked: true },
        { name: "Iron Dune Gym", line: "Gym · Al Barsha, Dubai", on: ["Website", "Phone"], picked: true },
        { name: "Pulse Point Studio", line: "Fitness studio · Al Barsha, Dubai", on: ["Website", "Instagram"], picked: true },
        { name: "Palm Strong Club", line: "Gym · Jumeirah, Dubai", on: ["Website"] },
      ],
      profile: { name: "Iron Dune Gym", sub: "Gym · Al Barsha, Dubai", facts: [["Category", "Gyms and fitness centres"], ["Area", "Al Barsha"], ["Website", "irondunegym.example"]], onFile: [["Phone", "on"], ["Instagram", "on"], ["Email", "off"]] },
      list: "Research: Dubai fitness landscape",
    },
    next: [
      ["One list per question", "Keep a list per emirate or segment, so the research stays structured."],
      ["Compare emirates", "Run the same search in each emirate and save each result."],
      ["Go deeper where it matters", "Add the owners and directors of the larger companies."],
      ["Take it offline", "Export business details as a CSV when exports open."],
    ],
    related: { products: ["local", "companies", "b2b"], industries: ["retail", "consulting"], roles: ["founders", "owners", "ceos"], emirates: ["dubai", "abu-dhabi", "sharjah"], cases: ["business-development", "decision-maker-research", "logistics-prospecting"] },
    faqs: [
      { q: "Does UAEGTM provide market size or market share?", a: "No. It holds business and people records. It shows who operates where; it doesn't estimate market share, revenue or financial performance." },
      { q: "Can I compare emirates?", a: "Run the same search with each emirate and save each to its own list. The search shows the results for the filters you chose." },
      { q: "Are counts shown?", a: "The app shows how many results match your exact filters. This page shows no counts, because they change as records are added." },
      { q: "Can I research a sector without a category filter?", a: "Yes. Keywords match business names and category words, so you can research any sector by the words its businesses use." },
      { q: "Can I keep research private to me?", a: "Yes. Lists can be private or shared with your workspace." },
      { q: "Do I pay to research?", a: "Searching, previewing and saving to lists cost nothing. Credits are only used to reveal contact details." },
    ],
    closing: { title: "Before you enter, look around.", mark: "look around.", line: "See who already operates in your space, emirate by emirate, before you commit." },
  },
  {
    key: "business-development", name: "Business Development", kind: "companies", mark: "the right companies.",
    audience: "Business development managers, partnership teams, founders and commercial directors.",
    start: ["companies", "consulting"],
    situation: {
      title: "A services firm wants partners that already serve its customers.", mark: "already serve its customers.",
      story: [
        "An accounting and payroll firm wants referral partners: consultancies, IT providers and HR firms that work with the same mid-sized companies it does.",
        "Its business development manager needs companies that fit, the commercial and partnership leads inside them, and a list of partner accounts to work through over the quarter.",
      ],
      not: ["Direct competitors", "Companies that serve a different size of customer", "A one-off spreadsheet that's out of date next month"],
      need: ["Complementary companies by industry and size", "Partnership and commercial leads", "Partner accounts saved and tracked"],
    },
    reach: [
      { name: "Consultancies", examples: "Management, strategy and HR consultancies", search: ["companies", "consulting"] },
      { name: "IT and technology providers", examples: "IT services, managed services, software resellers", search: ["companies", "it services"] },
      { name: "Commercial leads", examples: "Business development directors, partnership managers", search: ["people", "business development director"] },
    ],
    fit: [
      { title: "Complementary companies", text: "Industry, size and emirate give you firms that serve the same customers you do.", kind: "companies", filters: ["Industry: Consulting", "Company size: 11-50", "HQ emirate: Dubai"] },
      { title: "The people who make partnerships", text: "Business development and partnership titles, by exact match.", kind: "people", filters: ["Job titles: Business Development Director", "Job function: Business development"] },
      { title: "Saved and tracked", text: "Lists with lead statuses keep partner conversations moving over the quarter.", kind: "companies", filters: ["Has: Website", "Has: LinkedIn"] },
    ],
    build: { kind: "companies", filters: ["Industry: Consulting", "HQ emirate: Dubai", "Company size: 11-50", "Has: LinkedIn"], rows: [["Meridian Gulf Advisory", "Consulting · 51-200 · Dubai"], ["Corniche Digital Partners", "Consulting · 11-50 · Dubai"], ["Falcon Crest Advisory", "Consulting · 11-50 · Dubai"], ["Sandpiper People Consulting", "Consulting · 11-50 · Dubai"], ["Palm Ledger Advisory", "Consulting · 11-50 · Dubai"]] },
    workflow: {
      kind: "companies", criteria: ["Industry: Consulting", "Company size: 11-50", "HQ emirate: Dubai"],
      rows: [
        { name: "Corniche Digital Partners", line: "Consulting · 11-50 employees · Dubai", on: ["Website", "LinkedIn"], picked: true },
        { name: "Falcon Crest Advisory", line: "Consulting · 11-50 employees · Dubai", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Sandpiper People Consulting", line: "Consulting · 11-50 employees · Dubai", on: ["Website"] },
        { name: "Palm Ledger Advisory", line: "Consulting · 11-50 employees · Dubai", on: ["Website", "LinkedIn"], picked: true },
      ],
      profile: { name: "Falcon Crest Advisory", sub: "Consulting · Dubai", facts: [["Company size", "11-50 employees"], ["HQ emirate", "Dubai"], ["Website", "falconcrestadvisory.example"]], onFile: [["Phone", "on"], ["LinkedIn", "on"], ["Generic email", "off"]] },
      list: "Partner accounts: Q1",
    },
    next: [
      ["Save partner accounts", "Keep potential partners in their own list, apart from customers."],
      ["Add the commercial leads", "Save the business development or partnership lead at each one."],
      ["Reveal when you're ready", "Reveal contact details where available, for credits, with the cost shown first."],
      ["Track the conversations", "Lead statuses show which partners are in discussion."],
    ],
    related: { products: ["companies", "people", "b2b"], industries: ["consulting", "technology", "finance"], roles: ["business-development-directors", "ceos", "founders"], emirates: ["dubai", "abu-dhabi"], cases: ["decision-maker-research", "market-research", "lead-generation"] },
    faqs: [
      { q: "How do I find partners rather than customers?", a: "Search the industries that serve your customers, not your customers themselves, and keep them in a separate list." },
      { q: "Can I find partnership managers?", a: "Search exact titles such as 'Partnership Manager' or 'Business Development Director', with Job function: Business development." },
      { q: "Can I exclude competitors?", a: "Exclude the industries your competitors are in, so the list keeps to complementary firms." },
      { q: "Can I keep a partner list for the whole quarter?", a: "Yes. Lists stay in your workspace, and lead statuses show where each conversation is." },
      { q: "Do you show existing partnerships between companies?", a: "No. UAEGTM holds company and people records, not relationships between companies." },
      { q: "Can several people work the same partner list?", a: "Yes. Share the list with your workspace." },
    ],
    closing: { title: "The best partners already serve your customers. Find them.", mark: "Find them.", line: "Complementary companies by industry and size, and the people who make partnerships happen." },
  },
  {
    key: "startups", name: "Startups", kind: "companies", mark: "first ten customers.",
    audience: "Startup founders, first sales hires and early go-to-market teams selling B2B in the UAE.",
    start: ["companies", "software"],
    situation: {
      title: "A seed-stage SaaS team needs its first UAE customers this quarter.", mark: "this quarter.",
      story: [
        "Two founders built a scheduling tool for service businesses. They have a demo, a few pilots from their network and no sales team. The next ten customers have to come from people they don't know yet.",
        "They need a short, sharp list: young, growing companies in the emirates they can reach, the founder or owner at each one, and a way to keep track as conversations start.",
      ],
      not: ["Enterprise accounts with a year-long buying cycle", "A huge list nobody on a two-person team can work", "Paying for contacts before checking the companies fit"],
      need: ["Young companies of a size that buys fast", "The founder, owner or CEO behind each one", "A pipeline small enough to work by hand"],
    },
    reach: [
      { name: "Young tech companies", examples: "Software, SaaS and digital product companies", search: ["companies", "software"] },
      { name: "Growing service businesses", examples: "Agencies, consultancies and professional services firms", search: ["companies", "agency"] },
      { name: "Founders and owners", examples: "Founders, co-founders and managing partners", search: ["people", "founder"] },
    ],
    fit: [
      { title: "Find companies that buy fast", text: "Founded and Company size pick out young firms past their first hires, where one person signs off.", kind: "companies", filters: ["Founded: 2019-2025", "Company size: 11-50", "HQ emirate: Dubai"] },
      { title: "Go straight to the founder", text: "At this size the founder usually decides. Search by seniority and employer size so the people match the companies.", kind: "people", filters: ["Seniority: Founder", "Employer size: 11-50", "Location: Dubai"] },
      { title: "Keep only reachable records", text: "Check what's on file before you spend anything, so a small team's credits go on contacts it can use.", kind: "companies", filters: ["Has: Website", "Has: LinkedIn"] },
    ],
    build: { kind: "companies", filters: ["Industry: Technology", "Founded: 2019-2025", "Company size: 11-50", "HQ emirate: Dubai", "Has: LinkedIn"], rows: [["Brightloop Labs", "Technology · 11-50 · Dubai"], ["Sandstack Software", "Technology · 11-50 · Dubai"], ["Qamar Analytics", "Technology · 11-50 · Dubai"], ["Harbourline Apps", "Technology · 11-50 · Dubai"], ["Nakheel Byte Studio", "Technology · 11-50 · Dubai"]] },
    workflow: {
      kind: "companies", criteria: ["Industry: Technology", "Founded: 2019-2025", "Company size: 11-50"],
      rows: [
        { name: "Brightloop Labs", line: "Technology · 11-50 employees · Dubai · Founded 2021", on: ["Website", "LinkedIn"], picked: true },
        { name: "Qamar Analytics", line: "Technology · 11-50 employees · Abu Dhabi · Founded 2020", on: ["Website", "Phone", "LinkedIn"], picked: true },
        { name: "Sandstack Software", line: "Technology · 11-50 employees · Dubai · Founded 2022", on: ["Website"] },
        { name: "Harbourline Apps", line: "Technology · 11-50 employees · Dubai · Founded 2019", on: ["Website", "LinkedIn"], picked: true },
      ],
      profile: { name: "Qamar Analytics", sub: "Technology · Abu Dhabi", facts: [["Company size", "11-50 employees"], ["Founded", "2020"], ["Website", "qamaranalytics.example"]], onFile: [["Phone", "on"], ["LinkedIn", "on"], ["Generic email", "off"]] },
      list: "First customers: Q1 pipeline",
    },
    next: [
      ["Start with twenty", "Save the twenty companies that fit best to one list. A small list you work properly beats a big one you don't."],
      ["Add the founders", "Open each company and save the founder or CEO to the same list."],
      ["Reveal only who you'll contact", "Reveal contact details where available, for credits, with the cost shown before you confirm."],
      ["Track every conversation", "Lead statuses and follow-up dates on the Pipeline show who replied and who needs a nudge."],
    ],
    related: { products: ["companies", "people", "b2b"], industries: ["technology", "consulting"], roles: ["founders", "ceos"], emirates: ["dubai", "abu-dhabi"], cases: ["lead-generation", "decision-maker-research", "market-research"] },
    faqs: [
      { q: "Is UAEGTM affordable for an early-stage startup?", a: "Searching, previewing and saving lists are free. You pay as you go, in one-time credit packages, only for the contacts you reveal or export." },
      { q: "How do I find companies that are also young?", a: "Use the Founded filter with a recent range, together with Company size, in the Companies search. Companies without a founding year on file are left out of that filter." },
      { q: "Should I target founders or managers?", a: "At companies of 11-50 people, the founder or owner often makes the decision. Use Seniority: Founder with an Employer size that matches your target companies." },
      { q: "Can my co-founder and I share the same list?", a: "Yes. Invite them to your workspace and share the list, so you both see who has been contacted." },
      { q: "Can Habibi help us work out who to sell to?", a: "Yes. Describe your product in Habibi research and it suggests kinds of businesses to target, with a reason for each, then opens the real searches when you choose." },
      { q: "We don't have a CRM yet. Is that a problem?", a: "No. Lists and the Pipeline's lead statuses, notes and follow-up dates are enough to run your first outreach inside UAEGTM." },
    ],
    closing: { title: "Your next customers are out there. Go and meet them.", mark: "Go and meet them.", line: "Young companies, the founders behind them and a pipeline a small team can work." },
  },
];

export const findUseCase = (key: string) => USE_CASES.find((u) => u.key === key);
