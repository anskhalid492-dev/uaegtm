/**
 * Central content inventory (C-103): every public page's headline, tagline, supporting copy, CTA, SEO title
 * and meta description, written as one collection so no two pages sound interchangeable.
 *
 * Voice: a sharp UAE go-to-market operator. Sales-floor language, real prospecting problems, UAE context,
 * short sentences, the odd bit of wit. Every claim describes something the product really does today
 * (search, filters, channels on file, free preview, pay-as-you-go credits, shared lists, Opportunity Finder,
 * Habibi). No invented numbers, customers or results.
 *
 * `status: "planned"` pages don't exist yet: their copy is ready for when they're built. Review copy:
 * docs/marketing/content-inventory.md (generated: node --experimental-strip-types scripts/marketing/inventory-md.ts).
 * Guarded by inventory.test.ts (unique, sensible lengths, banned phrases).
 */

export type PageCopy = {
  key: string;
  group: "Core" | "Product" | "Industry" | "Decision-maker" | "Location" | "Account";
  /** Where the page lives (website address unless it's an app page). */
  path: string;
  status: "live" | "planned";
  /** Main search intent the page answers (for the SEO title and body, never forced into the H1). */
  keyword: string;
  h1: string;
  tagline: string;
  body: string;
  cta: string;
  seoTitle: string;
  meta: string;
};

