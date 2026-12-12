// Field catalogue: the known fields an imported column can be mapped to, per product.
//
// This is a working list built from the founder's sample files, not the final
// database schema (that is designed after profiling, Phase 1B.4). It is versioned:
// saved mappings record CATALOG_VERSION, so later changes never silently
// reinterpret an old mapping. Columns that match nothing are kept as "extra
// fields", never dropped.

import type { Product } from "../data-sources/model";

export const CATALOG_VERSION = 1;

export type FieldKind = "text" | "email" | "phone" | "url" | "number" | "integer" | "date" | "list" | "boolean" | "coordinate";

export type CatalogField = {
  key: string;
  label: string;
  group: string;
  kind: FieldKind;
  /** Header spellings seen in real files (matched case- and punctuation-insensitively). */
  synonyms: string[];
};

const f = (key: string, label: string, group: string, kind: FieldKind, synonyms: string[]): CatalogField => ({ key, label, group, kind, synonyms });

const B2B: CatalogField[] = [
  f("person.first_name", "First name", "Person", "text", ["First Name", "Firstname", "Given Name"]),
  f("person.last_name", "Last name", "Person", "text", ["Last Name", "Lastname", "Surname", "Family Name"]),
  f("person.full_name", "Full name", "Person", "text", ["Name", "Full Name", "Contact Name", "Person Name"]),
  f("person.title", "Job title", "Person", "text", ["Title", "Job Title", "Designation", "Position"]),
  f("person.seniority", "Seniority", "Person", "text", ["Seniority", "Level"]),
  f("person.department", "Department", "Person", "text", ["Department", "Departments", "Function"]),
  f("person.email", "Email", "Person", "email", ["Email", "Email Address", "Work Email", "Business Email"]),
  f("person.email_status_source", "Email status (as given in the file)", "Person", "text", ["Email Status"]),
  f("person.phone", "Phone", "Person", "phone", ["Phone", "Mobile", "Mobile Phone", "Direct Phone", "Work Direct Phone", "Phone Number"]),
  f("person.linkedin_url", "LinkedIn profile", "Person", "url", ["Person Linkedin Url", "LinkedIn", "LinkedIn URL", "LinkedIn Profile", "Profile URL"]),
  f("person.city", "City", "Person", "text", ["City", "Person City"]),
  f("person.state", "State / region", "Person", "text", ["State", "Person State", "Region"]),
  f("person.country", "Country", "Person", "text", ["Country", "Person Country"]),
  f("company.name", "Company name", "Company", "text", ["Company", "Company Name", "Organization", "Organisation", "Account Name", "Employer"]),
  f("company.name_for_emails", "Company name for emails", "Company", "text", ["Company Name for Emails"]),
  f("company.website", "Website", "Company", "url", ["Website", "Company Website", "Website URL", "URL"]),
  f("company.domain", "Domain", "Company", "text", ["Domain", "Company Domain"]),
  f("company.linkedin_url", "Company LinkedIn", "Company", "url", ["Company Linkedin Url", "Company LinkedIn"]),
  f("company.facebook_url", "Facebook", "Company", "url", ["Facebook Url", "Facebook"]),
  f("company.twitter_url", "X / Twitter", "Company", "url", ["Twitter Url", "Twitter", "X"]),
  f("company.instagram_url", "Instagram", "Company", "url", ["Instagram Url", "Instagram"]),
  f("company.phone", "Company phone", "Company", "phone", ["Company Phone", "Corporate Phone", "Office Phone"]),
  f("company.address", "Address", "Company", "text", ["Company Address", "Address"]),
  f("company.city", "Company city", "Company", "text", ["Company City"]),
  f("company.state", "Company state / region", "Company", "text", ["Company State"]),
  f("company.country", "Company country", "Company", "text", ["Company Country"]),
  f("company.emirate", "Emirate", "Company", "text", ["Emirate", "Company Emirate"]),
  f("company.jurisdiction", "Jurisdiction / free zone", "Company", "text", ["Jurisdiction", "Free Zone", "Freezone", "Licensing Authority"]),
  f("company.license_number", "Trade licence number", "Company", "text", ["Trade License", "Trade Licence", "License Number", "Licence Number", "License No"]),
  f("company.trn", "TRN (VAT number)", "Company", "text", ["TRN", "VAT Number", "Tax Registration Number"]),
  f("company.employees", "Employees", "Company", "text", ["# Employees", "Employees", "Number of Employees", "Company Size", "Headcount", "Employee Count"]),
  f("company.industry", "Industry", "Company", "text", ["Industry", "Sector"]),
  f("company.keywords", "Keywords", "Company", "list", ["Keywords"]),
  f("company.description", "Description", "Company", "text", ["SEO Description", "Description", "Company Description", "About"]),
  f("company.technologies", "Technologies", "Company", "list", ["Technologies", "Tech Stack", "Technology"]),
  f("company.annual_revenue", "Annual revenue", "Company", "text", ["Annual Revenue", "Revenue"]),
  f("company.founded_year", "Founded year", "Company", "integer", ["Founded", "Founded Year", "Year Founded"]),
];

