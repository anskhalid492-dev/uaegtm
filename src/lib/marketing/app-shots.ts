/**
 * The three search screens of the customer app, drawn for the website (C-111): Find companies, Find people and
 * Find local businesses, with the app's own toolbar, filter groups and columns (b2b-search.tsx,
 * local-search.tsx). Records are fictional (made-up names, reserved .example domains) and contact values are
 * never shown, only Reveal (on file) or a dash (not on file). No result counts or facet counts.
 */
import type { HandleKey } from "@/components/search/handles";

export type ShotKind = "companies" | "people" | "local";
export type ShotFacet = { title: string; open?: boolean; options?: [string, boolean][]; tokens?: string[]; searchable?: boolean };

export type CompanyShotRow = { name: string; domain: string; industry: string; employees: string; hq: string; flag: string; people: string; email: boolean; phone: boolean; handles: HandleKey[] };
export type PersonShotRow = { name: string; title: string; company: string; headcount: string; location: string; flag: string; email: boolean; phone: boolean; handles: HandleKey[] };
export type LocalShotRow = { name: string; category: string; emirate: string; website: string | null; email: boolean; phone: boolean; handles: HandleKey[]; rating: string | null; reviews: string | null };

export const SHOTS = {
  companies: {
    tab: "Companies",
    title: "Find companies",
    placeholder: "Search companies by name or domain",
    active: [] as string[],
    facets: [
      { title: "Industry", open: true, searchable: true, options: [["Logistics and supply chain", false], ["Real estate", false], ["Information technology", false], ["Management consulting", false], ["Banking", false]] },
      { title: "Company size", open: true, options: [["11-50 employees", false], ["51-200 employees", false], ["201-500 employees", false], ["501-1000 employees", false]] },
      { title: "HQ emirate" },
      { title: "HQ country" },
    ] as ShotFacet[],
    rows: [
      { name: "Qasr Cargo Services", domain: "qasrcargo.example", industry: "Logistics", employees: "120", hq: "Abu Dhabi", flag: "AE", people: "5", email: true, phone: true, handles: ["website", "linkedin"] },
      { name: "Bluewater 3PL", domain: "bluewater3pl.example", industry: "Logistics", employees: "88", hq: "Dubai", flag: "AE", people: "3", email: false, phone: true, handles: ["website", "linkedin", "facebook"] },
      { name: "Gulfstone Contracting", domain: "gulfstone.example", industry: "Construction", employees: "340", hq: "Abu Dhabi", flag: "AE", people: "6", email: true, phone: false, handles: ["website", "linkedin", "x"] },
      { name: "Coral Gate Hotels", domain: "coralgate.example", industry: "Hospitality", employees: "180", hq: "Dubai", flag: "AE", people: "4", email: false, phone: false, handles: ["website", "linkedin", "facebook", "x"] },
      { name: "Ledger Line Advisory", domain: "ledgerline.example", industry: "Consulting", employees: "42", hq: "Sharjah", flag: "AE", people: "2", email: true, phone: true, handles: ["website", "linkedin"] },
      { name: "Crescent Polymer Industries", domain: "crescentpolymer.example", industry: "Manufacturing", employees: "260", hq: "Ajman", flag: "AE", people: "3", email: false, phone: true, handles: ["website"] },
    ] as CompanyShotRow[],
  },
  people: {
    tab: "People",
    title: "Find people",
    placeholder: "Search people by name or job title",
    active: ["Job title: CEO"],
    facets: [
      { title: "Job titles", open: true, tokens: ["CEO"] },
      { title: "Seniority" },
      { title: "Job function" },
      { title: "Location" },
      { title: "Employer size" },
      { title: "Industry" },
      { title: "Technologies" },
      { title: "Email", open: true, options: [["Business email", false], ["Any email on file", false], ["Source reports email verified", false]] },
    ] as ShotFacet[],
    rows: [
      { name: "Adel H.", title: "Co-Founder & CEO", company: "Falcon Route Freight", headcount: "86", location: "Dubai", flag: "AE", email: true, phone: false, handles: ["linkedin"] },
      { name: "Huda R.", title: "Chief Executive Officer", company: "Coral Gate Hotels", headcount: "180", location: "Dubai", flag: "AE", email: true, phone: true, handles: ["linkedin"] },
      { name: "Karim T.", title: "CEO", company: "Ledger Line Advisory", headcount: "42", location: "Sharjah", flag: "AE", email: false, phone: false, handles: ["linkedin"] },
      { name: "Leena J.", title: "Founder & CEO", company: "Saffron Lane Foods", headcount: "64", location: "Abu Dhabi", flag: "AE", email: true, phone: false, handles: ["linkedin"] },
      { name: "Omar F.", title: "CEO", company: "Delma Infrastructure", headcount: "510", location: "Abu Dhabi", flag: "AE", email: true, phone: true, handles: ["linkedin"] },
      { name: "Sami D.", title: "Group CEO", company: "Crescent Polymer Industries", headcount: "260", location: "Ajman", flag: "AE", email: false, phone: true, handles: [] },
    ] as PersonShotRow[],
  },
  local: {
    tab: "Local businesses",
    title: "Find local businesses",
    placeholder: "Search businesses by name or category",
    active: ["Has: Email"],
    facets: [
      { title: "Category", open: true, searchable: true, options: [["Gyms and fitness centres", false], ["Sports clubs and facilities", false], ["Medical centres", false], ["Yoga", false], ["Personal training", false]] },
      { title: "Emirate", open: true, searchable: true, options: [["Dubai", false], ["Abu Dhabi", false], ["Sharjah", false], ["Ajman", false]] },
      { title: "Contact availability", open: true, options: [["Email", true], ["Phone", false], ["WhatsApp", false]] },
    ] as ShotFacet[],
    rows: [
      { name: "Atlas Boxing Club", category: "Boxing and martial arts", emirate: "Abu Dhabi", website: "atlasboxing.example", email: true, phone: true, handles: ["instagram", "facebook"], rating: "4.6", reviews: "736" },
      { name: "Peak Form Fitness", category: "Gyms and fitness centres", emirate: "Dubai", website: "peakform.example", email: true, phone: true, handles: ["linkedin"], rating: "4.1", reviews: "1,961" },
      { name: "Lotus Flow Yoga", category: "Yoga", emirate: "Ajman", website: null, email: true, phone: false, handles: ["whatsapp", "instagram"], rating: "5.0", reviews: "312" },
      { name: "Corniche Sports Club", category: "Sports clubs and facilities", emirate: "Abu Dhabi", website: "cornichesports.example", email: true, phone: true, handles: ["facebook", "x", "youtube"], rating: "4.5", reviews: "1,830" },
      { name: "Nahda Physio Centre", category: "Medical centres", emirate: "Sharjah", website: "nahdaphysio.example", email: true, phone: true, handles: [], rating: null, reviews: null },
      { name: "Marina Strength Lab", category: "Personal training", emirate: "Dubai", website: "marinastrength.example", email: true, phone: false, handles: ["instagram", "tiktok"], rating: "4.8", reviews: "958" },
    ] as LocalShotRow[],
  },
};
