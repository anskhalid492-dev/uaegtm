/**
 * Opportunity Finder marketing page (C-120, route /opportunity-finder). Explains the real Opportunity Finder
 * (/app/opportunities, C-92): the Local Business search with "has" and "doesn't have" filters on what is on file
 * for each business (website, email, phone, WhatsApp, social channels), plus emirate, area, category and
 * keywords. A business must have every "has" channel and none of the "doesn't have" ones. The app has no
 * reasons column and no score (founder, 2026-12-20): the page explains a match through those filters only.
 * Every business below is fictional, with reserved example domains and no contact values.
 */

export type Channel = "website" | "email" | "phone" | "whatsapp" | "instagram" | "facebook" | "tiktok" | "linkedin" | "x" | "youtube";
export const CHANNEL_LABEL: Record<Channel, string> = {
  website: "Website", email: "Email", phone: "Phone", whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn", x: "X", youtube: "YouTube",
};
/** Social channels the search knows (a subset of the app's list, enough for "no online presence"). */
export const SOCIAL: Channel[] = ["instagram", "facebook", "tiktok", "linkedin", "x", "youtube"];

export type OpportunityType = {
  key: string;
  name: string;
  line: string;
  has: Channel[];
  not: Channel[];
  note?: string;
  for: string[];
  /** Extra filters shown on the custom type only (keywords, emirate, area). */
  extra?: { q?: string; emirate?: string; emirateName?: string; area?: string };
};

export const TYPES: OpportunityType[] = [
  { key: "no-website", name: "No website listed", line: "Businesses with no website recorded in their listing.", has: [], not: ["website"], for: ["Web design agencies", "Website developers", "Digital consultants"] },
  { key: "social-no-website", name: "Social presence, no website", line: "Businesses with a social channel on file but no website recorded.", has: ["instagram"], not: ["website"], note: "Swap Instagram for Facebook, TikTok or another channel.", for: ["Web agencies", "Digital marketing agencies", "Brand consultants"] },
  { key: "website-no-email", name: "Website, no business email", line: "Businesses with a website recorded but no email on file.", has: ["website"], not: ["email"], for: ["Business email providers", "CRM consultants", "Sales enablement"] },
  { key: "reachable", name: "Reachable by phone", line: "Businesses with a phone number on file, ready for direct outreach.", has: ["phone"], not: [], note: "Run it again with WhatsApp in place of phone.", for: ["Local sales teams", "Business development agencies", "Direct outreach"] },
  { key: "no-online", name: "No online presence listed", line: "Businesses with no website and none of the social channels recorded.", has: [], not: ["website", ...SOCIAL], for: ["Digital transformation consultants", "Web agencies", "Local marketing providers"] },
  { key: "custom", name: "Custom opportunity", line: "Combine channels with a category, an emirate and an area for a sharper list.", has: ["phone"], not: ["website"], extra: { q: "salon", emirate: "AE-SH", emirateName: "Sharjah", area: "Al Nahda" }, for: ["Any service you sell locally"] },
];

/** The filters a type sets, worded as the app's chips. */
export function typeFilters(t: OpportunityType): string[] {
  return [
    ...(t.extra?.q ? [`Keywords: ${t.extra.q}`] : []),
    ...(t.extra?.emirateName ? [`Emirate: ${t.extra.emirateName}`] : []),
    ...(t.extra?.area ? [`Area: ${t.extra.area}`] : []),
    ...(t.has.length ? [`Has: ${t.has.map((c) => CHANNEL_LABEL[c]).join(", ")}`] : []),
    ...(t.not.length ? [`Doesn't have: ${t.not.map((c) => CHANNEL_LABEL[c]).join(", ")}`] : []),
  ];
}

/** The real Opportunity Finder with this type's filters (areas are picked in the app, by name). */
export function typeHref(app: string, t: OpportunityType, emirate?: string) {
  const q = new URLSearchParams();
  if (t.extra?.q) q.set("q", t.extra.q);
  if (emirate ?? t.extra?.emirate) q.set("emirate", (emirate ?? t.extra?.emirate)!);
  if (t.has.length) q.set("has", t.has.join(","));
  if (t.not.length) q.set("has_not", t.not.join(","));
  return `${app}/app/opportunities?${q}`;
}

