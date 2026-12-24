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
