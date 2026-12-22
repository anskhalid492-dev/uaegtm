/**
 * Industry landing pages (C-105, phase 2). Headline, tagline, body, SEO title and meta live in the content
 * inventory (same key); this file holds each industry's own sections. Every industry is written for its own
 * buyers: segments, roles and use cases describe the market, not our coverage. No counts, no claims that a
 * segment is fully covered; samples are fictional (made-up companies) and labelled.
 */
import type { Faq } from "@/components/marketing/kit";

export type Channel = [string, boolean];
export type IndustryContent = {
  key: string;
  name: string;
  /** Exact phrase of the inventory H1 to paint. */
  mark: string;
  overview: string[];
  segments: [string, string][];
  /** Professional page keys (see professionals.ts) most relevant to selling into this industry. */
  roles: string[];
  uses: [string, string][];
  sample: { caption: string; rows: [string, string, string, string, Channel[]][] };
  related: string[];
  faqs: Faq[];
  final: { title: string; mark: string; line: string };
};

const ch = (website: boolean, phone: boolean, linkedin: boolean): Channel[] => [["Website", website], ["Phone", phone], ["LinkedIn", linkedin]];

export const INDUSTRY_CONTENT: IndustryContent[] = [
  {
    key: "real-estate", name: "Real estate", mark: "moving UAE property.",
    overview: [
      "UAE property runs on launches, listings and relationships. Developers sell off-plan, brokerages chase mandates, and property managers keep whole communities running. Each of them buys software, marketing, fit-outs, photography and finance from someone.",
      "The hard part isn't knowing the sector exists. It's knowing which firms work the communities you cover, how big they are, and who inside them signs.",
    ],
    segments: [["Property developers", "Master and boutique developers, often running several projects at once"], ["Brokerages and agencies", "From two-desk agencies to large sales networks"], ["Property management", "Firms running buildings, communities and owners' associations"], ["Valuation and advisory", "Surveyors, valuers and real estate consultancies"]],
    roles: ["ceos", "founders", "sales-directors", "marketing-directors"],
    uses: [["Proptech and CRM sellers", "List brokerages by size and emirate, then reach the sales director who owns the tools budget."], ["Fit-out and interiors firms", "Shortlist developers and reach project and procurement heads before handover."], ["Marketing and media agencies", "Find agencies that market listings themselves and pitch the founder directly."]],
    sample: { caption: "Real estate firms in Dubai", rows: [["Marsa Key Realty", "Brokerage", "Dubai", "51–200", ch(true, true, true)], ["Creekside Estates", "Property management", "Dubai", "11–50", ch(true, true, false)], ["Dune Harbour Homes", "Developer", "Dubai", "201–500", ch(true, true, true)], ["Palm Row Valuers", "Valuation", "Dubai", "11–50", ch(false, true, true)]] },
    related: ["construction", "finance", "hospitality"],
    faqs: [
      { q: "Can I tell developers and brokerages apart?", a: "Search by industry, then use the company name, size and channels on file to separate them. The preview is free, so you can check the list before you spend anything." },
      { q: "Can I target one community, like Dubai Marina?", a: "For people and local businesses, yes: type the area as a location. Companies are filtered by their head-office emirate." },
      { q: "Who should I contact at a brokerage?", a: "It depends on what you sell: founders and managing directors decide at small agencies, sales directors and heads of operations at larger ones. Search by those exact titles." },
    ],
    final: { title: "Your next listing partner is one search away.", mark: "one search away.", line: "Map UAE real estate firms by emirate and size, free, and reach the people who run them." },
  },
  {
    key: "construction", name: "Construction", mark: "before the project goes to tender.",
    overview: [
      "Construction buying is project-driven. Main contractors pick subcontractors, MEP firms pick suppliers, and fit-out specialists pick everything from joinery to lighting, usually from a vendor list that's set before the work starts.",
      "Getting on that list means knowing the contractors in your emirate and the procurement and project people inside them, early.",
    ],
    segments: [["Main contractors", "General contracting for buildings and infrastructure"], ["MEP contractors", "Mechanical, electrical and plumbing specialists"], ["Fit-out specialists", "Interiors for offices, retail and hospitality"], ["Building materials and suppliers", "From steel and concrete to finishes and fixtures"]],
    roles: ["procurement-managers", "operations-managers", "managing-directors", "owners"],
    uses: [["Building material suppliers", "List contractors by emirate and size and reach procurement before vendor registration closes."], ["Equipment rental firms", "Find active contractors and reach the operations managers who book machinery."], ["Construction software sellers", "Reach project directors and IT heads at mid-size contractors who are outgrowing spreadsheets."]],
    sample: { caption: "Contractors in Abu Dhabi", rows: [["Gulfstone Contracting", "Main contractor", "Abu Dhabi", "201–500", ch(true, true, true)], ["Saadiyat MEP Works", "MEP", "Abu Dhabi", "51–200", ch(true, true, false)], ["Masdar Line Fit-Out", "Fit-out", "Abu Dhabi", "51–200", ch(true, false, true)], ["Reem Isle Builders", "Main contractor", "Abu Dhabi", "501–1,000", ch(true, true, true)]] },
    related: ["real-estate", "manufacturing", "logistics"],
    faqs: [
      { q: "Can I search for procurement roles at contractors?", a: "Yes. Search people by exact titles like Procurement Manager or Head of Procurement, and narrow to the construction industry and an emirate." },
      { q: "Can I separate contractors by size?", a: "Yes, by size band or exact headcount where the company has one on file. Smaller firms often let the owner decide; larger ones have a procurement team." },
      { q: "Do you list tenders or projects?", a: "No. UAEGTM covers companies and people, not tenders. Use it to know the contractors before the tender, not to find the tender itself." },
    ],
    final: { title: "Get on the vendor list before it closes.", mark: "before it closes.", line: "Find UAE contractors and their procurement people, free, then reach out with credits." },
  },
  {
    key: "hospitality", name: "Hospitality", mark: "Be their first supplier.",
    overview: [
      "Hotels, restaurants and cafés open, rebrand and change hands constantly, and every opening is a buying moment: linen, kitchen kit, POS, booking software, staffing, marketing.",
      "Group hotels buy centrally; independent restaurants buy from the owner's phone. A good list separates the two and points you at the right person in each.",
    ],
    segments: [["Hotels and resorts", "Group-run properties and independent hotels"], ["Restaurants and cafés", "From single venues to multi-site concepts"], ["Catering and events", "Event venues, caterers and organisers"], ["Leisure and attractions", "Beach clubs, spas and family attractions"]],
    roles: ["owners", "operations-managers", "marketing-directors", "procurement-managers"],
    uses: [["Hospitality suppliers", "List venues by area and type and reach owners and F&B heads while openings are being kitted out."], ["Booking and POS platforms", "Find well-rated restaurants without a website or online booking channel."], ["Staffing agencies", "Reach general managers and operations heads at hotels in each emirate."]],
    sample: { caption: "Hospitality businesses in Dubai", rows: [["Coral Gate Hotels", "Hotel", "Dubai", "201–500", ch(true, true, true)], ["Saffron Lane Café", "Café", "Dubai", "11–50", ch(false, true, false)], ["Dune Harbour Events", "Events", "Dubai", "11–50", ch(true, true, false)], ["Al Seef Kitchen Co.", "Restaurant group", "Dubai", "51–200", ch(true, true, true)]] },
    related: ["retail", "real-estate", "logistics"],
    faqs: [
      { q: "Are restaurants in the company database or the local business database?", a: "Both can apply: larger groups appear as companies with their people, and individual venues appear as local businesses with categories, areas, ratings and channels." },
      { q: "Can I find venues without online booking or a website?", a: "Yes. In the local business search every channel can be filtered as \"doesn't have\", including website, WhatsApp and Instagram." },
      { q: "Can I filter restaurants by rating?", a: "Yes, by minimum rating and minimum review count, as the source states them." },
    ],
    final: { title: "Catch the opening, not the renewal.", mark: "the opening,", line: "Find UAE hotels, restaurants and venues by area, free, and reach the owners and GMs who buy." },
  },
  {
    key: "healthcare", name: "Healthcare", mark: "the right desk.",
    overview: [
      "UAE healthcare spans hospital groups, specialist clinics, pharmacies and labs. A hospital buys through committees and procurement; a dental clinic buys when the owner says yes.",
      "Selling well means telling those apart and reaching the operations, procurement or medical lead who actually approves the purchase.",
    ],
    segments: [["Hospitals and healthcare groups", "Multi-site groups with central purchasing"], ["Clinics and medical centres", "General, dental, dermatology, physiotherapy and more"], ["Pharmacies", "Independent pharmacies and chains"], ["Labs and diagnostics", "Diagnostic centres and laboratories"]],
    roles: ["owners", "operations-managers", "procurement-managers", "cfos"],
    uses: [["Medical equipment suppliers", "Reach procurement and operations heads at clinics and hospital groups by emirate."], ["Clinic software sellers", "List clinics by area, rating and website presence, and reach the owner."], ["Healthcare marketing agencies", "Find well-reviewed clinics with a weak online presence and pitch the fix."]],
    sample: { caption: "Clinics and healthcare companies in Sharjah", rows: [["Pearl Smile Dental", "Dental clinic", "Sharjah", "11–50", ch(false, true, false)], ["Corniche Care Medical", "Medical centre", "Sharjah", "51–200", ch(true, true, true)], ["Al Khan Pharmacy Group", "Pharmacy", "Sharjah", "51–200", ch(true, true, false)], ["Nahda Diagnostics", "Lab", "Sharjah", "11–50", ch(true, true, true)]] },
    related: ["education", "retail", "consulting"],
    faqs: [
      { q: "Do you include doctors' personal details?", a: "No. UAEGTM is for business contacts: clinics, companies and the people who run and buy for them, with contact values hidden until revealed." },
      { q: "Can I search clinics by speciality?", a: "Local businesses carry primary and secondary categories, so you can search for dental clinics, physiotherapy centres or pharmacies specifically." },
      { q: "Who buys equipment at a clinic?", a: "Usually the owner or clinic manager at independents, and procurement or operations at groups. Search people by those titles inside the healthcare industry." },
    ],
    final: { title: "Reach the person who approves the order.", mark: "approves the order.", line: "Find UAE clinics, hospitals and healthcare companies free, and unlock contacts when the fit is right." },
  },
  {
    key: "technology", name: "Technology", mark: "Be worth the reply.",
    overview: [
      "UAE tech covers software houses, IT service providers, startups in the free zones and the tech teams inside every large company. They're pitched constantly, which makes relevance everything.",
      "The strongest opener references what a company already runs. UAEGTM lets you filter people by the technologies their employer uses.",
    ],
    segments: [["Software companies", "Product companies and SaaS businesses"], ["IT services and integrators", "Managed services, implementation and support"], ["Startups and scale-ups", "Venture-backed and founder-led tech companies"], ["Cybersecurity and cloud", "Specialist security and cloud providers"]],
    roles: ["ctos", "it-directors", "founders", "sales-directors"],
    uses: [["Software resellers", "Find companies whose people work with a tool you integrate with, and open with that."], ["Tech recruiters", "Map engineering and IT leaders by seniority and emirate."], ["Cloud and security vendors", "Reach IT directors at mid-size companies that run the stack you support."]],
    sample: { caption: "Technology companies in Dubai", rows: [["Falconbyte Systems", "Software", "Dubai", "51–200", ch(true, true, true)], ["Sandgrid IT Services", "IT services", "Dubai", "201–500", ch(true, true, true)], ["Oasis Stack Labs", "Startup", "Dubai", "11–50", ch(true, false, true)], ["Tidewall Security", "Cybersecurity", "Dubai", "51–200", ch(true, true, true)]] },
    related: ["consulting", "finance", "education"],
    faqs: [
      { q: "How does the technologies filter work?", a: "Type a technology name, like Salesforce, and People search returns people whose employer lists it. The match is exact on the technology name." },
      { q: "Can I find startups only?", a: "Filter by small size bands or founded year, and by founder seniority, to focus on younger, founder-led companies." },
      { q: "Who should I target: CTO or IT director?", a: "CTOs usually own product and engineering; IT directors own infrastructure, security and internal tools. They have separate pages here, and you can search either title exactly." },
    ],
    final: { title: "Open with their stack, not your deck.", mark: "their stack,", line: "Find UAE tech companies and filter their people by the tools they use. Free to search." },
  },
  {
    key: "logistics", name: "Logistics", mark: "So should your pitch.",
    overview: [
      "With major ports, airports and free zones, the UAE is a logistics hub. Freight forwarders, 3PLs, couriers and warehouse operators all buy fleet services, software, packaging and staffing.",
      "They're operations-led businesses: the people who choose partners care about uptime and cost, and they want a pitch that respects their time.",
    ],
    segments: [["Freight forwarders", "Air, sea and land forwarding"], ["3PL and warehousing", "Contract logistics, storage and fulfilment"], ["Couriers and last mile", "Parcel delivery and on-demand couriers"], ["Fleet and transport", "Trucking and fleet operators"]],
    roles: ["operations-managers", "coos", "managing-directors", "procurement-managers"],
    uses: [["Fleet and telematics vendors", "List transport and courier firms by size and reach operations directors."], ["Warehouse automation sellers", "Find 3PLs above a headcount and reach their operations and IT leads."], ["Packaging suppliers", "Reach procurement at fulfilment and e-commerce logistics companies."]],
    sample: { caption: "Logistics companies across Dubai and Abu Dhabi", rows: [["Falcon Route Freight", "Freight forwarding", "Dubai", "51–200", ch(true, true, true)], ["Bluewater 3PL", "3PL", "Dubai", "201–500", ch(true, true, true)], ["Qasr Cargo Services", "Freight forwarding", "Abu Dhabi", "51–200", ch(true, true, false)], ["Sandline Couriers", "Courier", "Dubai", "51–200", ch(true, true, true)]] },
    related: ["manufacturing", "retail", "construction"],
    faqs: [
      { q: "Can I find logistics firms in a specific emirate?", a: "Yes. Filter companies by head-office emirate, and people by emirate or area." },
      { q: "Who decides on new logistics partners or tools?", a: "Operations directors and managers most often, with the COO or managing director signing off at larger firms. Search those titles inside logistics." },
      { q: "Are free zone companies included?", a: "Companies are searchable by emirate and industry whatever their licence type. A free-zone filter isn't available yet, so we don't promise one." },
    ],
    final: { title: "Ship your pitch to the right operations desk.", mark: "operations desk.", line: "Find UAE freight, 3PL and courier companies free, and reach the people who pick partners." },
  },
  {
    key: "retail", name: "Retail", mark: "above the shop floor.",
    overview: [
      "UAE retail runs from mall chains and franchise groups to neighbourhood independents. The store you walk into rarely makes the buying decision; a head office or an owner does.",
      "Good retail prospecting separates chains from independents and reaches category, operations or owner level directly.",
    ],
    segments: [["Retail chains and franchises", "Multi-store operators and franchise groups"], ["Independent stores", "Single-site shops, run by their owners"], ["E-commerce retailers", "Online-first sellers and marketplaces"], ["Specialty retail", "Electronics, fashion, beauty, home and more"]],
    roles: ["owners", "operations-managers", "marketing-directors", "procurement-managers"],
    uses: [["POS and retail software", "List independents by category and area and reach the owner."], ["Packaging and display suppliers", "Reach category and procurement heads at chains."], ["Retail marketing agencies", "Find well-reviewed stores without a website or Instagram."]],
    sample: { caption: "Retailers in Dubai and Sharjah", rows: [["Souk Lane Home", "Home goods chain", "Dubai", "201–500", ch(true, true, true)], ["Al Nahda Electronics", "Electronics", "Sharjah", "11–50", ch(false, true, false)], ["Mirdif Beauty House", "Beauty", "Dubai", "11–50", ch(true, true, false)], ["Dunecart Online", "E-commerce", "Dubai", "51–200", ch(true, false, true)]] },
    related: ["hospitality", "logistics", "manufacturing"],
    faqs: [
      { q: "Can I separate chains from independent shops?", a: "Chains with a head office appear as companies with size and people; individual shops appear as local businesses with categories and areas." },
      { q: "Can I find stores without a website?", a: "Yes, in the local business search: filter any channel as \"doesn't have\"." },
      { q: "Who buys for a retail chain?", a: "Category, operations and procurement heads at the head office; the owner at an independent. Search those titles in retail." },
    ],
    final: { title: "Skip the counter. Reach the owner.", mark: "Reach the owner.", line: "Find UAE retailers and the people who buy for them. Free to search." },
  },
  {
    key: "manufacturing", name: "Manufacturing", mark: "Start talking early.",
    overview: [
      "UAE manufacturing spans food processing, metals, plastics, chemicals and building products, largely in industrial areas across the emirates.",
      "Sales cycles are long and technical. The conversation that wins next year's contract starts well before the budget does.",
    ],
    segments: [["Food and beverage processing", "Production, packaging and bottling"], ["Metals and fabrication", "Steel, aluminium and fabricated products"], ["Plastics and packaging", "Packaging and moulded products"], ["Building products", "Materials and components for construction"]],
    roles: ["operations-managers", "procurement-managers", "managing-directors", "cfos"],
    uses: [["Industrial equipment and spares", "Reach plant and operations managers at manufacturers by sector and emirate."], ["Raw material suppliers", "List manufacturers by size and reach procurement."], ["Industrial software", "Reach IT and operations heads at mid-size plants."]],
    sample: { caption: "Manufacturers in Sharjah, Ajman and Ras Al Khaimah", rows: [["Hajar Steelworks", "Metals", "Ras Al Khaimah", "201–500", ch(true, true, true)], ["Ajman Polypack", "Plastics and packaging", "Ajman", "51–200", ch(true, true, false)], ["Sharjah Date Foods", "Food processing", "Sharjah", "51–200", ch(true, true, true)], ["Coastal Block Industries", "Building products", "Sharjah", "201–500", ch(false, true, true)]] },
    related: ["construction", "logistics", "retail"],
    faqs: [
      { q: "Can I search manufacturers outside Dubai?", a: "Yes. Filter by any emirate, including Sharjah, Ajman, Ras Al Khaimah and Umm Al Quwain." },
      { q: "Who should I contact at a factory?", a: "Plant and operations managers for equipment and processes, procurement for materials, and the managing director or owner at smaller firms." },
      { q: "Can I filter by company size?", a: "Yes, by size band or exact headcount where on file." },
    ],
    final: { title: "Be in the room before next year's budget.", mark: "next year's budget.", line: "Find UAE manufacturers by sector and emirate, free, and reach the people who decide." },
  },
  {
    key: "finance", name: "Financial services", mark: "Fintechs have founders.",
    overview: [
      "UAE finance mixes long-established banks and insurers with exchange houses, advisory firms and a fast-growing fintech scene in the financial free zones.",
      "The buying process couldn't be more different: committees and compliance on one side, founders deciding on a call on the other.",
    ],
    segments: [["Banks", "Retail, commercial and investment banking"], ["Insurers and brokers", "Insurance companies and brokerages"], ["Fintechs", "Payments, lending, wealth and crypto-related startups"], ["Exchange houses and advisory", "Remittance, accounting and advisory firms"]],
    roles: ["cfos", "coos", "founders", "it-directors"],
    uses: [["Regtech and compliance tools", "Reach compliance, operations and IT heads at established firms."], ["Fintech infrastructure", "Find founder-led fintechs and pitch the founder or CTO."], ["Professional services", "Reach CFOs at financial firms by size and emirate."]],
    sample: { caption: "Financial services firms in Abu Dhabi and Dubai", rows: [["Gulf Crescent Capital", "Advisory", "Abu Dhabi", "51–200", ch(true, true, true)], ["Dirhamly Pay", "Fintech", "Dubai", "11–50", ch(true, false, true)], ["Al Bahr Insurance Brokers", "Insurance", "Dubai", "51–200", ch(true, true, true)], ["Corniche Exchange", "Exchange house", "Abu Dhabi", "201–500", ch(true, true, false)]] },
    related: ["technology", "consulting", "real-estate"],
    faqs: [
      { q: "Can I separate fintechs from banks?", a: "Use size, founded year and seniority filters: fintechs are usually smaller, younger and founder-led." },
      { q: "Who handles vendor decisions at a bank?", a: "Usually several people: operations, IT, procurement and compliance. Search those titles within financial services." },
      { q: "Do you cover the financial free zones?", a: "Companies are searchable by emirate and industry whatever their licence type; there's no free-zone filter yet." },
    ],
    final: { title: "Two playbooks. One search.", mark: "One search.", line: "Map UAE banks, insurers and fintechs free, and reach the people who approve vendors." },
  },
  {
    key: "education", name: "Education", mark: "know who buys.",
    overview: [
      "UAE education covers private schools, nurseries, universities and a big training sector. A nursery owner may decide alone; a school group has a procurement team and a budget cycle.",
      "Suppliers win by matching the offer to the size of the institution and reaching the right decision-maker.",
    ],
    segments: [["Private schools and groups", "K-12 schools and school groups"], ["Nurseries", "Early-years centres, often owner-run"], ["Universities and colleges", "Higher education institutions"], ["Training centres", "Corporate, language and professional training"]],
    roles: ["owners", "operations-managers", "it-directors", "procurement-managers"],
    uses: [["EdTech sellers", "Reach IT and academic leads at schools and universities by emirate."], ["School suppliers", "List schools and nurseries by area and reach owners and operations heads."], ["Training providers", "Find training centres to partner with or sell to."]],
    sample: { caption: "Education providers in Dubai and Sharjah", rows: [["Little Dhow Nursery", "Nursery", "Dubai", "11–50", ch(true, true, false)], ["Crescent Hills School", "Private school", "Sharjah", "201–500", ch(true, true, true)], ["Gulf Skills Academy", "Training centre", "Dubai", "11–50", ch(true, true, true)], ["Al Qasimia Learning Group", "School group", "Sharjah", "501–1,000", ch(true, true, true)]] },
    related: ["healthcare", "technology", "consulting"],
    faqs: [
      { q: "Can I find nurseries separately from schools?", a: "Local businesses carry categories, so you can search nurseries, schools or training centres specifically." },
      { q: "Who buys at a school?", a: "The principal and operations or business manager at single schools; procurement and IT at school groups." },
      { q: "Can I filter by emirate?", a: "Yes, any of the seven, and by area for local businesses." },
    ],
    final: { title: "Match the offer to the institution.", mark: "the institution.", line: "Find UAE schools, nurseries and training centres free, and reach the people who choose suppliers." },
  },
  {
    key: "automotive", name: "Automotive", mark: "the people who run the showroom.",
    overview: [
      "UAE automotive runs from big dealer groups and distributors to independent garages, tyre shops and rental fleets, in every emirate.",
      "Dealers buy marketing, finance partners and software at group level; independent garages buy parts and tools from the owner.",
    ],
    segments: [["Dealerships and distributors", "Franchise dealers and vehicle distributors"], ["Garages and service centres", "Independent workshops and service chains"], ["Car rental and leasing", "Rental fleets and leasing firms"], ["Parts and accessories", "Spare parts, tyres and accessories sellers"]],
    roles: ["owners", "sales-directors", "marketing-directors", "operations-managers"],
    uses: [["Automotive software and DMS", "Reach operations and IT heads at dealer groups."], ["Parts suppliers", "List garages and service centres by area and reach the owner."], ["Automotive marketing", "Find well-reviewed garages with no website and pitch the fix."]],
    sample: { caption: "Automotive businesses across the UAE", rows: [["Desert Line Motors", "Dealer group", "Dubai", "201–500", ch(true, true, true)], ["Al Quoz Auto Care", "Garage", "Dubai", "11–50", ch(false, true, false)], ["Fujairah Drive Rentals", "Car rental", "Fujairah", "11–50", ch(true, true, false)], ["Mussafah Tyre Hub", "Tyres and parts", "Abu Dhabi", "11–50", ch(false, true, false)]] },
    related: ["retail", "logistics", "manufacturing"],
    faqs: [
      { q: "Are garages and workshops included?", a: "Garages and service centres trade from a location, so they're searchable as local businesses with categories, areas and channels." },
      { q: "Who decides at a dealer group?", a: "Sales and marketing directors for marketing and lead tools; operations and IT for systems; the managing director for partnerships." },
      { q: "Can I find garages without a website?", a: "Yes. Filter local businesses by \"doesn't have\" a website, and by rating if you want the well-reviewed ones." },
    ],
    final: { title: "From dealer groups to the corner garage.", mark: "the corner garage.", line: "Find UAE automotive businesses free, and reach the owners and directors who buy." },
  },
  {
    key: "consulting", name: "Consulting", mark: "their clients come next.",
    overview: [
      "UAE consulting runs from global firms' regional offices to boutique strategy, HR, IT and accounting advisors. They buy tools for their own teams and often influence what their clients buy.",
      "Reach partners and founders at boutiques, and practice and operations leads at larger firms.",
    ],
    segments: [["Management consultancies", "Strategy and operations advisors"], ["IT and digital consultancies", "Technology advisory and implementation"], ["HR and recruitment consultancies", "People advisory and search firms"], ["Accounting and tax advisors", "Audit, accounting, VAT and corporate services"]],
    roles: ["founders", "business-development-directors", "managing-directors", "hr-directors"],
    uses: [["Software for professional services", "Reach founders and operations leads at boutique consultancies."], ["Partnership-led sellers", "Find consultancies that advise your target clients and build a referral partnership."], ["Recruiters", "Map partners and senior consultants by function and emirate."]],
    sample: { caption: "Consultancies in Dubai and Abu Dhabi", rows: [["Meridian Gulf Advisory", "Management consulting", "Dubai", "51–200", ch(true, true, true)], ["Corniche Digital Partners", "IT consulting", "Abu Dhabi", "11–50", ch(true, false, true)], ["Talentbridge HR Advisory", "HR consulting", "Dubai", "11–50", ch(true, true, true)], ["Falaj Tax & Audit", "Accounting", "Dubai", "51–200", ch(true, true, false)]] },
    related: ["technology", "finance", "education"],
    faqs: [
      { q: "Can I search for partners at consultancies?", a: "Yes. Partner is one of the seniority levels, and you can search titles like Managing Partner exactly." },
      { q: "Can I find boutique firms only?", a: "Filter by small size bands, and by founder or partner seniority." },
      { q: "Why sell to consultants at all?", a: "They buy for their own teams, and they often recommend tools and vendors to their clients. A good consultancy partner can open many doors." },
    ],
    final: { title: "Win the advisor, and their clients come next.", mark: "their clients come next.", line: "Find UAE consultancies and their partners free, then reach out when you're ready." },
  },
];

export const industryFor = (key: string) => INDUSTRY_CONTENT.find((i) => i.key === key)!;
