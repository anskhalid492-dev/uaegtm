/**
 * Professional page redesign (C-119): what each role page adds on top of its content (professionals.ts), built
 * from that content only: the hero screenshot with the role's own fictional people, one explorer tab per
 * industry the role is targeted in (a real People search with the role's titles and that industry), the
 * broad-to-targeted demo and ten FAQs. Filter names are the app's own (FILTER_NAMES). No counts, no prices.
 */
import type { CompanyShotRow, PersonShotRow, ShotFacet } from "./app-shots";
import { SHOTS } from "./app-shots";
import { INDUSTRY_CONTENT } from "./industries";
import { buyingFaqs, list } from "./industry-pages";
import { copyFor } from "./inventory";
import type { ProfessionalContent } from "./professionals";

const industryName = (k: string) => INDUSTRY_CONTENT.find((i) => i.key === k)!.name;
const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 18);
const SIZES = ["51-200", "11-50", "201-500", "11-50"];

/** The seniority label the app uses, taken from the role's "C-suite / Director" style description. */
export const seniorityOf = (p: ProfessionalContent) => p.seniority.split(" / ")[0];

/** One word for the role, for "the UAE CEO database" (the menu says "Business Owners"). */
export const singularOf = (p: ProfessionalContent) => (p.key === "owners" ? "Business Owner" : p.titles[0]);

/** A People search with the role's titles, optionally inside one industry: the app reads both from the address. */
export function roleSearchHref(app: string, p: ProfessionalContent, industry?: string) {
  const q = new URLSearchParams({ title: p.titles.slice(0, 5).join(",") });
  if (industry) q.set("industry", industryName(industry));
  return `${app}/app/people?${q}`;
}

/** Explorer tabs: one per industry where the role is a common target. */
export function roleTabs(app: string, p: ProfessionalContent) {
  return p.segments.map((k) => ({
    name: industryName(k),
    line: copyFor(k).tagline,
    kind: "people" as const,
    search: "People",
    filters: [`Job titles: ${p.titles.slice(0, 2).join(", ")}`, `Industry: ${industryName(k)}`],
    cta: `Search ${p.name} in ${industryName(k).toLowerCase()}`,
    href: roleSearchHref(app, p, k),
  }));
}

/** Broad to targeted: title, then seniority, industry and emirate. */
export function roleNarrow(p: ProfessionalContent): string[] {
  return [`Job titles: ${p.titles[0]}`, `Seniority: ${seniorityOf(p)}`, `Industry: ${industryName(p.segments[0])}`, `Location: ${p.sample.rows[0][4]}`];
}

/** The hero screenshot: People opens on the role's fictional people; Companies shows their employers. */
export function roleShots(p: ProfessionalContent): typeof SHOTS {
  const people: PersonShotRow[] = p.sample.rows.map(([name, title, company, , location, email, phone], i) => ({
    name, title, company, headcount: SIZES[i % SIZES.length], location, flag: "AE", email, phone, handles: ["linkedin"],
  }));
  const companies: CompanyShotRow[] = p.sample.rows.map(([, , company, industry, hq, email, phone], i) => ({
    name: company, domain: `${slug(company)}.example`, industry, employees: SIZES[i % SIZES.length], hq, flag: "AE", people: "—", email, phone, handles: ["website", "linkedin"],
  }));
  const industries = [...new Set(p.sample.rows.map((r) => r[3]))];
  return {
    ...SHOTS,
    people: {
      ...SHOTS.people,
      active: [`Job title: ${p.titles[0]}`, `Seniority: ${seniorityOf(p)}`],
      facets: [
        { title: "Job titles", open: true, tokens: p.titles.slice(0, 2) },
        { title: "Seniority", open: true, options: [[seniorityOf(p), true]] },
        { title: "Job function" },
        { title: "Location" },
        { title: "Employer size" },
        { title: "Industry" },
        { title: "Technologies" },
      ] as ShotFacet[],
      rows: people,
    },
    companies: {
      ...SHOTS.companies,
      active: [`Industry: ${industries[0]}`],
      facets: [
        { title: "Industry", open: true, searchable: true, options: industries.map((n, i) => [n, i === 0]) },
        { title: "Company size", open: true, options: [["11-50 employees", false], ["51-200 employees", false], ["201-500 employees", false]] },
        { title: "HQ emirate" },
        { title: "HQ country" },
      ] as ShotFacet[],
      rows: companies,
    },
  };
}

