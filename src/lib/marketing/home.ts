// Content of the public homepage (C-97). Plain data so copy and prices are edited in one place.
// Rules: no invented counts, logos, testimonials or metrics; every sample record is fictional;
// links go only to sections of this page or to real app routes (`app` paths, opened after sign-in).

/** One-time credit packs (C-86). Information only: checkout opens at launch. Edit here when prices change. */
export const PACKS = [
  { name: "Starter", priceAed: 99, credits: 2_000, note: "For a first focused list." },
  { name: "Growth", priceAed: 249, credits: 5_000, note: "For regular prospecting." },
  { name: "Business", priceAed: 499, credits: 20_000, note: "For teams working several markets.", bestValue: true },
] as const;

/** ISO 3166-2 codes used by the app's search filters. Ordered along the coast, west to east. */
export const EMIRATES = [
  { code: "AE-AZ", name: "Abu Dhabi", line: "The capital and the largest emirate, from the city to Al Ain and Al Dhafra." },
  { code: "AE-DU", name: "Dubai", line: "Mainland companies and free zone businesses across the city's districts." },
  { code: "AE-SH", name: "Sharjah", line: "Industrial areas, trading companies and local services." },
  { code: "AE-AJ", name: "Ajman", line: "Small and mid-sized businesses close to Sharjah and Dubai." },
  { code: "AE-UQ", name: "Umm Al Quwain", line: "A compact market of local businesses and light industry." },
  { code: "AE-RK", name: "Ras Al Khaimah", line: "Manufacturing, hospitality and free zone companies in the north." },
  { code: "AE-FU", name: "Fujairah", line: "The east coast: ports, logistics and local services." },
] as const;

export const INDUSTRIES = [
  { name: "Real estate", query: "real estate", line: "Developers, brokerages and property managers." },
  { name: "Construction", query: "construction", line: "Contractors, engineering firms and fit-out specialists." },
  { name: "Healthcare", query: "healthcare", line: "Clinics, medical centres and health service providers." },
  { name: "Hospitality", query: "hospitality", line: "Hotels, restaurants and tourism operators." },
  { name: "Technology", query: "technology", line: "Software, IT services and digital businesses." },
  { name: "Logistics", query: "logistics", line: "Freight, warehousing and supply chain companies." },
  { name: "Retail", query: "retail", line: "Stores, distributors and e-commerce sellers." },
  { name: "Manufacturing", query: "manufacturing", line: "Factories, fabricators and industrial suppliers." },
  { name: "Financial services", query: "financial services", line: "Advisory, accounting and financial firms." },
  { name: "Education", query: "education", line: "Schools, training centres and education providers." },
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
  { name: "Sales Directors", titles: ["Sales Director", "Head of Sales"] },
  { name: "HR Directors", titles: ["HR Director", "Head of HR"] },
  { name: "Procurement Managers", titles: ["Procurement Manager", "Head of Procurement"] },
] as const;

export const USE_CASES = [
  { name: "B2B lead generation agencies", line: "Build client lists by emirate, industry and role, and keep each client's research in its own list." },
  { name: "Sales teams", line: "Find the companies in your territory and the people who own the decision, before the first call." },
  { name: "Marketing agencies", line: "Spot local businesses without a website or social presence: a clear reason to start a conversation." },
  { name: "SaaS companies", line: "Narrow the UAE market to the company sizes and functions your product is built for." },
  { name: "Recruitment firms", line: "Map companies and senior people by function to find hiring managers and candidates." },
  { name: "Business consultants", line: "Research a sector or an emirate quickly when scoping a new engagement." },
  { name: "Market researchers", line: "Explore how businesses spread across emirates, areas and categories." },
  { name: "Local service providers", line: "Find nearby businesses by category and area that could use what you offer." },
] as const;

export const STEPS = [
  { title: "Define your target", line: "Choose the emirate, industry, company size, job titles or business category you care about." },
  { title: "Discover businesses", line: "Explore matching companies, local businesses and professionals, with the contact channels on file." },
  { title: "Build your lists", line: "Save the records that fit into lists your workspace can share and come back to." },
  { title: "Put your data to work", line: "Reveal contact details and export when your account has credits and these features are enabled." },
] as const;

export const CAPABILITIES = [
  { name: "Industry filtering", line: "Include or exclude industries for companies and people." },
  { name: "Geographic targeting", line: "All seven emirates, and areas within them for local businesses." },
  { name: "Company discovery", line: "Size, founding year and the channels on file for each company." },
  { name: "Job title targeting", line: "Match job titles, seniority and function." },
  { name: "Local business categories", line: "Search by category, area and keywords." },
  { name: "Contact channel filters", line: "Website, phone, email, WhatsApp and social profiles: has it, or doesn't." },
  { name: "Saved lists", line: "Keep prospects together and add to them as you search." },
  { name: "Workspace collaboration", line: "Invite your team with owner, admin and member roles." },
  { name: "Credit-based usage", line: "Pay for what you reveal or export; the cost is shown before you confirm." },
] as const;

export type Faq = { q: string; a: string };
export function faqs(contactEmail: string): Faq[] {
  return [
    { q: "What is UAEGTM?", a: "UAEGTM is a business intelligence platform for the United Arab Emirates. It helps sales, marketing and research teams find UAE companies, local businesses and the professionals who work at them, and turn them into focused prospect lists." },
    { q: "Is UAEGTM available now?", a: "We are preparing to launch. Customer accounts open soon; until then, sign-in shows that it isn't open yet." },
    { q: "What types of business data can I discover?", a: "Three kinds: company profiles (industry, size, location, website and the channels on file), local businesses (category, emirate, area and online channels) and professionals (job title, seniority, function and company)." },
    { q: "Can I search businesses by emirate?", a: "Yes. Every search can be limited to one or more of the seven emirates, and local business searches can go down to areas within an emirate." },
    { q: "Can I find companies by industry?", a: "Yes. Company and people searches filter by industry, and you can include or exclude several industries at once." },
    { q: "Can I discover CEOs and founders?", a: "Yes. People searches filter by job title, seniority (for example founder, owner or C-suite) and function. Contact details stay hidden until you reveal them with credits." },
    { q: "What is the difference between B2B data and local business intelligence?", a: "B2B data covers companies and the professionals who work there, for reaching decision-makers. Local business intelligence covers establishments such as shops, clinics and restaurants, searched by category, area and the online channels they have." },
    { q: "How does the credit system work?", a: "Searching and saving records to lists don't use credits. Credits are used when you reveal a contact detail or export records, and you see the cost before you confirm. A detail your workspace has already revealed isn't charged again." },
    { q: "Does UAEGTM require a subscription?", a: "No. Credits come in one-time packages with no recurring subscription." },
    { q: "Can I save business prospects?", a: "Yes. Save companies, people and local businesses to lists that your workspace shares." },
    { q: "What integrations are supported?", a: "At launch you can export records you have access to as a CSV file. Further integrations are in preparation and will be listed here when they are available." },
    { q: "How can I contact the UAEGTM team?", a: `Email ${contactEmail}. The same address handles privacy and data removal requests.` },
  ];
}
