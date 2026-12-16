// B2B normalisation (Phase 3.3, C-54): one staged row (a person and their company) → a contact draft and
// a company draft. Pure: reference data comes in through the context. Original values are kept as given;
// normalised and derived values sit beside them, and every derived value says how it was obtained
// ("source" = the file said so, "rule" = derived by a published rule). Nothing is guessed: a value the
// rules can't read stays empty. Problems carry the field and a code, never the value (L3).

import { cleanText, companyMatchKey, emirate as cleanEmirate } from "@/lib/imports/normalize";
import { matchPlace, type GeoIndex } from "@/lib/reference/geography";
import { normalizeName, normalizeTerm } from "@/lib/reference/normalize";
import type { CategoryIndex } from "@/lib/reference/taxonomy";
import { lineType, type LineType, type Problem } from "./local";
import { RULESET_VERSION, type RuleId } from "./rules";
import { social, type Social } from "./social";

export type Method = "source" | "rule";
/** What a contact value is for its owner (identity contact_links.role, C-54). */
export type B2BRole = "work_email" | "generic_email" | "personal" | "direct_phone" | "switchboard";
export type B2BContactPoint =
  | { kind: "email"; value: string; emailDomain: string; owner: "contact" | "company"; role: B2BRole; field: string }
  | { kind: "phone"; value: string; lineType: LineType; country: string; owner: "contact" | "company"; role: B2BRole; field: string };
export type Tag = { kind: "keyword" | "technology"; name: string; label: string };

export type CompanyDraft = {
  name: string;
  nameNormalized: string;
  altName: string | null;
  domain: string | null;
  linkedinSlug: string | null;
  website: string | null;
  industry: string | null;
  industryCode: string | null;
  employees: number | null;
  sizeBand: string | null;
  annualRevenue: number | null;
  foundedYear: number | null;
  hqCountry: string | null;
  hqEmirate: string | null;
  hqPlaceId: string | null;
  hqCity: string | null;
  hqAddress: string | null;
  description: string | null;
  socials: Social[];
  tags: Tag[];
};

export type ContactDraftB2B = {
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  nameNormalized: string;
  linkedinSlug: string | null;
  title: string | null;
  titleNormalized: string | null;
  seniority: string | null;
  seniorityMethod: Method | null;
  function: string | null;
  functionMethod: Method | null;
  department: string | null;
  departmentMethod: Method | null;
  country: string | null;
  emirate: string | null;
  placeId: string | null;
  city: string | null;
  emailStatusSource: string | null;
};

export type B2BDraft = {
  ruleVersion: number;
  contact: ContactDraftB2B | null;
  company: CompanyDraft | null;
  points: B2BContactPoint[];
  problems: Problem[];
};

export type B2BContext = { geo: GeoIndex; categories: CategoryIndex; year?: number };

// ---------- rules ----------

export const SENIORITIES = ["owner", "founder", "c_suite", "partner", "vp", "head", "director", "manager", "senior", "entry", "intern"] as const;
const SENIORITY_ALIASES: Record<string, string> = { "c suite": "c_suite", cxo: "c_suite", csuite: "c_suite", "vice president": "vp", junior: "entry", trainee: "intern" };

/** Seniority from the title. Order matters ("Founder & CEO" is founder); no match = unknown, never a default. */
const SENIORITY_RULES: [RegExp, string][] = [
  [/\b(intern|internship|trainee)\b/, "intern"],
  [/\b(co ?founder|founder)\b/, "founder"],
  [/\b(owner|proprietor)\b/, "owner"],
  [/\b(chief|ceo|cfo|cto|coo|cmo|cio|ciso|chro|cco|cpo|cro|managing director)\b|^president\b/, "c_suite"],
  [/\b(vp|svp|evp|avp|vice president)\b/, "vp"],
  [/\bpartner\b(?! (manager|management|relations|executive|success|marketing|programs?|development|account))/, "partner"],
  [/\bhead\b/, "head"],
  [/\b(director|general manager)\b/, "director"],
  [/\b(manager|mgr|supervisor|team lead|team leader)\b/, "manager"],
  [/\b(senior|sr|principal|lead)\b/, "senior"],
  [/\b(junior|jr|assistant|graduate)\b/, "entry"],
];

