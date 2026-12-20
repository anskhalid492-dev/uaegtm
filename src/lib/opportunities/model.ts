// Opportunity Finder (C-10, founder approval 2026-12-20). Pure rules, shared by the page and tests.
//
// It is the Local Business search with "doesn't have" filters, so it uses only facts UAEGTM has on
// file for a published business (the search index flags, category, emirate, area). No ratings, review
// counts, claimed-listing data, business size, location signals or contact values. Nothing is scored:
// each row shows WHY it matches, split into
//   - filter match: what the chosen opportunity asks for (e.g. no website on file),
//   - fact: what is on file,
//   - inference: a possible need, labelled as such (never presented as a fact),
// plus two factual counts: Reachability (contact channels on file) and Listing completeness (listing
// details on file), with the contributing fields named.
//
// "Not on file" means UAEGTM has no record of it, not that the business doesn't have it. The UI says so.

import type { Flag } from "@/lib/search/local-index";

export const SOCIAL: Flag[] = ["instagram", "facebook", "tiktok", "x", "linkedin", "youtube", "snapchat", "pinterest"];

export type OpportunityId = "no_website" | "no_social" | "website_no_social" | "instagram_no_website" | "no_whatsapp" | "custom";

export type Opportunity = {
  id: OpportunityId;
  title: string;
  /** Who usually looks for this (plain words, no promise of results). */
  forWhom: string;
  has: Flag[];
  hasNot: Flag[];
  /** The possible need, shown as an inference. */
  inference: string | null;
};

export const OPPORTUNITIES: Opportunity[] = [
  { id: "no_website", title: "No website", forWhom: "Web design and development", has: ["phone"], hasNot: ["website"], inference: "May not have a website yet" },
  { id: "no_social", title: "No social media", forWhom: "Social media management", has: [], hasNot: SOCIAL, inference: "May not be active on social media" },
  { id: "website_no_social", title: "Website, no social media", forWhom: "Social media and content marketing", has: ["website"], hasNot: SOCIAL, inference: "Has a website but may not use social media" },
  { id: "instagram_no_website", title: "Instagram, no website", forWhom: "Websites and online ordering for social-first businesses", has: ["instagram"], hasNot: ["website"], inference: "Sells or promotes on Instagram but may not have a website" },
  { id: "no_whatsapp", title: "Phone, no WhatsApp", forWhom: "WhatsApp Business and customer messaging", has: ["phone"], hasNot: ["whatsapp"], inference: "May not take customer messages on WhatsApp" },
  { id: "custom", title: "Custom", forWhom: "Choose what a business has and doesn't have", has: [], hasNot: [], inference: null },
];

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Which opportunity the current filters are (anything else is Custom). */
export function opportunityOf(has: string[], hasNot: string[]): Opportunity {
  return OPPORTUNITIES.find((o) => o.id !== "custom" && same(o.has, has) && same(o.hasNot, hasNot)) ?? OPPORTUNITIES[OPPORTUNITIES.length - 1];
}

/** URL parameters for an opportunity, keeping every other filter (emirate, category, area, keywords). */
export function applyOpportunity(search: string, o: Opportunity): string {
  const p = new URLSearchParams(search);
  p.delete("cursor");
  if (o.id === "custom") return p.toString(); // Custom keeps whatever is chosen now
  for (const [k, v] of [["has", o.has], ["has_not", o.hasNot]] as const) {
    if (v.length) p.set(k, v.join(","));
    else p.delete(k);
  }
  return p.toString();
}

export const FLAG_LABEL: Record<Flag, string> = {
  website: "Website",
  email: "Email",
  phone: "Phone",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  x: "X",
  youtube: "YouTube",
  tiktok: "TikTok",
  pinterest: "Pinterest",
  snapchat: "Snapchat",
};

/** Ways to contact the business that are on file (values are never shown, only that they exist). */
export const CONTACT: Flag[] = ["phone", "email", "whatsapp", "telegram"];

export type Row = { flags: string[]; primaryNodeId: string | null; emirateCode: string | null; placeId: string | null };
export type Count = { on: string[]; off: string[] };

export function reachability(r: Row): Count {
  return { on: CONTACT.filter((f) => r.flags.includes(f)).map((f) => FLAG_LABEL[f]), off: CONTACT.filter((f) => !r.flags.includes(f)).map((f) => FLAG_LABEL[f]) };
}

/** Listing details on file: category, emirate, area, website, phone, and at least one social profile. */
export function completeness(r: Row): Count {
  const items: [string, boolean][] = [
    ["Category", !!r.primaryNodeId],
    ["Emirate", !!r.emirateCode],
    ["Area", !!r.placeId],
    ["Website", r.flags.includes("website")],
    ["Phone", r.flags.includes("phone")],
    ["A social profile", SOCIAL.some((s) => r.flags.includes(s))],
  ];
  return { on: items.filter(([, v]) => v).map(([k]) => k), off: items.filter(([, v]) => !v).map(([k]) => k) };
}

export type Reason = { kind: "match" | "fact" | "inference"; text: string };

/** Why this business is in the results, from the active filters and what's on file. */
export function reasons(r: Row, has: string[], hasNot: string[]): Reason[] {
  const out: Reason[] = [];
  const names = (fs: string[]) => fs.map((f) => FLAG_LABEL[f as Flag] ?? f);
  const socialAll = SOCIAL.every((s) => hasNot.includes(s));
  const notOnFile = socialAll ? [...names(hasNot.filter((f) => !SOCIAL.includes(f as Flag))), "any social profile"] : names(hasNot);
  if (notOnFile.length) out.push({ kind: "match", text: `Not on file: ${notOnFile.join(", ")}` });
  if (has.length) out.push({ kind: "match", text: `On file: ${names(has).join(", ")}` });
  const extra = r.flags.filter((f) => !has.includes(f) && !hasNot.includes(f));
  if (extra.length) out.push({ kind: "fact", text: `Also on file: ${names(extra).join(", ")}` });
  const o = opportunityOf(has, hasNot);
  if (o.inference) out.push({ kind: "inference", text: o.inference });
  return out;
}
