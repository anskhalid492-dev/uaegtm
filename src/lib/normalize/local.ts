// Local Business normalisation (Phase 3.1b): one staged record → a draft location with its contact
// points, social profiles, hours, categories, identifiers and attributes. Pure: reference data
// (places, category mappings) is passed in. Problems carry the field and a code, never the value
// (review items and reports must not hold personal values while L3 is open).

import { companyMatchKey, cleanText, contactEmail as cleanEmail, emirate as cleanEmirate, phone as cleanPhone, website as cleanWebsite } from "@/lib/imports/normalize";
import { matchPlace, type GeoIndex } from "@/lib/reference/geography";
import { normalizeName, normalizeTerm } from "@/lib/reference/normalize";
import type { CategoryIndex } from "@/lib/reference/taxonomy";
import { parseCombined, parsePerDay, WEEKDAYS, type DayHours } from "./hours";
import { RULESET_VERSION, type RuleId } from "./rules";
import { networkOf, social, whatsapp, type Social } from "./social";

export type BusinessStatus = "operational" | "temporarily_closed" | "permanently_closed" | "unknown";
export type LineType = "mobile" | "landline" | "toll_free" | "shared_cost" | "unknown";

export type ContactDraft =
  | { kind: "email"; value: string; emailDomain: string; fields: string[] }
  | { kind: "phone" | "whatsapp"; value: string; lineType: LineType; country: string; fields: string[] };

export type Problem = { field: string; code: string; rule: RuleId };
/** Which source field supplied an output field, under which rule. */
export type Origin = { field: string; from: string; rule: RuleId };

export type LocationDraft = {
  ruleVersion: number;
  name: string;
  nameNormalized: string;
  emirateCode: string | null;
  placeId: string | null;
  placeStatus: "matched" | "ambiguous" | "unknown" | "missing";
  address: string | null;
  street: string | null;
  lat: number | null;
  lng: number | null;
  businessStatus: BusinessStatus;
  /** Average rating 0–5 (one decimal) and number of reviews, as the source states them (C-09 cleared 2026-12-20). */
  rating: number | null;
  reviewsCount: number | null;
  description: string | null;
  website: string | null;
  domain: string | null;
  categories: { nodeId: string; isPrimary: boolean; sourceTerm: string }[];
  unmappedTerms: string[];
  contacts: ContactDraft[];
  socials: Social[];
  hours: DayHours[];
  externalIds: { system: string; value: string }[];
  attributes: { key: string; value: string; type: "text" | "number" | "boolean" }[];
  problems: Problem[];
  origins: Origin[];
};

export type NormalizeContext = {
  geo: GeoIndex;
  categories: CategoryIndex;
  /** Extra (unmapped) columns an admin chose to keep as attributes: header → attribute key. */
  attributeColumns?: Record<string, string>;
  /** A synthetic source: its fictional emails use reserved test domains on purpose (C-49, C-158). */
  synthetic?: boolean;
};

const EXTERNAL_IDS: Record<string, string> = { "business.place_id": "google_place_id", "business.cid": "google_cid", "business.kgmid": "google_kgmid" };
const SOCIAL_FIELDS = ["business.facebook_url", "business.instagram_url", "business.linkedin_url", "business.x_url", "business.youtube_url", "business.tiktok_url"];
const UAE = new Set(["united arab emirates", "uae", "u a e", "ae", "الإمارات", "الامارات", "الإمارات العربية المتحدة", "الامارات العربية المتحدة"]);

const str = (v: unknown): string | null => {
  if (typeof v === "string") return cleanText(v) || null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
};
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter((s): s is string => !!s) : str(v) ? str(v)!.split(/\s*[,;|]\s*/).filter(Boolean) : []);