export const FUNCTIONS = ["executive", "sales", "marketing", "business_development", "finance", "human_resources", "operations", "information_technology", "engineering", "product", "design", "legal", "customer_service", "procurement", "consulting", "education", "medical", "administrative", "real_estate", "media"] as const;
/** Job function from the title; first match wins. No match = unknown. */
const FUNCTION_RULES: [RegExp, string][] = [
  [/\b(business development|bd|partnerships?|alliances)\b/, "business_development"],
  [/\b(sales|account executive|account manager|key account|commercial)\b/, "sales"],
  [/\b(marketing|brand|growth|seo|content|digital|communications?|pr|public relations|social media)\b/, "marketing"],
  [/\b(finance|financial|accounting|accountant|accounts|treasury|audit|auditor|tax|cfo|controller|investment)\b/, "finance"],
  [/\b(hr|human resources?|people|talent|recruit(er|ment|ing)?|chro|payroll)\b/, "human_resources"],
  [/\b(it|information technology|infrastructure|network|security|cyber|ciso|cio|systems? administrator|helpdesk)\b/, "information_technology"],
  [/\b(software|developer|engineering|engineer|cto|devops|data scientist|data|architect)\b/, "engineering"],
  [/\b(product|cpo)\b/, "product"],
  [/\b(design|designer|ux|ui|creative)\b/, "design"],
  [/\b(legal|counsel|lawyer|attorney|compliance|paralegal)\b/, "legal"],
  [/\b(customer|client|support|service|success)\b/, "customer_service"],
  [/\b(procurement|purchasing|buyer|sourcing|supply chain)\b/, "procurement"],
  [/\b(consultant|consulting|advisor|adviser)\b/, "consulting"],
  [/\b(teacher|lecturer|professor|principal|education|academic)\b/, "education"],
  [/\b(doctor|physician|nurse|dentist|pharmacist|surgeon|clinical|medical)\b/, "medical"],
  [/\b(operations?|logistics|coo|facilities|production|plant)\b/, "operations"],
  [/\b(administrative|admin|secretary|receptionist|office manager|executive assistant|personal assistant)\b/, "administrative"],
  [/\b(real estate|property|leasing|broker)\b/, "real_estate"],
  [/\b(journalist|editor|producer|media)\b/, "media"],
  [/\b(ceo|founder|owner|managing director|general manager|president|chairman|chairwoman|partner)\b/, "executive"],
];

/** Role mailboxes: the address belongs to the company, not to the person it was listed with. */
const GENERIC_LOCAL = new Set(["info", "information", "sales", "contact", "contactus", "admin", "hello", "hi", "support", "office", "enquiries", "enquiry", "inquiries", "inquiry", "hr", "careers", "jobs", "recruitment", "marketing", "accounts", "finance", "reception", "team", "mail", "billing", "service", "services", "help", "noreply", "no-reply", "general", "booking", "bookings", "reservations", "customerservice", "customercare", "media", "press", "pr", "procurement", "purchase", "orders", "uae", "dubai", "abudhabi", "webmaster", "feedback"]);
const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "ymail.com", "icloud.com", "me.com", "proton.me", "protonmail.com", "aol.com", "gmx.com", "mail.com", "zoho.com", "yandex.com", "emirates.net.ae", "eim.ae"]);

export const SIZE_BANDS: [number, string][] = [[10, "1-10"], [50, "11-50"], [200, "51-200"], [500, "201-500"], [1000, "501-1000"], [5000, "1001-5000"], [10000, "5001-10000"], [Infinity, "10001+"]];
export const sizeBand = (n: number) => SIZE_BANDS.find(([max]) => n <= max)![1];

const str = (v: unknown): string | null => {
  if (typeof v === "string") return cleanText(v) || null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
};
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter((s): s is string => !!s) : str(v) ? str(v)!.split(/\s*[,;|]\s*/).filter(Boolean) : []);
const lower = (s: string) => normalizeTerm(s);

export function seniorityOf(sourceValue: string | null, title: string | null): { value: string | null; method: Method | null } {
  if (sourceValue) {
    const k = lower(sourceValue).replace(/_/g, " ");
    const v = SENIORITY_ALIASES[k] ?? k.replace(/ /g, "_");
    if ((SENIORITIES as readonly string[]).includes(v)) return { value: v, method: "source" };
  }
  if (title) {
    const t = lower(title);
    for (const [re, v] of SENIORITY_RULES) if (re.test(t)) return { value: v, method: "rule" };
  }
  return { value: null, method: null };
}

export function functionOf(department: string | null, title: string | null): { value: string | null; method: Method | null } {
  for (const [text, method] of [[department, "source"], [title, "rule"]] as const) {
    if (!text) continue;
    const t = lower(text).replace(/\bmaster\b/g, " ").replace(/_/g, " ");
    for (const [re, v] of FUNCTION_RULES) if (re.test(t)) return { value: v, method };
  }
  return { value: null, method: null };
}

