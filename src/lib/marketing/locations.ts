/**
 * Emirate landing pages (C-105, phase 4). Headline, tagline, body, SEO title and meta live in the content
 * inventory (same key). Each emirate is described by well-known, stable facts (its main business districts and
 * leading sectors), never statistics or our coverage. Area search works where a record has an area on file;
 * companies are filtered by head-office emirate. Samples are fictional and labelled.
 */
import type { Faq } from "@/components/marketing/kit";
import type { Channel } from "./industries";

export type LocationContent = {
  key: string;
  name: string;
  code: string;
  mark: string;
  overview: string[];
  /** Well-known business districts and areas, with what you find there. */
  areas: [string, string][];
  /** Industry keys (industries.ts) that matter most in this emirate. */
  sectors: string[];
  uses: [string, string][];
  sample: { caption: string; rows: [string, string, string, string, Channel[]][] };
  related: string[];
  faqs: Faq[];
  final: { title: string; mark: string; line: string };
};

const ch = (website: boolean, phone: boolean, social: boolean): Channel[] => [["Website", website], ["Phone", phone], ["Instagram", social]];

export const LOCATION_CONTENT: LocationContent[] = [
  {
    key: "dubai", name: "Dubai", code: "AE-DU", mark: "the ones you need.",
    overview: [
      "Dubai is the UAE's commercial centre: regional headquarters, trading houses, property, hospitality and finance, plus tens of free zones and a dense layer of small businesses on every street.",
      "That density is the problem. A useful Dubai list is narrowed by area, sector and size, or it's just noise.",
    ],
    areas: [["Business Bay and Downtown", "Corporate offices, property firms and professional services"], ["DIFC", "Banks, investment firms, law and advisory"], ["Dubai Marina and JLT", "SMEs, tech, recruitment and trading companies"], ["Deira and Bur Dubai", "Trading houses, retail and long-established family businesses"], ["Al Quoz", "Workshops, warehouses, studios and light industry"], ["Jebel Ali", "Logistics, manufacturing and port-linked trade"]],
    sectors: ["real-estate", "hospitality", "finance", "technology"],
    uses: [["Area-by-area field sales", "Split Dubai into areas so each rep gets a territory that makes sense on a map."], ["Agencies chasing local SMEs", "Find well-rated businesses in one neighbourhood that have no website yet."], ["Enterprise sellers", "Shortlist head offices by sector and size, then reach the decision-makers inside."]],
    sample: { caption: "Dubai businesses across a few areas", rows: [["Marsa Key Realty", "Real estate", "Business Bay", "51–200", ch(true, true, true)], ["Saffron Lane Café", "Café", "Jumeirah", "11–50", ch(false, true, true)], ["Falcon Route Freight", "Logistics", "Jebel Ali", "51–200", ch(true, true, false)], ["Al Quoz Auto Care", "Garage", "Al Quoz", "11–50", ch(false, true, false)]] },
    related: ["abu-dhabi", "sharjah", "ajman"],
    faqs: [
      { q: "Can I search a single Dubai neighbourhood?", a: "Yes, for people and local businesses, by typing the area, like Business Bay or Al Quoz, where the record has one on file. Companies are filtered by head-office emirate." },
      { q: "Are free zone companies included?", a: "Companies are searchable by emirate and industry whatever their licence type. A dedicated free-zone filter isn't available yet." },
      { q: "Is Dubai too crowded to prospect well?", a: "Not if you narrow it. Combine area, industry, size and channels on file and a huge market becomes a list you can actually work." },
    ],
    final: { title: "Turn the busiest market into a short list.", mark: "a short list.", line: "Search Dubai by area, sector and size, free, and reach the people worth calling." },
  },
  {
    key: "abu-dhabi", name: "Abu Dhabi", code: "AE-AZ", mark: "buys at scale.",
    overview: [
      "Abu Dhabi is the capital: energy, government-linked companies, large holding groups and a growing finance centre on Al Maryah Island, alongside an industrial base in Mussafah and KEZAD.",
      "Deals tend to be larger and slower, with more stakeholders. Knowing the companies and the right titles inside them matters more here than volume.",
    ],
    areas: [["Al Maryah Island (ADGM)", "Banks, investment firms and financial services"], ["Downtown Abu Dhabi", "Corporate offices, government-linked companies and services"], ["Al Reem Island", "Offices, property and professional services"], ["Mussafah", "Industry, contracting, workshops and suppliers"], ["Khalifa City", "Schools, clinics and neighbourhood businesses"], ["Al Ain", "The emirate's second city, with education, healthcare and agriculture"]],
    sectors: ["construction", "finance", "healthcare", "education"],
    uses: [["Contractor and supplier sales", "Map Mussafah's contractors and suppliers and reach procurement."], ["Financial services", "Find firms around ADGM and reach operations, compliance and IT leads."], ["Healthcare and education suppliers", "List clinics and schools across Abu Dhabi and Al Ain."]],
    sample: { caption: "Abu Dhabi companies across the emirate", rows: [["Gulfstone Contracting", "Construction", "Mussafah", "201–500", ch(true, true, false)], ["Gulf Crescent Capital", "Financial services", "Al Maryah Island", "51–200", ch(true, true, false)], ["Qasr Cargo Services", "Logistics", "Mussafah", "51–200", ch(true, true, false)], ["Garden City Medical", "Clinic", "Al Ain", "11–50", ch(true, true, true)]] },
    related: ["dubai", "fujairah", "sharjah"],
    faqs: [
      { q: "Does Abu Dhabi include Al Ain?", a: "Yes. Al Ain is in the Abu Dhabi emirate; type it as a location to narrow people and local businesses to it." },
      { q: "Who decides at large Abu Dhabi companies?", a: "Usually several people: a business owner plus procurement, finance and IT. Search those titles and build a small map of each account." },
      { q: "Can I search ADGM firms?", a: "You can search financial firms in Abu Dhabi by industry and size. There's no dedicated free-zone filter yet." },
    ],
    final: { title: "Map the account before the meeting.", mark: "before the meeting.", line: "Find Abu Dhabi companies and their decision-makers, free, and reach the right ones." },
  },
  {
    key: "sharjah", name: "Sharjah", code: "AE-SH", mark: "Dubai lists forget.",
    overview: [
      "Sharjah combines a large industrial base with a big residential population, a strong education sector and a dense network of small businesses, often at lower operating costs than its neighbours.",
      "Many prospecting lists stop at Dubai. Sharjah's factories, clinics, schools and shops are a market in their own right.",
    ],
    areas: [["Sharjah Industrial Areas", "Manufacturing, workshops, warehouses and trading"], ["Al Nahda", "Residential, retail and clinics on the Dubai border"], ["Al Majaz", "Offices, restaurants and services by the waterfront"], ["Al Khan", "Residential towers, cafés and local businesses"], ["University City", "Universities, schools and education services"], ["Muwaileh", "Fast-growing residential and commercial district"]],
    sectors: ["manufacturing", "education", "healthcare", "retail"],
    uses: [["Industrial suppliers", "List manufacturers and workshops in the industrial areas and reach operations and procurement."], ["Education providers and suppliers", "Find schools and training centres and reach principals and operations heads."], ["Local-business agencies", "Find well-rated clinics and shops in Al Nahda or Al Majaz with no website."]],
    sample: { caption: "Sharjah businesses across several areas", rows: [["Coastal Block Industries", "Building products", "Industrial Area", "201–500", ch(false, true, false)], ["Pearl Smile Dental", "Dental clinic", "Al Majaz", "11–50", ch(false, true, true)], ["Crescent Hills School", "Private school", "Muwaileh", "201–500", ch(true, true, true)], ["Al Nahda Electronics", "Electronics", "Al Nahda", "11–50", ch(false, true, false)]] },
    related: ["dubai", "ajman", "umm-al-quwain"],
    faqs: [
      { q: "Can I search Sharjah's industrial areas?", a: "Yes, by typing the area as a location for people and local businesses, where it's on file." },
      { q: "Is Sharjah a good market for B2B?", a: "For manufacturing suppliers, education, healthcare and local-business services, yes: it's a large market that many competitors skip." },
      { q: "Can I search Sharjah and Dubai together?", a: "Yes. Include several emirates at once, or exclude the ones you don't cover." },
    ],
    final: { title: "The market next door is worth its own list.", mark: "its own list.", line: "Search Sharjah's factories, schools, clinics and shops, free." },
  },
  {
    key: "ajman", name: "Ajman", code: "AE-AJ", mark: "runs on small business.",
    overview: [
      "Ajman is the smallest emirate by area and one of the busiest for small and medium businesses: trading, light manufacturing, construction services, retail and a growing residential population.",
      "Most companies are owner-run, so the person you need is usually the owner or managing director.",
    ],
    areas: [["Al Jurf", "Industrial and commercial area with workshops and suppliers"], ["Ajman Industrial Areas", "Light manufacturing, warehouses and trading"], ["Al Nuaimiya", "Residential and retail, with clinics and services"], ["Al Rashidiya", "Residential district with local businesses"], ["Ajman Corniche", "Hotels, restaurants and leisure"]],
    sectors: ["manufacturing", "retail", "construction", "hospitality"],
    uses: [["SME software and services", "List owner-run businesses by category and reach the owner."], ["Suppliers to light industry", "Find manufacturers and workshops and reach the managing director."], ["Hospitality suppliers", "Find hotels and restaurants along the Corniche."]],
    sample: { caption: "Ajman businesses", rows: [["Ajman Polypack", "Plastics and packaging", "Industrial Area", "51–200", ch(true, true, false)], ["Corniche Garden Hotel", "Hotel", "Ajman Corniche", "51–200", ch(true, true, true)], ["Jurf Steel Fabrication", "Metals", "Al Jurf", "11–50", ch(false, true, false)], ["Nuaimiya Family Clinic", "Clinic", "Al Nuaimiya", "11–50", ch(true, true, false)]] },
    related: ["sharjah", "umm-al-quwain", "dubai"],
    faqs: [
      { q: "Who should I contact at an Ajman company?", a: "Usually the owner or managing director: most Ajman businesses are owner-run. Search those titles with Ajman as the location." },
      { q: "Can I find Ajman businesses without a website?", a: "Yes. Filter local businesses by \"doesn't have\" a website." },
      { q: "Can I combine Ajman with nearby emirates?", a: "Yes. Include Sharjah and Umm Al Quwain to cover the northern corridor in one list." },
    ],
    final: { title: "Small emirate. Lots of owners to talk to.", mark: "owners to talk to.", line: "Find Ajman's businesses and their owners, free." },
  },
  {
    key: "ras-al-khaimah", name: "Ras Al Khaimah", code: "AE-RK", mark: "room to grow.",
    overview: [
      "Ras Al Khaimah combines heavy industry, including ceramics, cement and building materials, with a growing tourism and hospitality sector along Al Marjan Island and Al Hamra.",
      "Industrial buyers and hospitality buyers have little in common, so RAK lists work best split by sector from the start.",
    ],
    areas: [["Al Hamra", "Resorts, residential communities and leisure"], ["Al Marjan Island", "Hotels and hospitality developments"], ["Al Nakheel", "The commercial centre: offices, retail and services"], ["Industrial areas (Al Ghail and others)", "Manufacturing and building materials"], ["Khuzam and Dafan Al Nakheel", "Local businesses and services"]],
    sectors: ["manufacturing", "hospitality", "construction", "logistics"],
    uses: [["Industrial equipment and materials", "List RAK manufacturers and reach operations and procurement."], ["Hospitality suppliers", "Find hotels and resorts on Al Marjan Island and in Al Hamra."], ["Construction suppliers", "Reach contractors working RAK's new developments."]],
    sample: { caption: "Ras Al Khaimah companies", rows: [["Hajar Steelworks", "Metals", "Industrial Area", "201–500", ch(true, true, false)], ["Marjan Bay Resort", "Hotel", "Al Marjan Island", "201–500", ch(true, true, true)], ["Jebel Clay Ceramics", "Building products", "Al Ghail", "201–500", ch(true, true, false)], ["Nakheel Trading Co.", "Trading", "Al Nakheel", "11–50", ch(false, true, false)]] },
    related: ["fujairah", "umm-al-quwain", "abu-dhabi"],
    faqs: [
      { q: "Can I separate RAK's industrial and hospitality businesses?", a: "Yes. Filter by industry, and for local businesses by category and area." },
      { q: "Who buys at a RAK manufacturer?", a: "Operations and plant managers for equipment, procurement for materials, the managing director at smaller firms." },
      { q: "Can I search Al Marjan Island specifically?", a: "Yes, for people and local businesses where the area is on file." },
    ],
    final: { title: "Two economies. Two very different lists.", mark: "very different lists.", line: "Search Ras Al Khaimah's industry and hospitality, free." },
  },
  {
    key: "fujairah", name: "Fujairah", code: "AE-FU", mark: "faces the other coast.",
    overview: [
      "Fujairah is the UAE's east coast emirate, home to one of the world's major bunkering and oil storage hubs, plus quarrying, shipping services and coastal tourism around Dibba.",
      "Its business community is smaller and more specialised. Port, marine and industrial suppliers have the most to gain here.",
    ],
    areas: [["Port of Fujairah", "Shipping, bunkering, storage and marine services"], ["Fujairah City", "Offices, retail and services"], ["Dibba", "Coastal tourism, diving and hospitality"], ["Industrial and quarrying areas", "Quarries, crushers and construction materials"]],
    sectors: ["logistics", "manufacturing", "hospitality", "construction"],
    uses: [["Marine and port suppliers", "List shipping and marine service companies and reach operations."], ["Quarrying and construction materials", "Find quarries and material suppliers and reach the owner or managing director."], ["Tourism and hospitality", "Find resorts and dive centres along the coast."]],
    sample: { caption: "Fujairah companies", rows: [["East Gate Marine Services", "Marine services", "Port area", "51–200", ch(true, true, false)], ["Fujairah Drive Rentals", "Car rental", "Fujairah City", "11–50", ch(true, true, false)], ["Hajar Rock Quarries", "Quarrying", "Industrial area", "51–200", ch(false, true, false)], ["Dibba Reef Divers", "Leisure", "Dibba", "11–50", ch(true, true, true)]] },
    related: ["ras-al-khaimah", "abu-dhabi", "sharjah"],
    faqs: [
      { q: "Can I find shipping and marine companies in Fujairah?", a: "Yes. Search companies by industry with Fujairah as the emirate, and people by titles like Operations Manager." },
      { q: "Is Fujairah too small to prospect?", a: "It's specialised rather than small: if you sell to marine, port, quarrying or coastal hospitality businesses, it's one of the most relevant emirates." },
      { q: "Does Dibba count as Fujairah?", a: "Dibba is split between Fujairah, Sharjah and Oman. Search by the area name for local businesses where it's on file." },
    ],
    final: { title: "The east coast deserves its own pitch.", mark: "its own pitch.", line: "Find Fujairah's port, industrial and coastal businesses, free." },
  },
  {
    key: "umm-al-quwain", name: "Umm Al Quwain", code: "AE-UQ", mark: "is still underserved.",
    overview: [
      "Umm Al Quwain is the least populated emirate, with a quieter economy built on small businesses, light industry, fishing heritage and leisure along its lagoons.",
      "Few sales teams look here, which is exactly why a well-targeted message can stand out.",
    ],
    areas: [["UAQ Old Town and Al Salamah", "Local retail, services and government-linked offices"], ["Umm Al Thuoob industrial area", "Light industry and workshops"], ["Al Raas and the lagoon", "Leisure, marine activities and hospitality"], ["Al Rafaah", "Residential district with local businesses"]],
    sectors: ["manufacturing", "retail", "hospitality", "automotive"],
    uses: [["Northern-corridor field sales", "Add UAQ to Sharjah and Ajman routes and cover the whole corridor."], ["Local-business services", "Find owner-run shops and services and reach the owner."], ["Light-industry suppliers", "List workshops and small manufacturers."]],
    sample: { caption: "Umm Al Quwain businesses", rows: [["Lagoon Point Marine", "Leisure", "Al Raas", "11–50", ch(true, true, true)], ["Thuoob Engineering Works", "Workshop", "Industrial area", "11–50", ch(false, true, false)], ["Salamah Home Centre", "Retail", "Al Salamah", "11–50", ch(false, true, false)], ["UAQ Tyre & Service", "Garage", "Al Rafaah", "11–50", ch(false, true, false)]] },
    related: ["ajman", "sharjah", "ras-al-khaimah"],
    faqs: [
      { q: "Is UAQ worth including?", a: "If you sell to small businesses or light industry, yes, especially combined with Ajman and Sharjah on the same route." },
      { q: "Can I search UAQ alongside other emirates?", a: "Yes. Include any combination of the seven emirates in one search." },
      { q: "How do I reach UAQ business owners?", a: "Search the Owner or Managing Director title with Umm Al Quwain as the location." },
    ],
    final: { title: "Where fewer pitches land, yours gets read.", mark: "yours gets read.", line: "Find Umm Al Quwain's businesses and owners, free." },
  },
];

export const locationFor = (key: string) => LOCATION_CONTENT.find((l) => l.key === key)!;