/** UAE line type from the E.164 prefix; other countries are "unknown" (not looked up). */
export function lineType(e164: string): LineType {
  if (!e164.startsWith("+971")) return "unknown";
  const n = e164.slice(4);
  if (/^5[024568]\d{7}$/.test(n)) return "mobile";
  if (/^800\d+$/.test(n)) return "toll_free";
  if (/^600\d{6}$/.test(n)) return "shared_cost";
  if (/^[234679]\d{7}$/.test(n)) return "landline";
  return "unknown";
}
const countryOf = (e164: string) => (e164.startsWith("+971") ? "AE" : "other");

const STATUS: Record<string, BusinessStatus> = {
  operational: "operational",
  open: "operational",
  closed_temporarily: "temporarily_closed",
  temporarily_closed: "temporarily_closed",
  closed_permanently: "permanently_closed",
  permanently_closed: "permanently_closed",
};

export function normalizeLocal(fields: Record<string, unknown>, extra: Record<string, string> | null, ctx: NormalizeContext): LocationDraft {
  const problems: Problem[] = [];
  const origins: Origin[] = [];
  const problem = (field: string, code: string, rule: RuleId) => problems.push({ field, code, rule });
  const from = (field: string, src: string, rule: RuleId) => origins.push({ field, from: src, rule });

  // Name
  const name = str(fields["business.name"]) ?? "";
  if (name) from("name", "business.name", "name");
  if (/[A-Z]{2}/.test(name) && name === name.toUpperCase() && /[A-Z]/.test(name) && name.replace(/[^A-Za-z]/g, "").length > 3) problem("business.name", "upper_case_name", "name");

  // Emirate and place
  let emirateCode: string | null = null;
  const rawEmirate = str(fields["business.emirate"]);
  if (rawEmirate) {
    const e = /^AE-(AZ|DU|SH|AJ|UQ|RK|FU)$/.test(rawEmirate) ? { ok: true as const, value: rawEmirate } : cleanEmirate(rawEmirate);
    if (e.ok) {
      emirateCode = e.value;
      from("emirate_code", "business.emirate", "emirate");
    } else problem("business.emirate", "unknown_emirate", "emirate");
  }
  let placeId: string | null = null;
  let placeStatus: LocationDraft["placeStatus"] = "missing";
  for (const f of ["business.area", "business.city"]) {
    const v = str(fields[f]);
    if (!v) continue;
    const m = matchPlace(ctx.geo, v, emirateCode);
    if (m.status === "matched") {
      placeId = m.place.placeId;
      placeStatus = "matched";
      from("place_id", f, "place");
      break;
    }
    if (placeStatus !== "ambiguous") placeStatus = m.status;
  }
  if (placeStatus === "ambiguous" || placeStatus === "unknown") problem("business.area", `place_${placeStatus}`, "place");

  // Categories
  const terms = [...new Set([str(fields["business.category"]), str(fields["business.secondary_category"]), ...strs(fields["business.categories"])].filter((t): t is string => !!t))];
  const categories: LocationDraft["categories"] = [];
  const unmappedTerms: string[] = [];
  for (const t of terms) {
    const hit = ctx.categories.get(normalizeTerm(t));
    if (!hit) unmappedTerms.push(t);
    else if (hit.action === "map" && hit.nodeId && !categories.some((c) => c.nodeId === hit.nodeId)) categories.push({ nodeId: hit.nodeId, isPrimary: false, sourceTerm: t });
  }
  const main = str(fields["business.category"]);
  const primary = (main && categories.find((c) => c.sourceTerm === main)) ?? categories[0];
  if (primary) {
    primary.isPrimary = true;
    from("primary_category", primary.sourceTerm === main ? "business.category" : "business.categories", "category");
  }
  if (unmappedTerms.length) problem("business.category", "unmapped_category", "category");

  // Website, domain, and social profiles given as the website
  const socials: Social[] = [];
  const addSocial = (s: Social, src: string) => {
    if (!socials.some((x) => x.network === s.network && x.url === s.url)) {
      socials.push(s);
      from(`social.${s.network}`, src, "social");
    }
  };
  let website: string | null = null;
  let domain: string | null = null;
  const w = fields["business.website"];
  const wUrl = w && typeof w === "object" && "url" in (w as object) ? String((w as { url: unknown }).url) : str(w);
  if (wUrl) {
    const c = cleanWebsite(wUrl);
    if (!c.ok) problem("business.website", c.problem, "website");
    else if (networkOf(new URL(c.value.url).hostname)) {
      const s = social(c.value.url);
      if (s.ok) addSocial(s.value, "business.website");
      else problem("business.website", `social_${s.problem}`, "social");
    } else {
      website = c.value.url;
      domain = c.value.domain;
      from("website", "business.website", "website");
      from("domain", "business.website", "domain");
    }
  }
  const domainCol = str(fields["business.domain"])?.toLowerCase().replace(/^www\./, "") ?? null;
  if (domainCol && !domain) {
    const c = cleanWebsite(domainCol);
    if (c.ok && !networkOf(c.value.domain)) {
      domain = c.value.domain;
      from("domain", "business.domain", "domain");
    }
  } else if (domainCol && domain && domainCol !== domain) problem("business.domain", "domain_conflict", "domain");

  for (const f of SOCIAL_FIELDS) {
    const v = str(fields[f]);
    if (!v) continue;
    const s = social(v);
    if (s.ok) addSocial(s.value, f);
    else problem(f, `social_${s.problem}`, "social");
  }

  // Contact points
  const contacts: ContactDraft[] = [];
  const addContact = (c: ContactDraft, src: string) => {
    const same = contacts.find((x) => x.kind === c.kind && x.value === c.value);
    if (same) same.fields.push(src);
    else contacts.push(c);
  };
  for (const f of ["business.email", "business.email_2", "business.emails_all"]) {
    for (const v of strs(fields[f])) {
      const e = cleanEmail(v, { allowReserved: ctx.synthetic });
      if (e.ok) addContact({ kind: "email", value: e.value, emailDomain: e.value.split("@")[1], fields: [f] }, f);
      else problem(f, e.problem, "email");
    }
  }
  for (const f of ["business.phone", "business.phone_international"]) {
    const v = str(fields[f]);
    if (!v) continue;
    const p = cleanPhone(v);
    if (p.ok) addContact({ kind: "phone", value: p.value, lineType: lineType(p.value), country: countryOf(p.value), fields: [f] }, f);
    else problem(f, p.problem, "phone");
  }
  const wa = str(fields["business.whatsapp"]);
  if (wa) {
    const p = whatsapp(wa);
    if (p.ok) addContact({ kind: "whatsapp", value: p.value, lineType: lineType(p.value), country: countryOf(p.value), fields: ["business.whatsapp"] }, "business.whatsapp");
    else problem("business.whatsapp", `whatsapp_${p.problem}`, "whatsapp");
  }

  // Opening hours: per-day columns first, then the combined text
  const perDay: Partial<Record<(typeof WEEKDAYS)[number], string>> = {};
  for (const [h, v] of Object.entries(extra ?? {})) {
    const d = h.trim().toLowerCase();
    if ((WEEKDAYS as readonly string[]).includes(d) && typeof v === "string") perDay[d as (typeof WEEKDAYS)[number]] = v;
  }
  let hours: DayHours[] = [];
  if (Object.keys(perDay).length) {
    const r = parsePerDay(perDay);
    hours = r.hours;
    if (hours.length) from("hours", "Monday–Sunday", "hours");
    if (r.unreadable.length) problem("hours", "unreadable_days", "hours");
  } else {
    const h = str(fields["business.hours"]);
    if (h) {
      const r = parseCombined(h);
      hours = r.hours;
      if (hours.length) from("hours", "business.hours", "hours");
      if (r.unreadable.length) problem("business.hours", "unreadable_days", "hours");
    }
  }

  // Status, coordinates, address
  const st = str(fields["business.status"]);
  const businessStatus: BusinessStatus = st ? (STATUS[st.toLowerCase().replace(/[\s-]+/g, "_")] ?? "unknown") : "unknown";
  if (st) from("business_status", "business.status", "status");
  let lat = typeof fields["business.latitude"] === "number" ? (fields["business.latitude"] as number) : null;
  let lng = typeof fields["business.longitude"] === "number" ? (fields["business.longitude"] as number) : null;
  if ((lat === null) !== (lng === null)) {
    problem("business.latitude", "coordinate_pair_incomplete", "coordinates");
    lat = lng = null;
  } else if (lat !== null && lng !== null && !(lat >= 22 && lat <= 27 && lng >= 51 && lng <= 57)) {
    problem("business.latitude", "outside_uae", "coordinates");
    lat = lng = null;
  }
  if (lat !== null) from("coordinates", "business.latitude", "coordinates");
  const address = str(fields["business.address"]);
  const street = str(fields["business.street"]);
  if (address) from("address", "business.address", "address");
  const country = str(fields["business.country"]);
  if (country && !UAE.has(normalizeTerm(country)) && !UAE.has(country.toLowerCase())) problem("business.country", "country_not_uae", "address");

  // External identifiers
  const externalIds: LocationDraft["externalIds"] = [];
  for (const [f, system] of Object.entries(EXTERNAL_IDS)) {
    const v = str(fields[f]);
    if (!v) continue;
    if (/^[-+]?\d+(\.\d+)?e[-+]?\d+$/i.test(v)) {
      problem(f, "scientific_notation", "external_id"); // digits already lost in Excel: never stored
      continue;
    }
    externalIds.push({ system, value: v });
    from(`external_id.${system}`, f, "external_id");
  }

  // Attributes: only columns an admin chose
  const attributes: LocationDraft["attributes"] = [];
  for (const [header, key] of Object.entries(ctx.attributeColumns ?? {})) {
    const v = extra?.[header];
    const s = typeof v === "string" ? cleanText(v) : "";
    if (!s || /^has\b/i.test(header)) continue;
    const lower = s.toLowerCase();
    if (["true", "yes", "y", "false", "no", "n"].includes(lower)) attributes.push({ key, value: ["true", "yes", "y"].includes(lower) ? "true" : "false", type: "boolean" });
    else if (/^-?\d+(\.\d+)?$/.test(s)) attributes.push({ key, value: s, type: "number" });
    else attributes.push({ key, value: s.slice(0, 500), type: "text" });
    from(`attribute.${key}`, header, "attribute");
  }

  // Rating and review count: kept only when they are plain, plausible numbers (never guessed).
  const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && /^\s*\d+(\.\d+)?\s*$/.test(v) ? Number(v) : null);
  const r = num(fields["business.rating"]);
  const rating = r !== null && r >= 0 && r <= 5 ? Math.round(r * 10) / 10 : null;
  if (fields["business.rating"] != null && fields["business.rating"] !== "" && rating === null) problem("business.rating", "invalid_rating", "attribute");
  else if (rating !== null) from("rating", "business.rating", "attribute");
  const rc = num(fields["business.reviews_count"]);
  const reviewsCount = rc !== null && Number.isInteger(rc) && rc >= 0 ? rc : null;
  if (fields["business.reviews_count"] != null && fields["business.reviews_count"] !== "" && reviewsCount === null) problem("business.reviews_count", "invalid_reviews_count", "attribute");
  else if (reviewsCount !== null) from("reviews_count", "business.reviews_count", "attribute");

  return {
    ruleVersion: RULESET_VERSION,
    rating,
    reviewsCount,
    name,
    nameNormalized: name ? normalizeName(companyMatchKey(name)) : "",
    emirateCode,
    placeId,
    placeStatus,
    address,
    street,
    lat,
    lng,
    businessStatus,
    description: str(fields["business.description"]),
    website,
    domain,
    categories,
    unmappedTerms,
    contacts,
    socials,
    hours,
    externalIds,
    attributes,
    problems,
    origins,
  };
}