const LOCAL: CatalogField[] = [
  f("business.name", "Business name", "Business", "text", ["Name", "Business Name", "Company Name", "Title"]),
  f("business.category", "Main category", "Business", "text", ["Category", "Main Category", "Primary Category"]),
  f("business.secondary_category", "Second category", "Business", "text", ["Second Category", "Secondary Category"]),
  f("business.categories", "All categories", "Business", "list", ["All Categories", "Categories"]),
  f("business.description", "Description", "Business", "text", ["Meta Description", "Description", "About"]),
  f("business.status", "Business status", "Business", "text", ["Business Status", "Status"]),
  f("business.claimed", "Listing claimed", "Business", "boolean", ["Claimed", "Is Claimed"]),
  f("business.rating", "Average rating", "Business", "number", ["Average Rating", "Rating"]),
  f("business.reviews_count", "Reviews count", "Business", "integer", ["Reviews Count", "Reviews", "Review Count"]),
  f("business.hours", "Opening hours", "Business", "text", ["Hours", "Opening Hours", "Working Hours"]),
  f("business.place_id", "Google Place ID", "Identifiers", "text", ["Place ID", "Google Place ID"]),
  f("business.cid", "Google CID", "Identifiers", "text", ["CID"]),
  f("business.kgmid", "Google KG ID", "Identifiers", "text", ["KGMID"]),
  f("business.listing_url", "Listing URL", "Identifiers", "url", ["GMB URL", "Google Maps URL", "Maps URL", "Listing URL"]),
  f("business.phone", "Phone", "Contact", "phone", ["Phone", "Phone Number", "Telephone"]),
  f("business.phone_international", "International phone", "Contact", "phone", ["International Phone", "International Phone Number"]),
  f("business.phone_type", "Phone type", "Contact", "text", ["Phone Type"]),
  f("business.email", "Email", "Contact", "email", ["Email", "Email 1", "Email Address"]),
  f("business.email_2", "Second email", "Contact", "email", ["Email 2"]),
  f("business.emails_all", "All emails", "Contact", "list", ["All Emails", "Emails"]),
  f("business.website", "Website", "Contact", "url", ["Website", "Website URL", "URL"]),
  f("business.domain", "Domain", "Contact", "text", ["Domain"]),
  f("business.whatsapp", "WhatsApp", "Social", "url", ["WhatsApp", "Whatsapp URL"]),
  f("business.facebook_url", "Facebook", "Social", "url", ["Facebook", "Facebook URL"]),
  f("business.instagram_url", "Instagram", "Social", "url", ["Instagram", "Instagram URL"]),
  f("business.linkedin_url", "LinkedIn", "Social", "url", ["LinkedIn", "LinkedIn URL"]),
  f("business.x_url", "X / Twitter", "Social", "url", ["X", "Twitter", "X URL", "Twitter URL"]),
  f("business.youtube_url", "YouTube", "Social", "url", ["YouTube", "YouTube URL"]),
  f("business.tiktok_url", "TikTok", "Social", "url", ["TikTok", "TikTok URL"]),
  f("business.address", "Full address", "Location", "text", ["Full Address", "Address"]),
  f("business.street", "Street address", "Location", "text", ["Street Address", "Street"]),
  f("business.area", "Area / neighbourhood", "Location", "text", ["Neighborhood", "Neighbourhood", "Area", "Community", "District"]),
  f("business.city", "City", "Location", "text", ["Municipality", "City"]),
  f("business.emirate", "Emirate", "Location", "text", ["Emirate", "State"]),
  f("business.country", "Country", "Location", "text", ["Country"]),
  f("business.postal_code", "Postal code", "Location", "text", ["Postal Code", "Zip", "Zip Code", "PO Box"]),
  f("business.latitude", "Latitude", "Location", "coordinate", ["Latitude", "Lat"]),
  f("business.longitude", "Longitude", "Location", "coordinate", ["Longitude", "Lng", "Long", "Lon"]),
];

