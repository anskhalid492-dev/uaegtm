// The search service layer (CLAUDE.md §9). Features talk to these interfaces only, never to the
// search tables, so the engine behind them (D1 today) can be replaced without touching the app.
//
// Results and counts are separate calls (founder, 2026-12-15): results never wait for counts, and
// every call reads a bounded number of rows, so no single search can overload the database.

import type { Flag } from "./local-index";

export type IncludeExclude = { in?: string[]; out?: string[] };

export type LocalQuery = {
  /** Keywords: every word must match the start of a word in the name or category names. */
  text?: string;
  emirates?: IncludeExclude;
  places?: IncludeExclude;
  /** Any category of the business (primary or secondary). */
  categories?: IncludeExclude;
  /**
   * The customer's own category words (C-163), ANY of them: each is matched to the categories whose
   * name or alias has every word (with their sub-categories) and added to `categories.in`; one that
   * names no category is searched as keywords instead.
   */
  categoryText?: string[];
  /** all: every flag on file; none: none of these; any: at least one (e.g. email types, C-164). */
  flags?: { all?: Flag[]; none?: Flag[]; any?: Flag[] };
  status?: string[];
  /** Minimum average rating (0–5) and minimum number of reviews; businesses without one are left out. */
  ratingMin?: number;
  reviewsMin?: number;
  /** Sort id from SORTS.local (default name A–Z). Bounded sorts need ≤ 5,000 exact matches (C-71). */
  sort?: string;
  /** Opaque cursor from the previous page. */
  cursor?: string;
  /** 1–100, default 25. */
  limit?: number;
};
export type LocalFacet = "emirate" | "place" | "category" | "flags";

export type LocalHit = {
  id: string;
  name: string;
  emirateCode: string | null;
  placeId: string | null;
  primaryNodeId: string | null;
  flags: Flag[];
  businessStatus: string;
  rating: number | null;
  reviews: number | null;
  /** The business's own website address (business information, not a personal contact detail). */
  website: string | null;
};

export type LocalResult = {
  items: LocalHit[];
  /** Continue from here; null when everything matching has been shown. */
  nextCursor: string | null;
  /**
   * True when this page stopped at the scan budget before it was full: there may be more matches
   * after it (follow nextCursor). The page holds every match up to that point, in order.
   */
  partial: boolean;
  /**
   * False when a keyword matches more businesses than one search can sort: the results are the
   * matches among the first candidates, sorted by name, not the first matches of the whole index.
   */
  exhaustive: boolean;
  /** Results removed by the privacy check after the query (normally 0: hidden rows are excluded at write time). */
  withheld: number;
};

/**
 * exact: the true count. estimate: calculated from a scanned sample and the exact size of the
 * index it was drawn from (rounded, labelled "about"). at_least: a lower bound (more may exist).
 */
export type CountKind = "exact" | "estimate" | "at_least";
export type Count = { value: number; kind: CountKind };
export type FacetCounts = { kind: CountKind; values: { value: string | null; count: number }[] };
export type LocalCounts = {
  total: Count;
  facets: Partial<Record<LocalFacet, FacetCounts>>;
  /** precomputed: read from the exact precomputed counts. bounded: computed within the scan budget. */
  source: "precomputed" | "bounded";
};

export type LocalProfile = LocalHit & { address: string | null; lat: number | null; lng: number | null; website: string | null; description: string | null; hours: unknown; categories: string[] };

export interface LocalSearchService {
  search(q: LocalQuery): Promise<LocalResult>;
  counts(q: LocalQuery, facets: LocalFacet[]): Promise<LocalCounts>;
  /** A published, visible business; null when hidden, unpublished, unknown or suppressed. Contact values are never included. */
  profile(id: string): Promise<LocalProfile | null>;
}

export class InvalidQuery extends Error {}
/** A bounded sort (C-71) asked of more matches than it may sort, or of a sample: never sorted partially. */
export class SortUnavailable extends Error {
  constructor(public label: string, public max: number) {
    super(`Sorting by "${label}" works when a search has ${max.toLocaleString("en-US")} results or fewer. Add filters to narrow it, or sort by name.`);
  }
}
