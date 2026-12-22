// Validates People / Companies search requests at the boundary (CLAUDE.md §6). Pure: no I/O.
import { COMPANY_FLAGS, PEOPLE_FLAGS } from "./b2b-index";
import type { CompanyFacet, CompanyQuery, PeopleFacet, PeopleQuery, Range } from "./b2b-types";
import { InvalidQuery, type IncludeExclude } from "./types";

export type B2BOp =
  | { product: "people"; op: "results"; query: PeopleQuery }
  | { product: "people"; op: "counts"; query: PeopleQuery; facets: PeopleFacet[] }
  | { product: "companies"; op: "results"; query: CompanyQuery }
  | { product: "companies"; op: "counts"; query: CompanyQuery; facets: CompanyFacet[] };

const obj = (v: unknown, what: string): Record<string, unknown> | undefined => {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "object" || Array.isArray(v)) throw new InvalidQuery(`Invalid ${what}`);
  return v as Record<string, unknown>;
};
const strings = (v: unknown, what: string): string[] | undefined => {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length > 200 || v.some((x) => typeof x !== "string")) throw new InvalidQuery(`Invalid ${what}`);
  return v as string[];
};
const inOut = (v: unknown, what: string): IncludeExclude | undefined => {
  const o = obj(v, what);
  if (!o) return undefined;
  const r = { in: strings(o.in, what), out: strings(o.out, what) };
  return r.in || r.out ? r : undefined;
};
const range = (v: unknown, what: string): Range | undefined => {
  const o = obj(v, what);
  if (!o) return undefined;
  const n = (x: unknown) => {
    if (x === undefined || x === null) return undefined;
    if (typeof x !== "number" || !Number.isFinite(x)) throw new InvalidQuery(`Invalid ${what}`);
    return x;
  };
  return { min: n(o.min), max: n(o.max) };
};
function flags<K extends string>(v: unknown, allowed: readonly K[]): { all?: K[]; none?: K[] } | undefined {
  const o = obj(v, "filters");
  if (!o) return undefined;
  const check = (x: unknown) => {
    const a = strings(x, "filters");
    if (a?.some((k) => !(allowed as readonly string[]).includes(k))) throw new InvalidQuery("Unknown filter");
    return a as K[] | undefined;
  };
  return { all: check(o.all), none: check(o.none) };
}
function common(o: Record<string, unknown>) {
  if (o.text !== undefined && typeof o.text !== "string") throw new InvalidQuery("Invalid keywords");
  if (o.cursor !== undefined && (typeof o.cursor !== "string" || o.cursor.length > 1000)) throw new InvalidQuery("Invalid cursor");
  if (o.limit !== undefined && (typeof o.limit !== "number" || !Number.isFinite(o.limit))) throw new InvalidQuery("Invalid limit");
  if (o.sort !== undefined && (typeof o.sort !== "string" || !/^[a-z_]{1,40}$/.test(o.sort))) throw new InvalidQuery("Unknown sort order");
  return { text: (o.text as string | undefined)?.trim() || undefined, cursor: o.cursor as string | undefined, limit: o.limit as number | undefined, sort: o.sort as string | undefined };
}

export function parsePeopleQuery(v: unknown): PeopleQuery {
  const o = obj(v, "query") ?? {};
  if (o.companyId !== undefined && typeof o.companyId !== "string") throw new InvalidQuery("Invalid company");
  return { ...common(o), seniority: inOut(o.seniority, "seniority"), function: inOut(o.function, "job function"), emirates: inOut(o.emirates, "emirates"), industries: inOut(o.industries, "industries"), sizeBands: inOut(o.sizeBands, "company sizes"), companyId: o.companyId as string | undefined, titles: strings(o.titles, "job titles"), locations: strings(o.locations, "locations"), technologies: strings(o.technologies, "technologies"), employees: range(o.employees, "employees"), flags: flags(o.flags, PEOPLE_FLAGS) };
}

export function parseCompanyQuery(v: unknown): CompanyQuery {
  const o = obj(v, "query") ?? {};
  if (o.domain !== undefined && typeof o.domain !== "string") throw new InvalidQuery("Invalid domain");
  return { ...common(o), industries: inOut(o.industries, "industries"), sizeBands: inOut(o.sizeBands, "company sizes"), emirates: inOut(o.emirates, "emirates"), countries: inOut(o.countries, "countries"), employees: range(o.employees, "employees"), revenue: range(o.revenue, "revenue"), founded: range(o.founded, "founded year"), domain: (o.domain as string | undefined)?.trim() || undefined, flags: flags(o.flags, COMPANY_FLAGS) };
}

const PEOPLE_FACETS: PeopleFacet[] = ["seniority", "function", "emirate", "industry", "size_band"];
const COMPANY_FACETS: CompanyFacet[] = ["industry", "size_band", "emirate", "country"];

export function parseB2BOp(body: unknown): B2BOp {
  const b = obj(body, "request");
  if (!b) throw new InvalidQuery("Invalid request");
  const facets = strings(b.facets, "facets") ?? [];
  if (b.product === "people") {
    if (b.op === "results") return { product: "people", op: "results", query: parsePeopleQuery(b.query) };
    if (b.op === "counts") {
      if (facets.some((f) => !(PEOPLE_FACETS as string[]).includes(f))) throw new InvalidQuery("Unknown facet");
      return { product: "people", op: "counts", query: { ...parsePeopleQuery(b.query), cursor: undefined, limit: undefined, sort: undefined }, facets: facets as PeopleFacet[] };
    }
  }
  if (b.product === "companies") {
    if (b.op === "results") return { product: "companies", op: "results", query: parseCompanyQuery(b.query) };
    if (b.op === "counts") {
      if (facets.some((f) => !(COMPANY_FACETS as string[]).includes(f))) throw new InvalidQuery("Unknown facet");
      return { product: "companies", op: "counts", query: { ...parseCompanyQuery(b.query), cursor: undefined, limit: undefined, sort: undefined }, facets: facets as CompanyFacet[] };
    }
  }
  throw new InvalidQuery("Invalid request");
}
