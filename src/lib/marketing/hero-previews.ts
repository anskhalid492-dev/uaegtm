/**
 * Hero product previews for the product landing pages (C-108). Each page shows the part of the real search
 * screen it sells, with the app's own column and filter names (b2b-search.tsx, local-search.tsx,
 * profile-parts.tsx). Records are fictional (made-up names, reserved example domains) and never carry contact
 * values: only whether one is on file. No counts.
 */
import type { HandleKey } from "@/components/search/handles";

export type CompanyRow = { name: string; industry: string; employees: string; hq: string; people: string; email: boolean; handles: HandleKey[]; picked?: boolean };

/** B2B: one search across the three record types; Companies tab open. */
export const B2B_PREVIEW = {
  query: "Hospitality",
  tabs: ["Companies", "People", "Local businesses"],
  filters: [
    { group: "Location", options: [["Dubai", true], ["Abu Dhabi", false], ["Sharjah", false]] },
    { group: "Industry", options: [["Hospitality", true], ["Food and beverage", false]] },
    { group: "Has", options: [["Website", true], ["LinkedIn", false], ["Phone", false]] },
  ] as { group: string; options: [string, boolean][] }[],
  rows: [
    { name: "Coral Gate Hotels", industry: "Hospitality", employees: "180", hq: "Dubai", people: "6", email: true, handles: ["website", "linkedin"] },
    { name: "Al Seef Kitchen Co.", industry: "Hospitality", employees: "95", hq: "Dubai", people: "3", email: false, handles: ["website", "facebook"] },
    { name: "Dune Harbour Events", industry: "Hospitality", employees: "140", hq: "Dubai", people: "4", email: true, handles: ["website", "linkedin", "x"] },
    { name: "Palm Crest Suites", industry: "Hospitality", employees: "62", hq: "Dubai", people: "2", email: true, handles: ["website"] },
  ] as CompanyRow[],
};

/** Companies: include and exclude chips across the top, a wide firmographic table, two rows picked. */
export const COMPANY_PREVIEW = {
  query: "Logistics",
  chips: [
    { label: "Location", value: "Dubai", exclude: false },
    { label: "Location", value: "Abu Dhabi", exclude: false },
    { label: "Size", value: "51–200", exclude: false },
    { label: "Industry", value: "Freight forwarding", exclude: true },
  ],
  rows: [
    { name: "Qasr Cargo Services", industry: "Logistics", employees: "120", hq: "Abu Dhabi", people: "5", email: true, handles: ["website", "linkedin"], picked: true },
    { name: "Bluewater 3PL", industry: "Logistics", employees: "88", hq: "Dubai", people: "3", email: true, handles: ["website"], picked: true },
    { name: "Mirdif Cold Chain", industry: "Logistics", employees: "64", hq: "Dubai", people: "2", email: false, handles: ["website", "linkedin"] },
    { name: "Sila Route Warehousing", industry: "Logistics", employees: "150", hq: "Abu Dhabi", people: "4", email: true, handles: ["linkedin"] },
  ] as CompanyRow[],
};

export type LocalRow = { name: string; category: string; area: string; website: boolean; email: boolean; phone: boolean; handles: HandleKey[] };

/** Local businesses: category and areas, the has / doesn't-have panel, business rows with presence marks. */
export const LOCAL_PREVIEW = {
  category: "Dental clinic",
  emirate: "Sharjah",
  areas: ["Al Majaz", "Al Nahda", "Al Khan"],
  has: ["Instagram"],
  hasNot: ["Website"],
  rating: "4.0+",
  rows: [
    { name: "Pearl Smile Dental", category: "Dental clinic", area: "Al Majaz", website: false, email: false, phone: true, handles: ["instagram", "whatsapp"] },
    { name: "Al Khan Family Dental", category: "Dental clinic", area: "Al Khan", website: false, email: true, phone: true, handles: ["instagram"] },
    { name: "Nahda Bright Smiles", category: "Dental clinic", area: "Al Nahda", website: false, email: false, phone: true, handles: ["instagram", "facebook"] },
  ] as LocalRow[],
};

/** Decision-makers: exact job titles, people rows, and the selected person with their company. */
export const PEOPLE_PREVIEW = {
  titles: ["Head of Procurement", "Procurement Director"],
  chips: [{ label: "Industry", value: "Construction" }, { label: "Location", value: "Abu Dhabi" }],
  rows: [
    { name: "Rashid M.", title: "Head of Procurement", company: "Gulfstone Contracting", picked: true },
    { name: "Noura K.", title: "Head of Procurement", company: "Saadiyat Build Co." },
    { name: "Imran S.", title: "Procurement Director", company: "Delma Infrastructure" },
  ],
  person: {
    name: "Rashid M.",
    title: "Head of Procurement",
    seniority: "Head",
    fn: "Procurement",
    location: "Abu Dhabi",
    company: { name: "Gulfstone Contracting", industry: "Construction", size: "201–500", hq: "Abu Dhabi", domain: "gulfstone.example" },
    fields: [["Work email", true], ["Direct phone", true], ["LinkedIn", true]] as [string, boolean][],
  },
};
