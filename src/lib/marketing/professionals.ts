/**
 * Professional / decision-maker landing pages (C-105, phase 3). Headline, tagline, body, SEO title and meta live
 * in the content inventory (same key). Each role is written for itself: what the person owns, why teams target
 * them, and how they differ from neighbouring roles. Titles listed are the exact phrases People search runs; we
 * never claim how many of any title are on file (the free preview shows that). Samples are fictional.
 */
import type { Faq } from "@/components/marketing/kit";

export type ProfessionalContent = {
  key: string;
  /** Plural for headings and menus ("CEOs"). */
  name: string;
  /** Exact job-title phrases the page's search uses (People search takes up to five). */
  titles: string[];
  /** Seniority level(s) this role usually sits at (labels shown on the page). */
  seniority: string;
  mark: string;
  who: string;
  owns: string[];
  why: [string, string][];
  /** Industry keys (see industries.ts) where this role is a common target. */
  segments: string[];
  sample: { caption: string; rows: [string, string, string, string, string, boolean, boolean][] };
  related: string[];
  faqs: Faq[];
  final: { title: string; mark: string; line: string };
};

export const PROFESSIONAL_CONTENT: ProfessionalContent[] = [
  {
    key: "ceos", name: "CEOs", titles: ["CEO", "Chief Executive Officer"], seniority: "C-suite", mark: "the one they open.",
    who: "The chief executive sets direction and signs off on anything strategic: new markets, big contracts, partnerships and the vendors that touch all of them.",
    owns: ["Company strategy and growth targets", "Final say on large contracts and partnerships", "Executive hires and board relationships"],
    why: [["Strategic deals start here", "Partnerships, enterprise contracts and anything that changes how the company works need a CEO's yes."], ["Top-down introductions", "A CEO who's interested forwards you to the right team, with their name attached."], ["Short, high-stakes conversations", "One relevant message beats fifty generic ones at this level."]],
    segments: ["technology", "finance", "real-estate", "consulting"],
    sample: { caption: "CEOs of mid-size companies in Dubai and Abu Dhabi", rows: [["Omar F.", "Chief Executive Officer", "Falconbyte Systems", "Technology", "Dubai", true, false], ["Sara A.", "CEO", "Gulf Crescent Capital", "Financial services", "Abu Dhabi", true, true], ["Karim N.", "CEO", "Dune Harbour Homes", "Real estate", "Dubai", false, true], ["Hind R.", "Chief Executive Officer", "Meridian Gulf Advisory", "Consulting", "Dubai", true, false]] },
    related: ["founders", "managing-directors", "coos"],
    faqs: [
      { q: "Is a CEO the same as a managing director?", a: "Not always. In many UAE companies the managing director runs day-to-day operations, while a CEO title is more common at larger or group companies. Search both titles to cover each." },
      { q: "How do I avoid reaching CEOs of tiny companies?", a: "Add a company size band or headcount range, so the search only returns chief executives of companies the size you sell to." },
      { q: "Do you have all UAE CEOs?", a: "No database has everyone. The search shows the CEOs on file that match your filters, free, so you know exactly what you'd get before spending a credit." },
    ],
    final: { title: "Write one message a CEO would actually read.", mark: "actually read.", line: "Find UAE chief executives by industry and company size. Free to search." },
  },
  {
    key: "founders", name: "Founders", titles: ["Founder", "Co-Founder"], seniority: "Founder", mark: "Get the meeting.",
    who: "Founders run the companies they started, from early-stage startups to established family-run businesses. In most of them, nothing important is decided without the founder.",
    owns: ["Product and company direction", "Spending decisions, often personally", "Early hires and key partnerships"],
    why: [["One decision-maker", "No procurement committee: the founder hears the pitch and decides."], ["Fast cycles", "If it solves a real problem this quarter, founders move quickly."], ["They buy before they scale", "Get in early and you grow with the company."]],
    segments: ["technology", "consulting", "retail", "hospitality"],
    sample: { caption: "Founders of startups and small companies in Dubai", rows: [["Lina K.", "Founder", "Oasis Stack Labs", "Technology", "Dubai", true, true], ["Yousef M.", "Co-Founder", "Dirhamly Pay", "Financial services", "Dubai", true, false], ["Noor H.", "Founder", "Mirdif Beauty House", "Retail", "Dubai", false, true], ["Ravi S.", "Co-Founder", "Corniche Digital Partners", "Consulting", "Abu Dhabi", true, false]] },
    related: ["owners", "ceos", "business-development-directors"],
    faqs: [
      { q: "Can I find founders of young companies only?", a: "Yes. Combine the founder title with a founded-year range or a small size band." },
      { q: "What's the difference between founders and owners?", a: "Founders started the company; owners hold it, and many founders are owners too. Owners also include people who bought or inherited a business. They have separate pages here." },
      { q: "Do you show founders' personal emails?", a: "Contact values are hidden until revealed. Where both exist, a work email is labelled separately from a personal one." },
    ],
    final: { title: "Pitch the person who decides on the spot.", mark: "on the spot.", line: "Find UAE founders by industry and company stage. Free to search." },
  },
  {
    key: "owners", name: "Owners", titles: ["Owner", "Business Owner"], seniority: "Owner", mark: "Just the owner.",
    who: "Owners hold and run their businesses: trading companies, clinics, restaurants, salons, garages and family firms. They decide on spending personally and quickly.",
    owns: ["Every spending decision", "Suppliers and service providers", "Hiring and premises"],
    why: [["No layers", "There's nobody to escalate to: the owner is the yes."], ["High volume of small businesses", "Owner-run businesses are a big part of the UAE economy, from trading houses to neighbourhood shops."], ["Relationship buyers", "Owners stay with suppliers they trust, so the first good conversation matters."]],
    segments: ["retail", "hospitality", "automotive", "healthcare"],
    sample: { caption: "Owners of small businesses across the UAE", rows: [["Ahmed J.", "Owner", "Al Quoz Auto Care", "Automotive", "Dubai", false, true], ["Fatima S.", "Business Owner", "Little Dhow Nursery", "Education", "Dubai", true, true], ["Hassan T.", "Owner", "Al Nahda Electronics", "Retail", "Sharjah", false, true], ["Maya P.", "Owner", "Pearl Smile Dental", "Healthcare", "Sharjah", true, false]] },
    related: ["founders", "managing-directors", "operations-managers"],
    faqs: [
      { q: "How do I reach owners of shops or clinics?", a: "Search people with the Owner title and an industry, or use the local business search to list the businesses themselves by category and area." },
      { q: "Is an owner the same as a founder?", a: "Often, but not always. Owners include people who bought, inherited or invested into a business. Search both titles if you want both." },
      { q: "Can I find owners in a specific emirate?", a: "Yes. Type the emirate or area as a location." },
    ],
    final: { title: "Talk to the person whose money it is.", mark: "whose money it is.", line: "Find UAE business owners by industry and emirate. Free to search." },
  },
  {
    key: "managing-directors", name: "Managing Directors", titles: ["Managing Director"], seniority: "Director / C-suite", mark: "the MD is the deal.",
    who: "In many UAE companies the managing director runs the business day to day and holds signing authority. At group companies, each subsidiary often has its own MD.",
    owns: ["Daily running of the company", "Contracts and supplier decisions", "P&L for their company or unit"],
    why: [["Signing authority", "The MD can usually approve the contract, not just recommend it."], ["Common UAE title", "Many companies use Managing Director where others would say CEO."], ["Group structures", "Each subsidiary MD can be its own buyer."]],
    segments: ["construction", "logistics", "manufacturing", "real-estate"],
    sample: { caption: "Managing directors of contracting and logistics companies", rows: [["Khalid A.", "Managing Director", "Gulfstone Contracting", "Construction", "Abu Dhabi", true, true], ["Priya N.", "Managing Director", "Bluewater 3PL", "Logistics", "Dubai", true, false], ["Tariq B.", "Managing Director", "Hajar Steelworks", "Manufacturing", "Ras Al Khaimah", false, true], ["Elena V.", "Managing Director", "Creekside Estates", "Real estate", "Dubai", true, true]] },
    related: ["ceos", "owners", "coos"],
    faqs: [
      { q: "Should I search Managing Director or CEO?", a: "Both, if you're unsure. In the UAE the MD often holds the role a CEO would elsewhere. You can search up to five titles at once." },
      { q: "Does \"MD\" also mean medical doctor in results?", a: "Searches match the full words you type, so \"Managing Director\" won't return medical titles." },
      { q: "Can I target MDs of companies above a certain size?", a: "Yes. Add a size band or headcount range." },
    ],
    final: { title: "Spend your first call with the person who signs.", mark: "who signs.", line: "Find UAE managing directors by industry and emirate. Free to search." },
  },
  {
    key: "ctos", name: "CTOs", titles: ["CTO", "Chief Technology Officer"], seniority: "C-suite", mark: "their stack.",
    who: "CTOs own product engineering and technical strategy: the platform, the team that builds it and the tools they build with. At startups the CTO is often a co-founder.",
    owns: ["Engineering team and roadmap", "Architecture and build-vs-buy decisions", "Developer tools and platforms"],
    why: [["Build-vs-buy calls", "Whether to build it or buy it is the CTO's decision."], ["Stack-aware pitches land", "Mention what they already run and you skip the generic intro."], ["Influence on every tool", "Engineering leaders shape what the rest of the company adopts."]],
    segments: ["technology", "finance", "consulting", "education"],
    sample: { caption: "CTOs at software and fintech companies", rows: [["Ali R.", "CTO", "Oasis Stack Labs", "Technology", "Dubai", true, false], ["Grace O.", "Chief Technology Officer", "Dirhamly Pay", "Financial services", "Dubai", true, false], ["Samir D.", "CTO", "Tidewall Security", "Technology", "Dubai", false, true], ["Hana L.", "CTO", "Corniche Digital Partners", "Consulting", "Abu Dhabi", true, true]] },
    related: ["it-directors", "founders", "ceos"],
    faqs: [
      { q: "CTO or IT director: who should I target?", a: "CTOs own the product and engineering; IT directors own infrastructure, security and internal systems. Sell developer and product tools to CTOs, and IT, security and licensing to IT directors." },
      { q: "Can I find CTOs whose companies use a specific technology?", a: "Yes. Add a technology, like a cloud platform or CRM, and you'll see CTOs whose employer lists it." },
      { q: "Do you include engineering managers too?", a: "Search any title you need, such as VP Engineering or Head of Engineering, up to five at once." },
    ],
    final: { title: "Open with the stack they already run.", mark: "they already run.", line: "Find UAE CTOs by technology, industry and company size. Free to search." },
  },
  {
    key: "cfos", name: "CFOs", titles: ["CFO", "Chief Financial Officer", "Finance Director"], seniority: "C-suite / Director", mark: "Start there.",
    who: "CFOs and finance directors own budgets, cash and financial controls. Almost every meaningful purchase passes their desk, and many start there.",
    owns: ["Budgets and approvals", "Finance, accounting and treasury tools", "Audit, tax and compliance"],
    why: [["Budget owners", "When cost is the objection, the CFO is the one who can remove it."], ["Finance software buyers", "Accounting, payroll, VAT and treasury tools are theirs."], ["ROI-minded", "A clear business case lands better here than anywhere else."]],
    segments: ["finance", "manufacturing", "real-estate", "healthcare"],
    sample: { caption: "Finance chiefs at mid-size UAE companies", rows: [["Rania E.", "CFO", "Coral Gate Hotels", "Hospitality", "Dubai", true, false], ["Vikram J.", "Finance Director", "Hajar Steelworks", "Manufacturing", "Ras Al Khaimah", true, true], ["Mona S.", "Chief Financial Officer", "Gulf Crescent Capital", "Financial services", "Abu Dhabi", true, false], ["Daniel C.", "CFO", "Corniche Care Medical", "Healthcare", "Sharjah", false, true]] },
    related: ["ceos", "coos", "procurement-managers"],
    faqs: [
      { q: "Should I include finance directors?", a: "Yes, at mid-size companies the Finance Director is often the top finance role. This page's search includes both." },
      { q: "Can I target CFOs in one industry?", a: "Yes. Add an industry, typed exactly." },
      { q: "When should I contact the CFO rather than the user team?", a: "When the deal needs budget approval or the product is a finance tool. For other tools, start with the team that will use it and bring the CFO in for sign-off." },
    ],
    final: { title: "Bring the business case to the budget owner.", mark: "the budget owner.", line: "Find UAE CFOs and finance directors by industry and size. Free to search." },
  },
  {
    key: "cmos", name: "CMOs", titles: ["CMO", "Chief Marketing Officer"], seniority: "C-suite", mark: "their numbers move.",
    who: "The chief marketing officer owns brand and growth at board level. They set marketing strategy, choose the agencies and own the largest marketing budget in the company.",
    owns: ["Brand and marketing strategy", "Agency relationships at the top level", "Marketing budget and growth targets"],
    why: [["Strategic marketing buys", "Rebrands, agency rosters and new channels are CMO decisions."], ["Agency selection", "The CMO decides who's on the roster."], ["Measured on growth", "Show the line from your idea to their numbers."]],
    segments: ["retail", "real-estate", "hospitality", "finance"],
    sample: { caption: "CMOs at consumer and property brands", rows: [["Leila M.", "CMO", "Souk Lane Home", "Retail", "Dubai", true, false], ["James W.", "Chief Marketing Officer", "Dune Harbour Homes", "Real estate", "Dubai", true, true], ["Aisha K.", "CMO", "Coral Gate Hotels", "Hospitality", "Dubai", false, true], ["Marco D.", "CMO", "Al Bahr Insurance Brokers", "Financial services", "Dubai", true, false]] },
    related: ["marketing-directors", "ceos", "sales-directors"],
    faqs: [
      { q: "CMO or marketing director: who should I target?", a: "CMOs own strategy and the agency roster at board level. Marketing directors run campaigns and day-to-day budgets, and at many mid-size companies they're the top marketing role. Each has its own page." },
      { q: "Can I find CMOs of large companies only?", a: "Yes. Add a size band or headcount range." },
      { q: "What do CMOs respond to?", a: "Specific ideas for their market and evidence you understand their category, not a capabilities deck." },
    ],
    final: { title: "Pitch an idea, not a deck.", mark: "not a deck.", line: "Find UAE CMOs by industry and company size. Free to search." },
  },
  {
    key: "coos", name: "COOs", titles: ["COO", "Chief Operating Officer"], seniority: "C-suite", mark: "fixes, not features.",
    who: "The chief operating officer runs the business across functions: delivery, service, supply and the processes that tie them together. They approve the big operational changes.",
    owns: ["Company-wide operations and processes", "Operational budgets and transformation", "Service and delivery standards"],
    why: [["Company-wide changes", "New systems that cross departments need the COO's backing."], ["Problem-first buyers", "Show the problem you remove and the COO does the maths."], ["Sponsors for big rollouts", "With a COO behind it, a pilot becomes a rollout."]],
    segments: ["logistics", "healthcare", "hospitality", "finance"],
    sample: { caption: "COOs at logistics, healthcare and hospitality firms", rows: [["Nadia F.", "COO", "Falcon Route Freight", "Logistics", "Dubai", true, true], ["Peter G.", "Chief Operating Officer", "Corniche Care Medical", "Healthcare", "Sharjah", true, false], ["Salma Y.", "COO", "Al Seef Kitchen Co.", "Hospitality", "Dubai", false, true], ["Imran Q.", "COO", "Corniche Exchange", "Financial services", "Abu Dhabi", true, false]] },
    related: ["operations-managers", "ceos", "cfos"],
    faqs: [
      { q: "COO or operations manager: who should I target?", a: "COOs sponsor company-wide change; operations managers run a site, team or process and buy the tools for it. Start with the COO for big rollouts and with operations managers for team-level tools." },
      { q: "Do smaller companies have COOs?", a: "Less often. At smaller firms the managing director or owner usually covers operations." },
      { q: "Can I search COOs by industry?", a: "Yes, with an exact industry and, if you like, an emirate." },
    ],
    final: { title: "Sell the fix to the person who owns the problem.", mark: "owns the problem.", line: "Find UAE COOs by industry and company size. Free to search." },
  },
  {
    key: "hr-directors", name: "HR Directors", titles: ["HR Director", "Head of HR", "Human Resources Director", "Head of People"], seniority: "Director / Head", mark: "one desk.",
    who: "HR directors own hiring, people operations and benefits. In the UAE that includes visas, onboarding and WPS payroll processes as well as culture and training.",
    owns: ["Recruitment and recruitment partners", "Benefits, insurance and payroll processes", "HR systems and training"],
    why: [["Recruitment budgets", "Agencies and job platforms are hired by HR."], ["HR software and benefits", "HRIS, payroll, insurance and wellbeing purchases sit here."], ["Training and development", "L&D providers sell to HR first."]],
    segments: ["hospitality", "healthcare", "construction", "consulting"],
    sample: { caption: "HR leaders at larger UAE employers", rows: [["Reem A.", "HR Director", "Coral Gate Hotels", "Hospitality", "Dubai", true, false], ["Joseph K.", "Head of HR", "Gulfstone Contracting", "Construction", "Abu Dhabi", true, true], ["Mariam S.", "Head of People", "Falconbyte Systems", "Technology", "Dubai", true, false], ["Anil V.", "Human Resources Director", "Corniche Care Medical", "Healthcare", "Sharjah", false, true]] },
    related: ["operations-managers", "cfos", "managing-directors"],
    faqs: [
      { q: "Which HR titles does this search cover?", a: "HR Director, Head of HR, Human Resources Director and Head of People. Add or swap titles to suit, up to five at once." },
      { q: "Can I find HR leaders at large employers only?", a: "Yes. Add a headcount range: large employers tend to have dedicated HR leadership." },
      { q: "Can I filter by the human resources function?", a: "Yes. Human resources is one of the 20 functions, so you can combine it with seniority instead of titles." },
    ],
    final: { title: "Every new hire starts with HR. So can you.", mark: "So can you.", line: "Find UAE HR directors and heads of people. Free to search." },
  },
  {
    key: "sales-directors", name: "Sales Directors", titles: ["Sales Director", "Head of Sales", "VP Sales"], seniority: "Director / Head / VP", mark: "hit the number.",
    who: "Sales directors own revenue targets and the team that delivers them. They buy what makes reps faster: data, CRM, training, enablement and outsourced lead generation.",
    owns: ["Revenue targets and pipeline", "Sales tools and data", "Sales hiring and training"],
    why: [["Tool buyers", "CRM, sales data, enablement and calling tools are theirs."], ["Fast decisions near quarter-end", "A clear way to hit the number gets attention."], ["They understand outreach", "Sales leaders respect a well-targeted, well-written pitch."]],
    segments: ["real-estate", "technology", "automotive", "finance"],
    sample: { caption: "Sales leaders at property, tech and automotive firms", rows: [["Mariam K.", "Sales Director", "Dune Harbour Homes", "Real estate", "Dubai", true, true], ["Chris H.", "Head of Sales", "Sandgrid IT Services", "Technology", "Dubai", true, false], ["Bilal Z.", "Sales Director", "Desert Line Motors", "Automotive", "Dubai", false, true], ["Ana R.", "VP Sales", "Dirhamly Pay", "Financial services", "Dubai", true, false]] },
    related: ["business-development-directors", "marketing-directors", "ceos"],
    faqs: [
      { q: "Does the search include VP and Head of Sales?", a: "Yes: Sales Director, Head of Sales and VP Sales. Add others like Sales Manager if you sell to smaller teams." },
      { q: "Can I separate sales leaders by company size?", a: "Yes. A size band or headcount range keeps you to teams big enough to need what you sell." },
      { q: "How is this different from business development directors?", a: "Sales directors own the revenue team and targets; BD directors focus on new markets and partnerships. They have separate pages." },
    ],
    final: { title: "Help them hit the number, and they'll reply.", mark: "they'll reply.", line: "Find UAE sales directors and heads of sales. Free to search." },
  },
  {
    key: "marketing-directors", name: "Marketing Directors", titles: ["Marketing Director", "Head of Marketing", "Marketing Manager"], seniority: "Director / Head / Manager", mark: "Meet them.",
    who: "Marketing directors and heads of marketing run campaigns, channels and the day-to-day budget. At most mid-size UAE companies they're the most senior marketer, and they hire agencies and buy tools directly.",
    owns: ["Campaigns and channel budgets", "Agencies, freelancers and production", "Marketing tools and events"],
    why: [["Hands-on budget holders", "They spend the budget, week to week."], ["Hire agencies directly", "No board approval needed for most agency and tool decisions."], ["Many companies, one marketer", "At mid-size firms, this is the person."]],
    segments: ["real-estate", "hospitality", "retail", "education"],
    sample: { caption: "Marketing leads at hospitality, retail and property companies", rows: [["Dana T.", "Head of Marketing", "Al Seef Kitchen Co.", "Hospitality", "Dubai", true, false], ["Rohit B.", "Marketing Director", "Marsa Key Realty", "Real estate", "Dubai", true, true], ["Sofia L.", "Marketing Manager", "Souk Lane Home", "Retail", "Dubai", false, true], ["Omar H.", "Head of Marketing", "Crescent Hills School", "Education", "Sharjah", true, false]] },
    related: ["cmos", "sales-directors", "business-development-directors"],
    faqs: [
      { q: "Marketing director or CMO: who should I target?", a: "Marketing directors run campaigns and the day-to-day budget; CMOs set strategy at board level. Most mid-size companies have a marketing director but no CMO." },
      { q: "Can I find marketing leads at companies without a website?", a: "Search companies by \"doesn't have\" a website, then open them to see their people." },
      { q: "Can I combine marketing titles with an emirate?", a: "Yes. Type the emirate or area as a location." },
    ],
    final: { title: "The budget is real. So is the person spending it.", mark: "spending it.", line: "Find UAE marketing directors and heads of marketing. Free to search." },
  },
  {
    key: "procurement-managers", name: "Procurement Managers", titles: ["Procurement Manager", "Head of Procurement", "Purchasing Manager"], seniority: "Manager / Head", mark: "the approved vendor list.",
    who: "Procurement managers run supplier selection, vendor registration and purchasing. In contracting, healthcare and hospitality, nothing gets bought without them.",
    owns: ["Vendor registration and approved lists", "Tenders, quotes and negotiations", "Purchasing of goods and services"],
    why: [["Gatekeepers to the vendor list", "Get registered and you're in the running for every order."], ["Repeat buying", "Procurement buys the same things again and again; be the default supplier."], ["Structured processes", "They want clear specs, prices and documentation, and reward suppliers who make it easy."]],
    segments: ["construction", "healthcare", "hospitality", "manufacturing"],
    sample: { caption: "Procurement leads at construction and healthcare companies", rows: [["Rashid M.", "Head of Procurement", "Gulfstone Contracting", "Construction", "Abu Dhabi", true, true], ["Anita P.", "Procurement Manager", "Masdar Line Fit-Out", "Construction", "Abu Dhabi", true, false], ["George T.", "Purchasing Manager", "Coral Gate Hotels", "Hospitality", "Dubai", false, true], ["Zainab F.", "Procurement Manager", "Corniche Care Medical", "Healthcare", "Sharjah", true, false]] },
    related: ["operations-managers", "cfos", "managing-directors"],
    faqs: [
      { q: "Can I search procurement by function instead of title?", a: "Yes. Procurement is one of the 20 functions; combine it with a seniority level to catch titles you didn't think of." },
      { q: "Do you include tender information?", a: "No. UAEGTM covers companies and people, not tenders." },
      { q: "Which industries rely most on procurement teams?", a: "Construction, healthcare, hospitality and manufacturing, plus most large companies in any sector." },
    ],
    final: { title: "Be on the list before the next order.", mark: "the next order.", line: "Find UAE procurement and purchasing managers. Free to search." },
  },
  {
    key: "business-development-directors", name: "Business Development Directors", titles: ["Business Development Director", "Head of Business Development", "Business Development Manager"], seniority: "Director / Head / Manager", mark: "paid to find them.",
    who: "Business development leaders find new markets, partners and channels. Their job is to say yes to the right partnership, which makes them unusually open to a good proposal.",
    owns: ["Partnerships and alliances", "New market and channel entry", "Strategic accounts"],
    why: [["Partnership-minded", "They're measured on the deals and alliances they create."], ["Open to new conversations", "Finding opportunities is literally the job."], ["Gateways to the company", "BD leaders can introduce you to sales, product and leadership."]],
    segments: ["consulting", "technology", "logistics", "finance"],
    sample: { caption: "BD leaders at consultancies, tech and logistics firms", rows: [["Yasmin O.", "Head of Business Development", "Meridian Gulf Advisory", "Consulting", "Dubai", true, false], ["Luke P.", "Business Development Director", "Sandgrid IT Services", "Technology", "Dubai", true, true], ["Fahad S.", "Business Development Manager", "Qasr Cargo Services", "Logistics", "Abu Dhabi", false, true], ["Irina V.", "Business Development Director", "Gulf Crescent Capital", "Financial services", "Abu Dhabi", true, false]] },
    related: ["sales-directors", "founders", "ceos"],
    faqs: [
      { q: "BD director or sales director?", a: "BD focuses on new partners and markets; sales owns the revenue team and targets. Pitch partnerships and co-selling to BD, and sales tools to sales." },
      { q: "Can I search by the business development function?", a: "Yes. Business development is one of the 20 functions." },
      { q: "Can I find BD leaders at companies of a certain size?", a: "Yes. Add a size band or headcount range." },
    ],
    final: { title: "Propose the partnership they're looking for.", mark: "they're looking for.", line: "Find UAE business development leaders. Free to search." },
  },
  {
    key: "operations-managers", name: "Operations Managers", titles: ["Operations Manager", "Head of Operations", "Operations Director"], seniority: "Manager / Head / Director", mark: "the floor,",
    who: "Operations managers run a site, a fleet, a warehouse or a process, and buy the tools, services and supplies that keep it moving. They feel the problem first and choose the fix.",
    owns: ["Daily operations of a site, team or process", "Equipment, maintenance and service suppliers", "Scheduling, logistics and team tools"],
    why: [["They feel the pain first", "Downtime, delays and waste land on their desk."], ["Hands-on buyers", "Many operational purchases are theirs to choose."], ["Proof by pilot", "A trial on one site can grow into a company-wide deal."]],
    segments: ["logistics", "manufacturing", "hospitality", "construction"],
    sample: { caption: "Operations leads at logistics, manufacturing and hospitality firms", rows: [["Abdullah N.", "Operations Manager", "Sandline Couriers", "Logistics", "Dubai", true, true], ["Kevin M.", "Head of Operations", "Ajman Polypack", "Manufacturing", "Ajman", true, false], ["Huda R.", "Operations Director", "Coral Gate Hotels", "Hospitality", "Dubai", false, true], ["Sunil G.", "Operations Manager", "Reem Isle Builders", "Construction", "Abu Dhabi", true, false]] },
    related: ["coos", "procurement-managers", "it-directors"],
    faqs: [
      { q: "Operations manager or COO?", a: "Operations managers run a site, team or process and choose the tools for it; COOs sponsor company-wide change. Start low for team tools, high for big rollouts." },
      { q: "Can I find operations managers at a specific site or area?", a: "Type an emirate or area as a location; people are searched by where they're based." },
      { q: "Can I search the operations function instead?", a: "Yes. Operations is one of the 20 functions." },
    ],
    final: { title: "Fix one site's problem. Win the rest.", mark: "Win the rest.", line: "Find UAE operations managers and directors. Free to search." },
  },
  {
    key: "it-directors", name: "IT Directors", titles: ["IT Director", "Head of IT", "IT Manager"], seniority: "Director / Head / Manager", mark: "one budget holder.",
    who: "IT directors run infrastructure, security, devices and business systems for the whole company. Unlike CTOs, they look inward: keeping every team running, secure and licensed.",
    owns: ["Infrastructure, cloud and networks", "Cybersecurity and compliance", "Software licences, devices and support"],
    why: [["Every company has one", "Outside tech firms, IT leaders own all technology buying."], ["Recurring needs", "Licences, devices, security and support renew every year."], ["Stack-aware pitches", "Filter by the technologies their company uses and open with that."]],
    segments: ["education", "healthcare", "finance", "manufacturing"],
    sample: { caption: "IT leaders at schools, hospitals and banks", rows: [["Faris A.", "IT Director", "Al Qasimia Learning Group", "Education", "Sharjah", true, false], ["Melissa T.", "Head of IT", "Corniche Care Medical", "Healthcare", "Sharjah", true, true], ["Naveen K.", "IT Manager", "Hajar Steelworks", "Manufacturing", "Ras Al Khaimah", false, true], ["Omar S.", "IT Director", "Corniche Exchange", "Financial services", "Abu Dhabi", true, false]] },
    related: ["ctos", "operations-managers", "cfos"],
    faqs: [
      { q: "IT director or CTO?", a: "IT directors run internal systems, security and devices; CTOs own the product and engineering. Sell infrastructure, security and licensing to IT." },
      { q: "Can I find IT leaders whose company uses a certain tool?", a: "Yes. Add a technology name and the search returns people whose employer lists it." },
      { q: "Can I search the IT function instead of titles?", a: "Yes. Information technology is one of the 20 functions." },
    ],
    final: { title: "Keep their systems running, and they'll keep you.", mark: "they'll keep you.", line: "Find UAE IT directors and heads of IT. Free to search." },
  },
];

export const professionalFor = (key: string) => PROFESSIONAL_CONTENT.find((p) => p.key === key)!;
