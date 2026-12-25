/**
 * Emirate pages in the product pages' theme (C-137): the hero screenshot with this emirate's fictional records,
 * the step demo's filters and the FAQs. Real filter names only (FILTER_NAMES); links use the app's own URL
 * parameters (?emirate=<code> on every search). No counts, no prices, no coverage claims.
 */
import type { CompanyShotRow, LocalShotRow, PersonShotRow, ShotFacet } from "./app-shots";
import { SHOTS } from "./app-shots";
import { buyingFaqs, list, SEARCH_PATH } from "./industry-pages";
import { industryFor } from "./industries";
import type { LocationContent } from "./locations";
import type { ShotKind } from "./app-shots";

const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 18);
const PEOPLE = ["Adel H.", "Huda R.", "Karim T.", "Leena J.", "Omar F.", "Sara M."];
const TITLES = ["Managing Director", "Procurement Manager", "Operations Manager", "Marketing Manager"];

/** A search in the app, narrowed to this emirate with its real URL parameter. */
export const emirateHref = (app: string, kind: ShotKind, code: string) => `${app}${SEARCH_PATH[kind]}?${new URLSearchParams({ emirate: code })}`;

/** The step demo: Local businesses, from the whole emirate down to one area and the channels you need. */
export function locationDemo(c: LocationContent) {
  const [first] = c.sample.rows;
  return {
    filters: [`Emirate: ${c.name}`, `Area: ${first[2]}`, `Category: ${first[1]}`, "Has: Phone"],
    rows: c.sample.rows.map(([n, sector, area, size]): [string, string] => [n, `${sector} · ${area} · ${size} employees`]),
  };
}

export function locationShots(c: LocationContent): typeof SHOTS {
  const companyRows: CompanyShotRow[] = c.sample.rows.map(([name, sector, , size, [web, phone, social]]) => ({
    name, domain: `${slug(name)}.example`, industry: sector, employees: size, hq: c.name, flag: "AE", people: "—",
    email: web[1], phone: phone[1], handles: [...(web[1] ? (["website"] as const) : []), ...(social[1] ? (["instagram"] as const) : [])],
  }));
  const peopleRows: PersonShotRow[] = c.sample.rows.map(([company, , , size, [, phone]], i) => ({
    name: PEOPLE[i % PEOPLE.length], title: TITLES[i % TITLES.length], company, headcount: size, location: c.name, flag: "AE",
    email: i % 3 !== 2, phone: phone[1], handles: [],
  }));
  const localRows: LocalShotRow[] = c.sample.rows.map(([name, sector, , , [web, phone, social]]) => ({
    name, category: sector, emirate: c.name, website: web[1] ? `${slug(name)}.example` : null, email: web[1], phone: phone[1], handles: social[1] ? ["instagram"] : [], rating: null, reviews: null,
  }));
  const sector = industryFor(c.sectors[0]).name;
  return {
    companies: {
      ...SHOTS.companies,
      active: [`HQ emirate: ${c.name}`, `Industry: ${sector}`],
      facets: [
        { title: "Industry", open: true, searchable: true, options: [[sector, true]] },
        { title: "Company size", open: true, options: [["11-50 employees", false], ["51-200 employees", false], ["201-500 employees", false]] },
        { title: "HQ emirate", open: true, options: [[c.name, true]] },
        { title: "HQ country" },
      ] as ShotFacet[],
      rows: companyRows,
    },
    people: {
      ...SHOTS.people,
      active: [`Location: ${c.name}`, `Job title: ${TITLES[0]}`],
      facets: [
        { title: "Job titles", open: true, tokens: [TITLES[0]] },
        { title: "Seniority" },
        { title: "Job function" },
        { title: "Location", open: true, tokens: [c.name] },
        { title: "Employer size" },
        { title: "Industry" },
        { title: "Technologies" },
      ] as ShotFacet[],
      rows: peopleRows,
    },
    local: {
      ...SHOTS.local,
      active: [`Emirate: ${c.name}`, `Area: ${c.sample.rows[0][2]}`],
      facets: [
        { title: "Category", searchable: true },
        { title: "Emirate", open: true, searchable: true, options: [[c.name, true]] },
        { title: "Area", open: true, searchable: true, options: [[c.sample.rows[0][2], true]] },
        { title: "Contact availability", open: true, options: [["Email", false], ["Phone", false], ["WhatsApp", false]] },
      ] as ShotFacet[],
      rows: localRows,
    },
  };
}

/** Ten FAQs: the emirate's own questions, then questions built from its areas and sectors, then buying. */
export function locationFaqs(c: LocationContent, contactEmail: string) {
  const sectors = c.sectors.map((k) => industryFor(k).name.toLowerCase());
  const generated = [
    {
      q: `What is the ${c.name} business database?`,
      a: `It is the ${c.name} part of UAEGTM: companies headquartered in ${c.name}, the people who work there and local businesses across the emirate. You search all three in one place, and searching and previewing are free.`,
    },
    {
      q: `Which business areas in ${c.name} can I search?`,
      a: `Local businesses and people can be narrowed to an area where the record has one on file. Areas buyers often start with: ${list(c.areas.map(([a]) => a))}.`,
    },
    {
      q: `Which industries matter most in ${c.name}?`,
      a: `${list(sectors.map((s) => s.charAt(0).toUpperCase() + s.slice(1)))} are among the emirate's leading sectors. Each has its own UAE page, and every search can be filtered by industry and emirate together.`,
    },
    {
      q: `How do I build a ${c.name} prospect list?`,
      a: `Open the search for the records you need, set the emirate to ${c.name}, then add industry, size, area or job title. Save what fits to a list, then reveal contacts or export only the records you want.`,
    },
  ];
  return [...c.faqs, ...generated, ...buyingFaqs(`${c.name} business`, contactEmail)].slice(0, 10);
}