export const INVENTORY: readonly PageCopy[] = [
  // ---------------------------------------------------------------- Core
  {
    key: "home", group: "Core", path: "/", status: "live", keyword: "UAE B2B leads",
    h1: "The UAE is your market. Let's find your buyers.",
    tagline: "Seven emirates, one search, and the name of the person who signs off.",
    body: "Search companies, local businesses and the people who run them across every emirate. Searching and previewing cost nothing. You pay credits only for the contacts you decide to keep.",
    cta: "Start your list",
    seoTitle: "UAE B2B Leads, Companies & Decision-Makers | UAEGTM",
    meta: "Search UAE companies, local businesses and decision-makers by emirate, industry and role. Preview free, then pay as you go for the contacts you keep.",
  },
  {
    key: "pricing", group: "Core", path: "/pricing", status: "planned", keyword: "UAE leads pricing",
    h1: "Pay for contacts, not for seats.",
    tagline: "Searching is free. Credits start at AED 99, bought once, with no subscription behind them.",
    body: "Credits are spent when you reveal a contact or export records, and the cost is shown before you confirm. A detail your workspace already unlocked is never charged again, whoever on your team asks for it.",
    cta: "Compare credit packs",
    seoTitle: "Pricing: Pay-As-You-Go UAE Lead Credits | UAEGTM",
    meta: "No subscription and no seat fees. Search and preview UAE businesses for free, then buy credits from AED 99 for the emails and phones you actually use.",
  },

  // Index pages behind the menu's "View all" links (C-114).
  {
    key: "industries", group: "Core", path: "/industries", status: "live", keyword: "UAE companies by industry",
    h1: "Every UAE sector has a buyer. Pick yours.",
    tagline: "Twelve industries, each with its own segments, decision-makers and searches to start from.",
    body: "Choose the sector you sell into and see how its companies split up, who usually signs off and which filters narrow the list.",
    cta: "Start searching",
    seoTitle: "UAE Companies by Industry: 12 Sectors | UAEGTM",
    meta: "Browse UAE companies by industry, from real estate and construction to healthcare and logistics, and see the roles and filters that matter in each sector.",
  },
  {
    key: "professionals", group: "Core", path: "/professionals", status: "live", keyword: "UAE decision-makers by job title",
    h1: "Pick the title. We'll show you where they sit.",
    tagline: "From CEOs to procurement managers: the roles that sign, approve and push UAE deals.",
    body: "Every role page explains what that person owns, when they are worth contacting and how to search for the exact title across the emirates.",
    cta: "Search people",
    seoTitle: "UAE Decision-Makers by Job Title | UAEGTM",
    meta: "Browse UAE decision-makers by role: CEOs, founders, CFOs, CTOs, HR and procurement heads. Search by exact title, seniority and emirate, and preview free.",
  },
  {
    key: "locations", group: "Core", path: "/uae", status: "live", keyword: "UAE companies by emirate",
    h1: "Seven emirates, seven different markets.",
    tagline: "Abu Dhabi to Fujairah, each with its own business mix and its own way of buying.",
    body: "Start from the emirate you cover and see which industries cluster there, how to search its areas and which local businesses you can reach.",
    cta: "Search by emirate",
    seoTitle: "UAE Companies by Emirate: All 7 Emirates | UAEGTM",
    meta: "Browse UAE companies and local businesses by emirate: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah, with a free preview.",
  },

  // ---------------------------------------------------------------- Product
  {
    key: "b2b", group: "Product", path: "/uae-b2b-database", status: "live", keyword: "UAE B2B database",
    h1: "Got a UAE sales target? Let's put some names against it.",
    tagline: "Explore UAE companies, understand who's behind them and build a prospect list around the businesses you actually want to reach.",
    body: "Companies, the decision-makers who run them and the local businesses on every street, in one search across all seven emirates.",
    cta: "Explore the Database",
    seoTitle: "UAE B2B Database: Companies, People & Local Firms | UAEGTM",
    meta: "One UAE B2B database for companies, decision-makers and local businesses. Filter by emirate, industry and role, preview free, pay only for what you use.",
  },
  {
    key: "companies", group: "Product", path: "/uae-company-database", status: "live", keyword: "UAE companies database",
    h1: "Your territory, company by company.",
    tagline: "Slice the UAE by emirate, industry and size until the list looks like your best customer.",
    body: "Stop scrolling directories that treat Dubai and Fujairah as the same market. Filter UAE companies by emirate, industry, headcount and the channels they have on file, then save the ones worth a call to a shared list.",
    cta: "Search companies",
    seoTitle: "UAE Companies Database by Emirate & Industry | UAEGTM",
    meta: "A UAE companies database you can actually filter: emirate, industry, size and channels on file. Build a territory list in minutes, free to search.",
  },
  {
    key: "local", group: "Product", path: "/uae-local-business-database", status: "live", keyword: "UAE local business list",
    h1: "The shop-front economy, searchable.",
    tagline: "Clinics, salons, cafés, garages and gyms, by category and neighbourhood.",
    body: "Local businesses rarely show up in corporate databases, yet they buy software, marketing and supplies every month. Search them by category, emirate and area, and see which have a phone, website or WhatsApp on file before you spend anything.",
    cta: "Browse local businesses",
    seoTitle: "UAE Local Business List by Category & Area | UAEGTM",
    meta: "Restaurants in Al Barsha, clinics in Sharjah, salons in Ajman: search UAE local businesses by category and area and see their channels on file.",
  },
  {
    key: "people", group: "Product", path: "/uae-decision-maker-database", status: "live", keyword: "UAE decision makers contacts",
    h1: "Found the company? Now meet the person who decides.",
    tagline: "Job titles, seniority and function, matched exactly to the words you type.",
    body: "The receptionist can't approve your proposal. Search UAE professionals by title, seniority, function, industry and the technologies their employer runs. Preview who they are for free, and reveal an email or phone only when you're ready to reach out.",
    cta: "Search decision-makers",
    seoTitle: "UAE Decision-Maker Contacts by Title & Seniority | UAEGTM",
    meta: "Reach the UAE decision-makers behind the companies on your list. Filter by exact job title, seniority and function, then reveal contacts as you need them.",
  },
  {
    key: "opportunity", group: "Product", path: "/opportunity-finder", status: "live", keyword: "find businesses without websites UAE",
    h1: "Find the gaps. Find the businesses. Start the conversation.",
    tagline: "Some businesses are easy to find. Others are easy to overlook. Find the ones worth approaching.",
    body: "Search UAE local businesses by what's missing from their listing: a website, a business email or a social channel. Narrow by emirate, area and category, and build a focused prospect list.",
    cta: "Explore Opportunity Finder",
    seoTitle: "UAE Opportunity Finder: Local Business Prospects | UAEGTM",
    meta: "Find UAE local businesses with no website, business email or social channel listed. Filter by emirate, area and category, and preview results for free.",
  },

  // ---------------------------------------------------------------- Industries
  {
    key: "real-estate", group: "Industry", path: "/industries/real-estate", status: "live", keyword: "real estate companies UAE",
    h1: "Get in front of the people moving UAE property.",
    tagline: "Developers, brokerages and property managers, by emirate and community.",
    body: "Whether you sell CRM seats to brokerages, fit-outs to developers or photography to listing agents, start with the firms working the communities you cover. Then reach the sales directors and founders who run them, before the next launch.",
    cta: "Search real estate firms",
    seoTitle: "Real Estate Companies & Brokers in the UAE | UAEGTM",
    meta: "Brokerages in Dubai Marina, developers in Abu Dhabi, property managers in Sharjah. Find UAE real estate firms and the directors who buy from you.",
  },
  {
    key: "construction", group: "Industry", path: "/industries/construction", status: "live", keyword: "construction companies UAE",
    h1: "Know who's building before you pitch.",
    tagline: "Contractors, MEP firms, fit-out specialists and building suppliers, emirate by emirate.",
    body: "Construction is sold through relationships built before the job, not during it. Map contractors and suppliers in your emirate by size, then find the procurement heads, project directors and owners who decide who gets on the vendor list.",
    cta: "Search construction firms",
    seoTitle: "UAE Construction Companies & Contractors List | UAEGTM",
    meta: "Contractors, MEP and fit-out firms across the UAE, by emirate and size. Reach procurement heads and project directors before the vendor list closes.",
  },
  {
    key: "healthcare", group: "Industry", path: "/industries/healthcare", status: "live", keyword: "healthcare companies UAE",
    h1: "Know which healthcare organisations belong on your list.",
    tagline: "Clinics, medical centres, pharmacies and healthcare companies, by area.",
    body: "A two-chair dental clinic and a hospital group don't buy the same way. Search both kinds by emirate and area, see which channels each has on file, and reach the owner, operations head or medical director who actually approves the order.",
    cta: "Search healthcare",
    seoTitle: "UAE Clinics & Healthcare Companies List | UAEGTM",
    meta: "Medical centres, clinics, pharmacies and healthcare firms across the UAE. Search by area and reach the owners and operations heads who approve purchases.",
  },
  {
    key: "hospitality", group: "Industry", path: "/industries/hospitality", status: "live", keyword: "hotels and restaurants UAE list",
    h1: "New venues open every month. Be their first supplier.",
    tagline: "Hotels, restaurants, cafés and venues by emirate and neighbourhood.",
    body: "Hospitality buyers switch suppliers when a new concept opens or a new general manager arrives. Search venues by type and area, then reach owners, GMs and F&B heads while the opening checklist is still being written.",
    cta: "Search hospitality",
    seoTitle: "UAE Hotels, Restaurants & Cafés List | UAEGTM",
    meta: "Sell to UAE hospitality: hotels, restaurants and cafés by neighbourhood, with the owners, GMs and F&B heads who choose suppliers. Free to search.",
  },
  {
    key: "technology", group: "Industry", path: "/industries/technology", status: "live", keyword: "tech companies UAE",
    h1: "Looking for the companies building what's next in the UAE?",
    tagline: "Software, IT services and tech firms, plus the tools they already run.",
    body: "Generic pitches die in a tech buyer's inbox. Filter people by the technologies their employer uses, so your first line references their actual stack, then reach the CTOs, founders and engineering heads who own the budget.",
    cta: "Search tech companies",
    seoTitle: "UAE Tech Companies & IT Firms by Tech Stack | UAEGTM",
    meta: "Find UAE software and IT companies, filter their people by the technologies the company uses, and open with a pitch that mentions their real stack.",
  },
  {
    key: "logistics", group: "Industry", path: "/industries/logistics", status: "live", keyword: "logistics companies UAE",
    h1: "Freight moves through the UAE. So should your pitch.",
    tagline: "Freight forwarders, 3PLs, couriers and warehousing firms.",
    body: "From the ports to the inland hubs, logistics runs on operations people who hate wasted time. Search forwarders, couriers and warehousing companies by emirate and size, then reach the operations and managing directors who choose partners.",
    cta: "Search logistics firms",
    seoTitle: "UAE Logistics, Freight & Courier Companies | UAEGTM",
    meta: "Forwarders, 3PLs, couriers and warehouses across the UAE. Build a logistics prospect list and reach the operations directors who pick their partners.",
  },
  {
    key: "retail", group: "Industry", path: "/industries/retail", status: "live", keyword: "retail companies UAE",
    h1: "Retail decisions get made above the shop floor.",
    tagline: "Retailers, chains and independent stores, by category and area.",
    body: "The store manager can't sign off on your POS system or your packaging. Search retailers by category and emirate, then go past the counter to the owners, category heads and operations leads who can.",
    cta: "Search retailers",
    seoTitle: "UAE Retail Companies & Store Owners List | UAEGTM",
    meta: "Chains, independents and specialty stores across the UAE. Skip the shop floor and reach the owners and category heads who make retail buying decisions.",
  },
  {
    key: "manufacturing", group: "Industry", path: "/industries/manufacturing", status: "live", keyword: "manufacturing companies UAE",
    h1: "Factories don't buy on impulse. Start talking early.",
    tagline: "Manufacturers and industrial firms across the emirates.",
    body: "Industrial sales cycles are long and technical, so the first conversation matters most. Build a list of manufacturers by sector, emirate and size, then reach plant managers, procurement and owners before next year's budget is set.",
    cta: "Search manufacturers",
    seoTitle: "UAE Manufacturing Companies & Industrial Firms | UAEGTM",
    meta: "Manufacturers and industrial companies across the UAE, by sector and emirate. Reach plant managers and procurement early in a long sales cycle.",
  },
  {
    key: "finance", group: "Industry", path: "/industries/financial-services", status: "live", keyword: "financial services companies UAE",
    h1: "Banks have gatekeepers. Fintechs have founders.",
    tagline: "Banks, fintechs, insurers, exchange houses and advisory firms.",
    body: "Selling into finance means two playbooks: patient multi-stakeholder deals and fast founder decisions. Search the sector by industry, size and emirate, then reach the CFOs, COOs and founders behind each kind of firm.",
    cta: "Search financial firms",
    seoTitle: "UAE Banks, Fintechs & Financial Services Firms | UAEGTM",
    meta: "From established banks to young fintechs: map UAE financial services companies and reach the finance and operations chiefs who approve new vendors.",
  },
  {
    key: "education", group: "Industry", path: "/industries/education", status: "live", keyword: "schools and education companies UAE",
    h1: "From one nursery to a school group, know who buys.",
    tagline: "Schools, nurseries, universities and training centres by emirate.",
    body: "Education buyers range from a nursery owner who decides alone to a school group with a procurement team. Search institutions by type and area, then reach principals, owners and operations heads with an offer that fits their size.",
    cta: "Search education",
    seoTitle: "UAE Schools, Nurseries & Training Centres List | UAEGTM",
    meta: "Schools, nurseries, universities and training centres across the UAE. Find the principals, owners and operations heads who choose suppliers.",
  },

  {
    key: "automotive", group: "Industry", path: "/industries/automotive", status: "live", keyword: "automotive companies UAE",
    h1: "Sell to the people who run the showroom.",
    tagline: "Dealer groups, garages, rental fleets and parts sellers, emirate by emirate.",
    body: "Automotive in the UAE runs from franchise dealer groups to the independent garage down the road. Search both, see which channels each has on file, and reach the sales, operations or owner who buys.",
    cta: "Search automotive firms",
    seoTitle: "UAE Automotive Dealers, Garages & Rental Firms | UAEGTM",
    meta: "Dealer groups, garages, rental fleets and parts sellers across the UAE. Reach the owners and directors who buy, after a free preview of who's on file.",
  },
  {
    key: "consulting", group: "Industry", path: "/industries/consulting", status: "live", keyword: "consulting firms UAE",
    h1: "Consultants advise. Win them, and their clients come next.",
    tagline: "Management, IT, HR and accounting consultancies, from boutiques to regional offices.",
    body: "Consultancies buy tools for their own teams and shape what their clients buy. Search UAE advisory firms by size and emirate, and reach the partners and founders who decide.",
    cta: "Search consultancies",
    seoTitle: "UAE Consulting & Advisory Firms List | UAEGTM",
    meta: "Management, IT, HR and accounting consultancies across the UAE. Reach partners and founders, and turn advisors into referral partners. Free to search.",
  },

  // ---------------------------------------------------------------- Decision-makers
  {
    key: "ceos", group: "Decision-maker", path: "/professionals/ceos", status: "live", keyword: "CEO contacts UAE",
    h1: "The CEO's inbox is full. Make yours the one they open.",
    tagline: "UAE chief executives by industry, company size and emirate.",
    body: "Reaching a CEO is about relevance and timing, not volume. Filter chief executives by the company they lead, check which channels are on file before you spend a credit, and write one message instead of fifty.",
    cta: "Search CEOs",
    seoTitle: "UAE CEO Contact List by Industry & Emirate | UAEGTM",
    meta: "Chief executives of UAE companies, filtered by industry, company size and emirate. See which contact channels exist before you pay to reveal them.",
  },
  {
    key: "founders", group: "Decision-maker", path: "/professionals/founders", status: "live", keyword: "founders UAE contacts",
    h1: "Founders decide in one meeting. Get the meeting.",
    tagline: "Founders and co-founders of UAE companies, from startups to family-run firms.",
    body: "In a founder-led company there's no committee to get past, just one person who says yes or no on the spot. Search founders by industry, emirate and company size, and pitch the person who owns the outcome.",
    cta: "Search founders",
    seoTitle: "UAE Startup & Company Founders Contact List | UAEGTM",
    meta: "Founders and co-founders across the UAE, from startups to family businesses. Skip the committee and pitch the person who decides on the spot.",
  },
  {
    key: "managing-directors", group: "Decision-maker", path: "/professionals/managing-directors", status: "live", keyword: "managing directors UAE",
    h1: "In many UAE firms, the MD is the deal.",
    tagline: "Managing directors by industry, company size and emirate.",
    body: "In a lot of UAE companies the managing director runs the business day to day and signs the contracts too. Find MDs by industry and emirate, and spend your first call with the person who can close it.",
    cta: "Search managing directors",
    seoTitle: "UAE Managing Directors Contact List | UAEGTM",
    meta: "Managing directors of UAE companies by industry and emirate. In many firms they run operations and sign contracts, so start your outreach there.",
  },
  {
    key: "ctos", group: "Decision-maker", path: "/professionals/ctos", status: "live", keyword: "CTO contacts UAE",
    h1: "Your pitch, meet their stack.",
    tagline: "CTOs and technology leaders, filtered by the tools their company runs.",
    body: "Technical buyers can spot a template from the subject line. Search technology leaders by the technologies their employer uses, so you open with their reality: the migration they're dreading, the tool they've outgrown.",
    cta: "Search CTOs",
    seoTitle: "UAE CTO & Technology Leader Contacts | UAEGTM",
    meta: "Find CTOs and technology heads at UAE companies, filtered by the technologies their employer uses. Pitch the stack they have, not a generic demo.",
  },
  {
    key: "cfos", group: "Decision-maker", path: "/professionals/cfos", status: "live", keyword: "CFO contacts UAE",
    h1: "Every deal ends on a CFO's desk. Start there.",
    tagline: "CFOs and finance chiefs across UAE companies.",
    body: "When budget is the blocker, the finance chief is the one who unblocks it. Search CFOs by industry and company size, and bring the numbers to the person who reads them first.",
    cta: "Search CFOs",
    seoTitle: "UAE CFO & Finance Director Contact List | UAEGTM",
    meta: "CFOs and finance directors at UAE companies by industry and size. When the budget is the objection, talk to the person who controls it.",
  },
  {
    key: "cmos", group: "Decision-maker", path: "/professionals/cmos", status: "live", keyword: "CMO contacts UAE",
    h1: "Marketing leaders buy what makes their numbers move.",
    tagline: "CMOs and marketing heads across UAE brands and companies.",
    body: "A CMO's calendar is full of agencies promising growth. Search marketing leaders by industry, company size and emirate, and lead with a specific idea for their market instead of another capabilities deck.",
    cta: "Search CMOs",
    seoTitle: "UAE CMO & Marketing Head Contact List | UAEGTM",
    meta: "CMOs and marketing heads at UAE brands, by industry and emirate. Skip the capabilities deck and pitch one specific idea for their market.",
  },
  {
    key: "coos", group: "Decision-maker", path: "/professionals/coos", status: "live", keyword: "COO contacts UAE",
    h1: "Operations leaders buy fixes, not features.",
    tagline: "COOs and operations heads at UAE companies.",
    body: "COOs care about what breaks on a Tuesday morning. Search operations leaders by industry, size and emirate, and pitch the problem you remove from their week, not the dashboard you add to it.",
    cta: "Search COOs",
    seoTitle: "UAE COO & Operations Director Contacts | UAEGTM",
    meta: "COOs and operations directors across UAE companies, by industry and size. Pitch the problem you take off their plate, not another dashboard.",
  },

  {
    key: "owners", group: "Decision-maker", path: "/professionals/owners", status: "live", keyword: "business owners UAE",
    h1: "No committee. No procurement portal. Just the owner.",
    tagline: "Owners of UAE trading houses, clinics, shops, garages and family firms.",
    body: "Owner-run businesses decide fast and personally. Search owners by industry and emirate, preview who matches for free, and reveal a contact only when the fit is right.",
    cta: "Search owners",
    seoTitle: "UAE Business Owners Contact List | UAEGTM",
    meta: "Owners of UAE businesses, from trading houses to clinics and garages. Search by industry and emirate, preview free, and reach the person whose money it is.",
  },
  {
    key: "hr-directors", group: "Decision-maker", path: "/professionals/hr-directors", status: "live", keyword: "HR directors UAE",
    h1: "Every hire, benefit and HR tool crosses one desk.",
    tagline: "HR directors, heads of HR and heads of people at UAE employers.",
    body: "Recruitment partners, payroll, insurance, HR software and training are all bought through HR. Search HR leaders by industry and company size and reach the one who owns the budget.",
    cta: "Search HR directors",
    seoTitle: "UAE HR Directors & Heads of People Contacts | UAEGTM",
    meta: "Reach HR directors and heads of people at UAE companies by industry and size: the buyers of recruitment, payroll, benefits and HR software.",
  },
  {
    key: "sales-directors", group: "Decision-maker", path: "/professionals/sales-directors", status: "live", keyword: "sales directors UAE",
    h1: "Sales leaders buy what helps them hit the number.",
    tagline: "Sales directors, heads of sales and VPs of sales across UAE companies.",
    body: "They own the target and the team, and they buy the data, tools and training that move it. Search sales leaders by industry and company size, and pitch the way you'd want to be pitched.",
    cta: "Search sales directors",
    seoTitle: "UAE Sales Directors & Heads of Sales Contacts | UAEGTM",
    meta: "Find sales directors, heads of sales and VPs of sales at UAE companies. The buyers of CRM, sales data and enablement, filtered by industry and size.",
  },
  {
    key: "marketing-directors", group: "Decision-maker", path: "/professionals/marketing-directors", status: "live", keyword: "marketing directors UAE",
    h1: "The marketing budget has an owner. Meet them.",
    tagline: "Marketing directors and heads of marketing who run the day-to-day budget.",
    body: "At most mid-size UAE companies the marketing director is the top marketer: they hire agencies, buy tools and run campaigns. Search them by industry and emirate.",
    cta: "Search marketing directors",
    seoTitle: "UAE Marketing Directors & Heads of Marketing | UAEGTM",
    meta: "Marketing directors and heads of marketing at UAE companies: the people who hire agencies and spend the campaign budget, by industry and emirate.",
  },
  {
    key: "procurement-managers", group: "Decision-maker", path: "/professionals/procurement-managers", status: "live", keyword: "procurement managers UAE",
    h1: "Get on the approved vendor list.",
    tagline: "Procurement, purchasing and supply heads at UAE companies.",
    body: "In construction, healthcare and hospitality, nothing is bought without procurement. Search procurement managers by industry and emirate and start the vendor registration conversation early.",
    cta: "Search procurement",
    seoTitle: "UAE Procurement & Purchasing Manager Contacts | UAEGTM",
    meta: "Find procurement and purchasing managers at UAE contractors, hospitals, hotels and manufacturers, and get on their approved vendor list.",
  },
  {
    key: "business-development-directors", group: "Decision-maker", path: "/professionals/business-development-directors", status: "live", keyword: "business development directors UAE",
    h1: "Partnerships start with the person paid to find them.",
    tagline: "Business development directors and heads of BD across UAE companies.",
    body: "BD leaders are measured on the partners and markets they open. Search them by industry and company size, and bring a partnership worth their time.",
    cta: "Search BD directors",
    seoTitle: "UAE Business Development Director Contacts | UAEGTM",
    meta: "Business development directors and heads of BD at UAE companies, by industry and size. Pitch partnerships to the people paid to find them.",
  },
  {
    key: "operations-managers", group: "Decision-maker", path: "/professionals/operations-managers", status: "live", keyword: "operations managers UAE",
    h1: "Pitch the floor, not just the boardroom.",
    tagline: "Operations managers, heads of operations and operations directors.",
    body: "They run sites, fleets, warehouses and processes, and they choose the fixes for what breaks. Search operations leaders by industry and location, and pilot where the pain is.",
    cta: "Search operations managers",
    seoTitle: "UAE Operations Managers & Directors Contacts | UAEGTM",
    meta: "Operations managers and directors at UAE logistics, manufacturing, hospitality and construction firms: the people who choose fixes on the ground.",
  },
  {
    key: "it-directors", group: "Decision-maker", path: "/professionals/it-directors", status: "live", keyword: "IT directors UAE",
    h1: "Infrastructure, security, licences: one budget holder.",
    tagline: "IT directors, heads of IT and IT managers at UAE organisations.",
    body: "Outside tech companies, the IT leader owns every technology purchase. Search them by industry and by the technologies their company runs, and open with what they already use.",
    cta: "Search IT directors",
    seoTitle: "UAE IT Directors & Heads of IT Contacts | UAEGTM",
    meta: "Reach IT directors and heads of IT at UAE schools, hospitals, banks and manufacturers, filtered by the technologies their organisation uses.",
  },

  {
    key: "dubai", group: "Location", path: "/uae/dubai", status: "live", keyword: "Dubai companies list",
    h1: "Dubai has everyone. Find the ones you need.",
    tagline: "From Business Bay head offices to Al Quoz workshops, narrowed by area, sector and size.",
    body: "Dubai's density is its problem: too many businesses, too little focus. Narrow by area, industry, size and channels on file until the list fits one rep's week.",
    cta: "Search Dubai",
    seoTitle: "Dubai Companies & Business Contacts by Area | UAEGTM",
    meta: "Search Dubai businesses by area, industry and size, from Business Bay to Al Quoz, and reach the decision-makers worth calling. Free to search.",
  },
  {
    key: "abu-dhabi", group: "Location", path: "/uae/abu-dhabi", status: "live", keyword: "Abu Dhabi companies list",
    h1: "Abu Dhabi buys at scale. Know who signs.",
    tagline: "Capital-city companies, Mussafah's industry and Al Ain, by sector and size.",
    body: "Abu Dhabi deals are bigger, slower and involve more people. Map the companies first, then the owners, procurement, finance and IT people inside each one.",
    cta: "Search Abu Dhabi",
    seoTitle: "Abu Dhabi Companies & Decision-Maker Contacts | UAEGTM",
    meta: "Map Abu Dhabi companies from Al Maryah Island to Mussafah and Al Ain, and reach the procurement, finance and IT leads who sign.",
  },
  {
    key: "sharjah", group: "Location", path: "/uae/sharjah", status: "live", keyword: "Sharjah companies list",
    h1: "Sharjah is the market Dubai lists forget.",
    tagline: "Factories, schools, clinics and shops across the industrial areas and Al Nahda.",
    body: "Most prospecting lists stop at the Dubai border. Sharjah's manufacturers, schools, clinics and local businesses are a large market in their own right.",
    cta: "Search Sharjah",
    seoTitle: "Sharjah Businesses: Industry, Schools & Clinics | UAEGTM",
    meta: "Search Sharjah's factories, schools, clinics and shops by area and sector, from the industrial areas to Al Nahda and Muwaileh. Free to search.",
  },
  {
    key: "ajman", group: "Location", path: "/uae/ajman", status: "live", keyword: "Ajman companies list",
    h1: "Ajman runs on small business. Meet the owners.",
    tagline: "Owner-run trading, light industry, construction services and retail.",
    body: "In Ajman the person you need is usually the owner or managing director. Search businesses by area and category and go straight to them.",
    cta: "Search Ajman",
    seoTitle: "Ajman Businesses & Owners Contact List | UAEGTM",
    meta: "Find Ajman's owner-run businesses, workshops and retailers in Al Jurf, Al Nuaimiya and the industrial areas, and reach the owner directly.",
  },
  {
    key: "ras-al-khaimah", group: "Location", path: "/uae/ras-al-khaimah", status: "live", keyword: "Ras Al Khaimah companies list",
    h1: "Ras Al Khaimah: factories, resorts and room to grow.",
    tagline: "Ceramics, cement and building materials, plus hotels on Al Marjan Island.",
    body: "RAK has two very different economies: heavy industry and coastal hospitality. Split your list by sector from the start and reach the right buyer in each.",
    cta: "Search Ras Al Khaimah",
    seoTitle: "Ras Al Khaimah Companies: Industry & Hospitality | UAEGTM",
    meta: "Search Ras Al Khaimah's manufacturers and building-material firms, and the hotels of Al Marjan Island and Al Hamra. Free to search.",
  },
  {
    key: "fujairah", group: "Location", path: "/uae/fujairah", status: "live", keyword: "Fujairah companies list",
    h1: "Fujairah faces the other coast. So should your list.",
    tagline: "Port, bunkering, marine services, quarrying and coastal tourism.",
    body: "Fujairah's business community is smaller and specialised. If you sell to marine, port, quarrying or hospitality businesses, it may be the most relevant emirate on your map.",
    cta: "Search Fujairah",
    seoTitle: "Fujairah Companies: Port, Marine & Industry | UAEGTM",
    meta: "Find Fujairah's shipping, marine, quarrying and coastal hospitality businesses on the UAE's east coast, and reach their operations leads.",
  },
  {
    key: "umm-al-quwain", group: "Location", path: "/uae/umm-al-quwain", status: "live", keyword: "Umm Al Quwain businesses",
    h1: "Umm Al Quwain is still underserved. That's your edge.",
    tagline: "Small businesses, light industry and lagoon-side leisure in the quietest emirate.",
    body: "Few sales teams look at UAQ, so a relevant message stands out. Search local businesses and workshops and reach the owners.",
    cta: "Search Umm Al Quwain",
    seoTitle: "Umm Al Quwain Businesses & Owners List | UAEGTM",
    meta: "Search Umm Al Quwain's small businesses, workshops and leisure operators, and pair them with Ajman and Sharjah on one northern route.",
  },

  // ---------------------------------------------------------------- Account
  {
    key: "log-in", group: "Account", path: "/sign-in", status: "live", keyword: "UAEGTM log in",
    h1: "Back to the pipeline.",
    tagline: "We'll email you a one-time link. No password to forget, nothing to reset.",
    body: "Use the address you signed up with, or continue with Google.",
    cta: "Email me a link",
    seoTitle: "Log in | UAEGTM",
    meta: "Log in to UAEGTM with a one-time email link or Google and get back to your UAE companies, people and saved prospect lists.",
  },
  {
    key: "sign-up", group: "Account", path: "/sign-up", status: "live", keyword: "UAEGTM sign up",
    h1: "One email. And you’re closer to the UAE market.",
    tagline: "Create your UAEGTM account and start exploring businesses, companies and decision-makers across the Emirates.",
    body: "Start exploring the UAE business landscape.",
    cta: "Create account",
    seoTitle: "Create Your Account | UAEGTM",
    meta: "Create a free UAEGTM account with one email. Search UAE companies, local businesses and decision-makers, and pay only for the contacts you keep.",
  },
];

export const copyFor = (key: string): PageCopy => {
  const page = INVENTORY.find((p) => p.key === key);
  if (!page) throw new Error(`No copy for ${key}`);
  return page;
};
