/**
 * Hero product previews for the product landing pages (C-108, refined C-109). Each page shows the part of the
 * real search screen it sells, with the app's own column, filter and label names (b2b-search.tsx,
 * local-search.tsx, profile-parts.tsx, src/lib/b2b/labels.ts). Records are fictional (made-up names, reserved
 * example domains) and never carry contact values: only whether one is on file. No counts of results.
 */
import type { HandleKey } from "@/components/search/handles";
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";

const label = (list: { id: string; label: string }[], id: string) => list.find((o) => o.id === id)!.label;
export const size = (id: string) => label(SIZE_BANDS, id);
export const seniority = (id: string) => label(SENIORITY, id);
export const fn = (id: string) => label(FUNCTIONS, id);

export type Facet = { title: string; options: [string, boolean][] };
export type CompanyRow = { name: string; industry: string; employees: number; size: string; hq: string; people: number; email: boolean; phone: boolean; handles: HandleKey[]; state?: "selected" | "hover" };

/** B2B: the prospecting screen. Record-type tabs, filter rail, applied chips, wide company table. */
export const B2B_PREVIEW = {
  tabs: ["Companies", "People", "Local businesses"],
  query: "Hotels and restaurants",
  chips: [{ label: "Industry", value: "Hospitality" }, { label: "Location", value: "Dubai" }, { label: "Has", value: "Website" }],
  facets: [
    { title: "Industry", options: [["Hospitality", true], ["Food and beverage", false], ["Real estate", false]] },
    { title: "Location", options: [["Dubai", true], ["Abu Dhabi", false], ["Sharjah", false], ["Ras Al Khaimah", false]] },
    { title: "Company size", options: [[size("51-200"), false], [size("201-500"), false]] },
  ] as Facet[],
  rows: [
    { name: "Coral Gate Hotels", industry: "Hospitality", employees: 180, size: "51-200", hq: "Dubai", people: 6, email: true, phone: true, handles: ["website", "linkedin"], state: "hover" },
    { name: "Al Seef Kitchen Co.", industry: "Hospitality", employees: 95, size: "51-200", hq: "Dubai", people: 3, email: false, phone: true, handles: ["website", "facebook"] },
    { name: "Dune Harbour Events", industry: "Hospitality", employees: 240, size: "201-500", hq: "Dubai", people: 4, email: true, phone: false, handles: ["website", "linkedin", "x"] },
    { name: "Palm Crest Suites", industry: "Hospitality", employees: 62, size: "51-200", hq: "Dubai", people: 2, email: true, phone: true, handles: ["website"] },
    { name: "Creekside Dining Group", industry: "Hospitality", employees: 310, size: "201-500", hq: "Dubai", people: 5, email: false, phone: true, handles: ["website", "linkedin"] },
  ] as CompanyRow[],
};

/** Companies: account research. A short list of accounts beside the open company profile. */
export const COMPANY_PREVIEW = {
  query: "Logistics",
  chips: [
    { label: "Location", value: "Dubai", exclude: false },
    { label: "Location", value: "Abu Dhabi", exclude: false },
    { label: "Industry", value: "Freight forwarding", exclude: true },
  ],
  list: [
    { name: "Qasr Cargo Services", line: `Logistics · ${size("51-200")} · Abu Dhabi`, state: "open" },
    { name: "Bluewater 3PL", line: `Logistics · ${size("51-200")} · Dubai`, state: "saved" },
    { name: "Mirdif Cold Chain", line: `Logistics · ${size("51-200")} · Dubai` },
    { name: "Sila Route Warehousing", line: `Logistics · ${size("201-500")} · Abu Dhabi` },
  ] as { name: string; line: string; state?: "open" | "saved" }[],
  profile: {
    name: "Qasr Cargo Services",
    domain: "qasrcargo.example",
    facts: [
      ["Industry", "Logistics"],
      ["Company size", size("51-200")],
      ["Employees", "120"],
      ["Founded", "2011"],
      ["Annual revenue", "Not on file"],
      ["Headquarters", "Abu Dhabi, United Arab Emirates"],
    ] as [string, string][],
    flags: ["website", "linkedin", "phone"],
    people: [
      { name: "Omar F.", title: "Head of Operations", seniority: seniority("head") },
      { name: "Leena J.", title: "Procurement Manager", seniority: seniority("manager") },
    ],
  },
};

export type LocalRow = { name: string; category: string; area: string; website: boolean; phone: boolean; handles: HandleKey[]; state?: "selected" };

/** Local businesses: emirate and its areas as the spine, channel has / doesn't-have chips, listing rows. */
export const LOCAL_PREVIEW = {
  query: "Dental clinic",
  emirate: "Sharjah",
  areas: [["Al Majaz", true], ["Al Nahda", true], ["Al Khan", true], ["Muwaileh", false], ["Al Qasimia", false], ["Al Taawun", false]] as [string, boolean][],
  chips: [
    { label: "Doesn't have", value: "Website", exclude: true },
    { label: "Has", value: "Instagram", exclude: false },
    { label: "Rating", value: "4.0+", exclude: false },
  ],
  rows: [
    { name: "Pearl Smile Dental", category: "Dental clinic", area: "Al Majaz", website: false, phone: true, handles: ["instagram", "whatsapp"], state: "selected" },
    { name: "Al Khan Family Dental", category: "Dental clinic", area: "Al Khan", website: false, phone: true, handles: ["instagram"] },
    { name: "Nahda Bright Smiles", category: "Dental clinic", area: "Al Nahda", website: false, phone: true, handles: ["instagram", "facebook"] },
    { name: "Majaz Orthodontic Studio", category: "Dental clinic", area: "Al Majaz", website: false, phone: false, handles: ["instagram", "tiktok"] },
  ] as LocalRow[],
};

export type PersonRow = { name: string; title: string; company: string; location: string; seniority: string; email: boolean; phone: boolean; linkedin: boolean; state?: "hover" | "selected" };

/** Decision-makers: typed exact titles and seniority / function facets beside a people table. */
export const PEOPLE_PREVIEW = {
  titles: ["Head of Procurement", "Procurement Director"],
  facets: [
    { title: "Seniority", options: [[seniority("head"), true], [seniority("director"), true], [seniority("c_suite"), false], [seniority("manager"), false]] },
    { title: "Job function", options: [[fn("procurement"), true], [fn("operations"), false], [fn("finance"), false]] },
  ] as Facet[],
  typed: [{ label: "Industry", value: "Construction" }, { label: "Location", value: "Abu Dhabi" }],
  rows: [
    { name: "Rashid M.", title: "Head of Procurement", company: "Gulfstone Contracting", location: "Abu Dhabi", seniority: seniority("head"), email: true, phone: true, linkedin: true, state: "hover" },
    { name: "Noura K.", title: "Head of Procurement", company: "Saadiyat Build Co.", location: "Abu Dhabi", seniority: seniority("head"), email: true, phone: false, linkedin: true, state: "selected" },
    { name: "Imran S.", title: "Procurement Director", company: "Delma Infrastructure", location: "Abu Dhabi", seniority: seniority("director"), email: false, phone: true, linkedin: true, state: "selected" },
    { name: "Hamad A.", title: "Procurement Director", company: "Yas Civil Works", location: "Abu Dhabi", seniority: seniority("director"), email: true, phone: false, linkedin: false },
  ] as PersonRow[],
};