/** Ten FAQs: the role's own three, then seven built from its titles, industries and filters. */
export function roleFaqs(p: ProfessionalContent, contactEmail: string): { q: string; a: string }[] {
  const n = p.name;
  const one = singularOf(p);
  return [
    ...p.faqs,
    {
      q: `What is the UAE ${one} database?`,
      a: `It is the ${n} side of UAEGTM: people whose job title matches ${list(p.titles.map((t) => `“${t}”`))}, at companies across the seven emirates. You can narrow by seniority, industry, company size and emirate, and searching and previewing are free.`,
    },
    {
      q: `Which job titles count as ${n}?`,
      a: `The search matches these exact titles: ${list(p.titles)}. Add your own variations to the same search, up to five titles at once, to cover how different companies word the role.`,
    },
    {
      q: `In which industries do teams target ${n}?`,
      a: `Most often in ${list(p.segments.map((k) => industryName(k).toLowerCase()))}. Add an Industry filter to stay inside one, or a company size band to match the businesses you sell to.`,
    },
    {
      q: `How do I build a list of ${n} in one emirate?`,
      a: `Open the People search and set ${list(roleNarrow(p))}. Save what fits to a list, then reveal contacts or export only the records you want.`,
    },
    ...buyingFaqs(n, contactEmail).map((f) => ({ ...f, q: f.q.replace(`UAE ${n} records`, `UAE ${n}' records`).replace(`${n} contacts`, `contact details for ${n}`).replace(`UAE ${n} leads`, `UAE ${n}`) })),
  ];
}

/** The People search's job function label for each role (labels.ts). */
const ROLE_FUNCTION: Record<string, string> = {
  ceos: "Executive", founders: "Executive", owners: "Executive", "managing-directors": "Executive", coos: "Operations",
  ctos: "IT", "it-directors": "IT", cfos: "Finance", cmos: "Marketing", "marketing-directors": "Marketing",
  "hr-directors": "Human resources", "sales-directors": "Sales", "business-development-directors": "Business development",
  "procurement-managers": "Procurement", "operations-managers": "Operations",
};
const EXTRA_NAMES = ["Rania K.", "Tariq M.", "Noor S.", "Faisal A."];
const EXTRA_FIRMS = ["Pearl Arc", "Cedar Point", "Dune Harbour", "Falcon Crest"];
const FIRM_SUFFIX: Record<string, string> = {
  "real-estate": "Properties", construction: "Contracting", hospitality: "Hotels", healthcare: "Medical", technology: "Labs", logistics: "Logistics",
  retail: "Trading", manufacturing: "Industries", finance: "Capital", education: "Academy", automotive: "Motors", consulting: "Advisory",
};
const EMIRATES = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain"];
const BANDS = ["51-200", "11-50", "201-500", "501-1000", "11-50", "1001-5000", "51-200", "201-500"];

/** Masked contact cells (C-121): the shape of a value, never a value. Example domains only. */
const maskEmail = (name: string, company: string) => `${name.charAt(0).toLowerCase()}•••@${slug(company)}.example`;
const MASK_PHONE = "+971 •• ••• ••••";
const MASK_LINKEDIN = "linkedin.com/in/••••••";

/**
 * A detailed masked sample for a role (C-121): its four written people plus four more across the role's
 * industries, in the People search's columns. Every person and company is fictional; contact cells are
 * masked or "not on file". The first row is the demonstration note, as in the product pages' samples.
 */
export function roleSampleCsv(p: ProfessionalContent): string[][] {
  const fn = ROLE_FUNCTION[p.key] ?? "Executive";
  const sen = seniorityOf(p);
  const extra: ProfessionalContent["sample"]["rows"] = EXTRA_NAMES.map((name, i) => {
    const seg = p.segments[i % p.segments.length];
    return [name, p.titles[(i + 1) % p.titles.length], `${EXTRA_FIRMS[i]} ${FIRM_SUFFIX[seg] ?? "Group"}`, industryName(seg), EMIRATES[(i + 2) % EMIRATES.length], i !== 2, i % 2 === 0];
  });
  const rows = [...p.sample.rows, ...extra].map(([name, title, company, industry, emirate, email, phone], i) => [
    name, title, sen, fn, company, industry, BANDS[i % BANDS.length], emirate,
    email ? maskEmail(name, company) : "not on file",
    phone ? MASK_PHONE : "not on file",
    i % 4 === 3 ? "not on file" : MASK_LINKEDIN,
  ]);
  return [
    ["note", "FICTIONAL DEMONSTRATION DATA. Not real people or companies. Contact details are masked; real values are never included in samples."],
    ["Name", "Job title", "Seniority", "Job function", "Company", "Industry", "Company size", "Location", "Work email", "Direct phone", "LinkedIn"],
    ...rows,
  ];
}
