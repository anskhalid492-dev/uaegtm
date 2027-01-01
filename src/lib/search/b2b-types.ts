// B2B search service interfaces (CLAUDE.md §9): People and Companies. Features use these only, never
// the search tables. Same contract as Local Business search: bounded, results and counts separate,
// counts labelled exact / at least.

import type { CompanyFlag, PeopleFlag } from "./b2b-index";
import type { Count, CountKind, IncludeExclude } from "./types";

export type Range = { min?: number; max?: number };

export type PeopleQuery = {
  /** Every word must match the start of a word in the person's name or job title. */
  text?: string;
  seniority?: IncludeExclude;
  function?: IncludeExclude;
  emirates?: IncludeExclude;
  /** The company's industry: exact match on the normalised term, so a typed "Real Estate" matches "real estate". */
  industries?: IncludeExclude;
  /** Typed places, ANY of up to 5, exact: an emirate name, or an area's name or alias in the reference geography. */
  locations?: string[];
  /** Typed technologies, ANY of up to 5, exact on the technology name the employer lists. */
  technologies?: string[];
  /** The company's size band. */
  sizeBands?: IncludeExclude;
  companyId?: string;
  /** Job titles, matched as ANY of up to 5 phrases (every word of a phrase must start a word of the name or title). */
  titles?: string[];
  /** The company's exact headcount, where the company has one (unknown never matches a range). */
  employees?: Range;
  flags?: { all?: PeopleFlag[]; none?: PeopleFlag[] };
  /** Allowlisted sort id (src/lib/search/sorts.ts); default name A–Z. */
  sort?: string;
  cursor?: string;
  limit?: number;
};
export type PeopleFacet = "seniority" | "function" | "emirate" | "industry" | "size_band";

export type CompanyQuery = {
  /** Every word must match the start of a word in the company name or its domain name. */
  text?: string;
  industries?: IncludeExclude;
  sizeBands?: IncludeExclude;
  emirates?: IncludeExclude;
  countries?: IncludeExclude;
  employees?: Range;
  revenue?: Range;
  founded?: Range;
  domain?: string;
  flags?: { all?: CompanyFlag[]; none?: CompanyFlag[] };
  /** Allowlisted sort id (src/lib/search/sorts.ts); default name A–Z. */
  sort?: string;
  cursor?: string;
  limit?: number;
};
export type CompanyFacet = "industry" | "size_band" | "emirate" | "country";

export type PersonHit = { id: string; name: string; title: string | null; companyId: string | null; companyName: string | null; seniority: string | null; function: string | null; department: string | null; emirate: string | null; country: string | null; companyEmployees: number | null; flags: PeopleFlag[];
  /** City as the source gave it (C-164); the employer's revenue as reported and its technologies (names). */
  city?: string | null; companyRevenue?: number | null; technologies?: string[] };
export type CompanyHit = { id: string; name: string; domain: string | null; industry: string | null; sizeBand: string | null; employees: number | null; annualRevenue: number | null; foundedYear: number | null; companyType: string | null; hqCountry: string | null; hqEmirate: string | null; people: number; flags: CompanyFlag[];
  /** HQ city as the source gave it and the technologies on file (names), C-164. */
  hqCity?: string | null; technologies?: string[];
  /** Published people at this company with an email on file (their work emails, revealed per person). */
  peopleWithEmail?: number };

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
  /** The page stopped at the scan budget before it was full: follow nextCursor for more. */
  partial: boolean;
  /** False when a keyword's longer forms ("eng" → engineer, engineering…) were more than one search can sort. */
  exhaustive: boolean;
  /** Results removed by the privacy check after the query (normally 0). */
  withheld: number;
};

export type FacetCounts = { kind: CountKind; values: { value: string | null; count: number }[] };
export type B2BCounts<F extends string> = { total: Count; facets: Partial<Record<F, FacetCounts>> };

export interface PeopleSearchService {
  search(q: PeopleQuery): Promise<Page<PersonHit>>;
  counts(q: PeopleQuery, facets: PeopleFacet[]): Promise<B2BCounts<PeopleFacet>>;
}
export interface CompanySearchService {
  search(q: CompanyQuery): Promise<Page<CompanyHit>>;
  counts(q: CompanyQuery, facets: CompanyFacet[]): Promise<B2BCounts<CompanyFacet>>;
}