export type DemoBusiness = { name: string; category: string; emirate: string; code: string; area: string; on: Channel[] };

/** Fictional businesses (demonstration data). */
export const DEMO: DemoBusiness[] = [
  { name: "Jasmine Lane Salon", category: "Beauty salon", emirate: "Sharjah", code: "AE-SH", area: "Al Nahda", on: ["phone", "instagram", "whatsapp"] },
  { name: "Saffron Corner Café", category: "Café", emirate: "Dubai", code: "AE-DU", area: "Al Barsha", on: ["phone", "instagram", "facebook"] },
  { name: "Harbour Point Garage", category: "Car repair", emirate: "Abu Dhabi", code: "AE-AZ", area: "Mussafah", on: ["phone"] },
  { name: "Palm Grove Dental", category: "Dental clinic", emirate: "Dubai", code: "AE-DU", area: "Jumeirah", on: ["website", "phone", "instagram"] },
  { name: "Golden Dune Bakery", category: "Bakery", emirate: "Ajman", code: "AE-AJ", area: "Al Nuaimiya", on: ["phone", "whatsapp"] },
  { name: "Coral Bay Fitness", category: "Gym", emirate: "Ras Al Khaimah", code: "AE-RK", area: "Al Nakheel", on: ["website", "phone", "instagram", "facebook"] },
  { name: "Wadi Stone Tailoring", category: "Tailor", emirate: "Fujairah", code: "AE-FU", area: "Dibba", on: [] },
  { name: "Lagoon View Florist", category: "Florist", emirate: "Umm Al Quwain", code: "AE-UQ", area: "Al Salamah", on: ["website", "phone", "email"] },
  { name: "Cedar Street Pharmacy", category: "Pharmacy", emirate: "Sharjah", code: "AE-SH", area: "Al Majaz", on: ["website", "phone"] },
  { name: "Falcon Ridge Laundry", category: "Laundry", emirate: "Dubai", code: "AE-DU", area: "Deira", on: ["phone", "tiktok"] },
  { name: "Oasis Kids Nursery", category: "Nursery", emirate: "Abu Dhabi", code: "AE-AZ", area: "Al Khalidiyah", on: ["website", "email", "phone", "instagram"] },
  { name: "Mirage Print House", category: "Printing", emirate: "Sharjah", code: "AE-SH", area: "Al Nahda", on: ["website", "instagram"] },
];

export const domainOf = (b: DemoBusiness) => `${b.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`;

export const matches = (b: DemoBusiness, t: OpportunityType) =>
  t.has.every((c) => b.on.includes(c)) && t.not.every((c) => !b.on.includes(c)) &&
  (!t.extra?.emirate || b.code === t.extra.emirate) && (!t.extra?.area || b.area === t.extra.area) && (!t.extra?.q || b.category.toLowerCase().includes(t.extra.q));

/** Why a business is in a search: the filters it satisfied, in the app's words. */
export const reasonFor = (t: OpportunityType) => [...t.has.map((c) => `${CHANNEL_LABEL[c]} on file`), ...(t.not.length > 2 ? ["No website or social channels on file"] : t.not.map((c) => `No ${CHANNEL_LABEL[c].toLowerCase()} on file`))];

/** Who looks for which gap: the seller, what they do with it, and the listing they look for (has / doesn't have). */
export const SCENARIOS: { who: string; what: string; has: Channel[]; not: Channel[] }[] = [
  { who: "A web agency", what: "Looks for businesses with no website recorded, then checks each one before writing a first line about building one.", has: [], not: ["website"] },
  { who: "An SEO agency", what: "Starts from businesses that already have a website on file, because a site is the thing they improve.", has: ["website"], not: [] },
  { who: "An email provider", what: "Searches for businesses with a website but no business email listed, and asks how they handle customer mail.", has: ["website"], not: ["email"] },
  { who: "A local sales team", what: "Keeps to businesses with a phone or WhatsApp on file in the areas their reps already cover.", has: ["phone", "whatsapp"], not: [] },
];