/** linkedin.com/in/<slug> or /company/<slug> → slug (lower case, decoded); anything else null. */
export function linkedinSlug(url: string | null, kind: "in" | "company"): string | null {
  if (!url) return null;
  const m = url.match(new RegExp(`linkedin\\.com/${kind}/([^/?#]+)`, "i"));
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).toLowerCase() || null;
  } catch {
    return m[1].toLowerCase();
  }
}

export function emailKind(address: string): { local: string; domain: string; generic: boolean; free: boolean } {
  const at = address.lastIndexOf("@");
  const local = address.slice(0, at);
  const domain = address.slice(at + 1);
  return { local, domain, generic: GENERIC_LOCAL.has(local.replace(/[._-]/g, "")) || GENERIC_LOCAL.has(local), free: FREE_MAIL.has(domain) };
}

let COUNTRIES: Map<string, string> | null = null;
/** Country name or code → ISO-2 (English names from the runtime's Intl data, plus UAE forms). */
export function countryCode(raw: string | null): string | null {
  if (!raw) return null;
  if (!COUNTRIES) {
    COUNTRIES = new Map();
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const name = names.of(code);
        if (name && name !== code) {
          // First code wins: "United Kingdom" is GB, not the reserved UK.
          if (!COUNTRIES.has(normalizeTerm(name))) COUNTRIES.set(normalizeTerm(name), code);
          COUNTRIES.set(code.toLowerCase(), code);
        }
      }
    for (const [k, v] of [["uae", "AE"], ["u a e", "AE"], ["emirates", "AE"], ["usa", "US"], ["us", "US"], ["united states of america", "US"], ["uk", "GB"], ["england", "GB"], ["ksa", "SA"]]) COUNTRIES.set(k, v);
  }
  return COUNTRIES.get(normalizeTerm(raw)) ?? null;
}

const toInt = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
  const s = str(v);
  if (!s || !/^\d[\d,]*(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s.replace(/,/g, "")));
};

// ---------- the normaliser ----------