const CATALOG: Record<Product, CatalogField[]> = { b2b: B2B, local: LOCAL, creator: [] };

/** Creator Intelligence starts in Phase 5; its imports are not enabled yet. */
export const IMPORTABLE_PRODUCTS: readonly Product[] = ["b2b", "local"];

export function catalogFor(product: Product): CatalogField[] {
  return CATALOG[product];
}

export function findField(product: Product, key: string): CatalogField | undefined {
  return CATALOG[product].find((x) => x.key === key);
}

/** "Person Linkedin Url" → "personlinkedinurl"; "# Employees" → "employees". */
export const normalizeHeader = (h: string) =>
  h
    .normalize("NFKC")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\p{N}]+/gu, "");

const tokens = (h: string) =>
  new Set(
    h
      .normalize("NFKC")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean),
  );

export type Suggestion = { target: string; confidence: "high" | "medium" };

/**
 * Suggests a target for each header. Exact synonym matches are "high"; strong
 * word overlap is "medium". Each target is suggested for at most one column
 * (the strongest match, then the leftmost). Returns null where nothing fits.
 * With `filled` (non-empty values per column), a completely empty column never
 * takes a field, so a filled column with a matching name gets it instead.
 */
export function suggestMappings(product: Product, headers: string[], filled?: number[]): Array<Suggestion | null> {
  const fields = CATALOG[product];
  const candidates: Array<{ col: number; target: string; score: number }> = [];

  headers.forEach((h, col) => {
    const norm = normalizeHeader(h);
    if (!norm || filled?.[col] === 0) return;
    const ht = tokens(h);
    for (const field of fields) {
      let best = 0;
      for (const syn of field.synonyms) {
        if (normalizeHeader(syn) === norm) best = Math.max(best, 1);
        else {
          const st = tokens(syn);
          const inter = [...ht].filter((t) => st.has(t)).length;
          const jaccard = inter / new Set([...ht, ...st]).size;
          // Only multi-word overlaps count: a lone shared word ("name") is too weak.
          if (inter >= 2 && jaccard >= 0.6) best = Math.max(best, jaccard * 0.9);
        }
      }
      if (best > 0) candidates.push({ col, target: field.key, score: best });
    }
  });

  candidates.sort((a, b) => b.score - a.score || a.col - b.col);
  const out: Array<Suggestion | null> = headers.map(() => null);
  const usedTargets = new Set<string>();
  for (const c of candidates) {
    if (out[c.col] || usedTargets.has(c.target)) continue;
    out[c.col] = { target: c.target, confidence: c.score >= 1 ? "high" : "medium" };
    usedTargets.add(c.target);
  }
  return out;
}