export const AUDIENCES: [string, string, string][] = [
  ["Web design and development agencies", "Find businesses without a website recorded and research which ones might want one built.", "no-website"],
  ["Digital marketing agencies", "Look for businesses whose online presence is incomplete: social without a site, or no channels at all.", "social-no-website"],
  ["SEO consultants", "Start from businesses that already have a website on file, in the categories and emirates you know.", "website-no-email"],
  ["CRM and sales consultants", "Build outreach lists around businesses with a phone or WhatsApp on file.", "reachable"],
  ["Local service providers", "Combine a category, an emirate and an area with the channels you need, and keep to the patch you serve.", "custom"],
];

export const STEPS: [string, string][] = [
  ["Choose an opportunity type", "Start from no website, website without email, social without a site, reachable by phone, no online presence, or build your own."],
  ["Pick emirates and categories", "Choose any of the seven emirates, narrow to areas inside them, and add a business category or keywords."],
  ["Review the matches", "Each result shows which channels are on file. Your filters are the only reason it is there. Open a business to check it before you reach out."],
  ["Save them to a prospect list", "Save the businesses that fit to a list your workspace shares, and come back to them when you're ready."],
];

export const WHY: [string, string][] = [
  ["Built for the UAE", "Seven emirates, areas inside them and local business categories, not a global list with a UAE filter."],
  ["Six ways to start", "Pick the gap you sell into, or combine channels into your own search."],
  ["Local business records", "The same local business data as the UAE Local Business Database, searched by what's on file."],
  ["You see why", "Each business is in your results because of filters you chose, shown on screen. No hidden scores."],
  ["Flexible geography", "One emirate, several, or a single area, combined with any channel filter."],
  ["Lists for your team", "Save businesses to shared lists and work through them together."],
  ["Free to search", "Search and preview without credits. You only pay for contact details you choose to reveal."],
];

export const FAQS: { q: string; a: string }[] = [
  { q: "What is Opportunity Finder?", a: "It is the UAEGTM local business search built around what is and isn't on file for each business: website, email, phone, WhatsApp and social channels. You choose the gap you're looking for, then narrow by emirate, area and category." },
  { q: "How does it identify opportunities?", a: "It doesn't judge or score businesses. You set filters such as \"has phone\" and \"doesn't have website\", and it lists the published businesses whose records match all of them. The filters on screen are the whole reason a business appears." },
  { q: "Does \"no website listed\" mean the business has no website?", a: "No. It means no website is recorded in the listing we hold. The business may have one we don't know about, so check before you pitch. The same goes for email and social channels." },
  { q: "Can I find businesses by emirate?", a: "Yes. Choose one or more of the seven emirates, and narrow further to areas inside them." },
  { q: "Can I filter by business category?", a: "Yes, by the business categories on file, and by keywords such as \"salon\" or \"clinic\", which match business names and category words." },
  { q: "Can I create custom opportunity searches?", a: "Yes. Combine any \"has\" and \"doesn't have\" channels with emirate, area, category and keywords. A business must have every \"has\" channel and none of the \"doesn't have\" ones." },
  { q: "Can I save matching businesses to a list?", a: "Yes. Select businesses and save them to a list your workspace can see." },
  { q: "Are contact details included?", a: "Results show which channels are on file, not the values themselves. Contact values stay hidden; where revealing is available, it follows the usual credit rules, with the cost shown before you confirm." },
  { q: "Does Opportunity Finder charge credits?", a: "Searching, previewing and saving to lists are free. Credits are used only for revealing contact details, and you see the cost first. Credits come in one-time packs with no subscription." },
  { q: "Can I export results?", a: "Yes. An export holds every field on file for each business. Email and phone are included by default and cost credits, with the total shown before you confirm; untick them to export the rest for free. Exporting opens when UAEGTM launches." },
];