export function normalizeB2B(fields: Record<string, unknown>, ctx: B2BContext): B2BDraft {
  const problems: Problem[] = [];
  const problem = (field: string, code: string, rule: RuleId) => problems.push({ field, code, rule });
  const points: B2BContactPoint[] = [];
  const year = ctx.year ?? new Date().getUTCFullYear();

  // Company
  let company: CompanyDraft | null = null;
  const companyName = str(fields["company.name"]) ?? str(fields["company.name_for_emails"]);
  const companyDomain = str(fields["company.domain"])?.toLowerCase() ?? null;
  const companyLinkedin = linkedinSlug(str(fields["company.linkedin_url"]), "company");
  if (companyName || companyDomain || companyLinkedin) {
    const name = companyName ?? companyDomain ?? companyLinkedin!;
    const alt = str(fields["company.name_for_emails"]);
    const employees = toInt(fields["company.employees"]);
    if (fields["company.employees"] !== undefined && employees === null) problem("company.employees", "unreadable_number", "employees");
    const revenue = toInt(fields["company.annual_revenue"]);
    if (fields["company.annual_revenue"] !== undefined && revenue === null) problem("company.annual_revenue", "unreadable_number", "revenue");
    let founded = toInt(fields["company.founded_year"]);
    if (founded !== null && (founded < 1800 || founded > year)) {
      problem("company.founded_year", "out_of_range", "founded");
      founded = null;
    }
    const rawCountry = str(fields["company.country"]);
    let hqCountry = countryCode(rawCountry);
    if (rawCountry && !hqCountry) problem("company.country", "unknown_country", "country");
    let hqEmirate: string | null = null;
    const rawEmirate = str(fields["company.emirate"]);
    if (rawEmirate) {
      const e = cleanEmirate(rawEmirate);
      if (e.ok) hqEmirate = e.value;
      else problem("company.emirate", "unknown_emirate", "emirate");
    }
    const hqCity = str(fields["company.city"]);
    let hqPlaceId: string | null = null;
    if (hqCountry === "AE" || hqEmirate) {
      for (const f of ["company.city", "company.state"]) {
        const v = str(fields[f]);
        if (!v) continue;
        if (!hqEmirate) {
          const e = cleanEmirate(v);
          if (e.ok) hqEmirate = e.value;
        }
        const m = matchPlace(ctx.geo, v, hqEmirate);
        if (m.status === "matched") {
          hqPlaceId = m.place.placeId;
          hqEmirate ??= m.place.emirateCode;
          break;
        }
      }
      hqCountry ??= "AE";
    }
    const industry = str(fields["company.industry"]);
    const hit = industry ? ctx.categories.get(normalizeTerm(industry)) : undefined;
    const socials: Social[] = [];
    for (const f of ["company.facebook_url", "company.twitter_url", "company.instagram_url"]) {
      const v = str(fields[f]);
      if (!v) continue;
      const s = social(v);
      if (s.ok) socials.push(s.value);
      else problem(f, s.problem, "social");
    }
    const tags: Tag[] = [];
    const seen = new Set<string>();
    for (const [f, kind] of [["company.keywords", "keyword"], ["company.technologies", "technology"]] as const)
      for (const label of strs(fields[f])) {
        const name = normalizeTerm(label);
        if (!name || name.length > 80 || seen.has(`${kind}:${name}`)) continue;
        seen.add(`${kind}:${name}`);
        tags.push({ kind, name, label: label.slice(0, 80) });
      }
    company = {
      name,
      nameNormalized: companyMatchKey(name) || normalizeName(name),
      altName: alt && companyMatchKey(alt) !== companyMatchKey(name) ? alt : null,
      domain: companyDomain,
      linkedinSlug: companyLinkedin,
      website: str(fields["company.website"]),
      industry,
      industryCode: hit?.action === "map" ? (hit.nodeId ?? null) : null,
      employees,
      sizeBand: employees !== null && employees > 0 ? sizeBand(employees) : null,
      annualRevenue: revenue,
      foundedYear: founded,
      hqCountry,
      hqEmirate,
      hqPlaceId,
      hqCity,
      hqAddress: str(fields["company.address"]),
      description: str(fields["company.description"]),
      socials,
      tags,
    };
  }

  // Person
  let contact: ContactDraftB2B | null = null;
  const first = str(fields["person.first_name"]);
  const last = str(fields["person.last_name"]);
  const fullName = str(fields["person.full_name"]) ?? ([first, last].filter(Boolean).join(" ") || null);
  if (fullName) {
    const title = str(fields["person.title"]);
    const s = seniorityOf(str(fields["person.seniority"]), title);
    const rawDept = str(fields["person.department"]);
    const fn = functionOf(rawDept, title);
    const country = countryCode(str(fields["person.country"]));
    if (str(fields["person.country"]) && !country) problem("person.country", "unknown_country", "country");
    let emirate: string | null = null;
    let placeId: string | null = null;
    const city = str(fields["person.city"]);
    if (country === "AE" || country === null) {
      for (const f of ["person.city", "person.state"]) {
        const v = str(fields[f]);
        if (!v) continue;
        const e = cleanEmirate(v);
        if (e.ok) emirate ??= e.value;
        const m = matchPlace(ctx.geo, v, emirate);
        if (m.status === "matched") {
          placeId = m.place.placeId;
          emirate ??= m.place.emirateCode;
          break;
        }
      }
    }
    contact = {
      firstName: first,
      lastName: last,
      fullName,
      nameNormalized: normalizeName(fullName),
      linkedinSlug: linkedinSlug(str(fields["person.linkedin_url"]), "in"),
      title,
      titleNormalized: title ? normalizeTerm(title) : null,
      seniority: s.value,
      seniorityMethod: s.method,
      function: fn.value,
      functionMethod: fn.method,
      department: rawDept ? normalizeTerm(rawDept.replace(/^master_/i, "")) : null,
      departmentMethod: rawDept ? "source" : null,
      country: country ?? (emirate ? "AE" : null),
      emirate,
      placeId,
      city,
      emailStatusSource: str(fields["person.email_status_source"])?.toLowerCase() ?? null,
    };
  } else if (fields["person.email"] || fields["person.linkedin_url"]) problem("person.full_name", "missing_name", "person_name");

  // Contact information: what each value is, and whose
  const email = str(fields["person.email"]);
  if (email) {
    const k = emailKind(email);
    if (k.generic) {
      if (company) points.push({ kind: "email", value: email, emailDomain: k.domain, owner: "company", role: "generic_email", field: "person.email" });
    } else if (contact) points.push({ kind: "email", value: email, emailDomain: k.domain, owner: "contact", role: k.free ? "personal" : "work_email", field: "person.email" });
  }
  const companyPhone = str(fields["company.phone"]);
  if (companyPhone && company) points.push({ kind: "phone", value: companyPhone, lineType: lineType(companyPhone), country: companyPhone.startsWith("+971") ? "AE" : "other", owner: "company", role: "switchboard", field: "company.phone" });
  const personPhone = str(fields["person.phone"]);
  // A company's main number listed on a person is the switchboard, never their direct line.
  if (personPhone && contact && personPhone !== companyPhone)
    points.push({ kind: "phone", value: personPhone, lineType: lineType(personPhone), country: personPhone.startsWith("+971") ? "AE" : "other", owner: "contact", role: "direct_phone", field: "person.phone" });

  return { ruleVersion: RULESET_VERSION, contact, company, points, problems };
}
