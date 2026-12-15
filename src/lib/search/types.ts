// The search service layer (CLAUDE.md §9). Features talk to these interfaces only, never to the
// search tables, so the engine behind them (D1 today) can be replaced without touching the app.

import type { Flag } from "./local-index";

export type IncludeExclude = { in?: string[]; out?: string[] };

export type LocalQuery = {
  /** Keywords: every word must match the start of a word in the name or category names. */
  text?: string;
  emirates?: IncludeExclude;
  places?: IncludeExclude;
  /** Any category of the business (primary or secondary). */
  categories?: IncludeExclude;
  flags?: { all?: Flag[]; none?: Flag[] };
  status?: string[];
  /** Opaque cursor from the previous page. */
  cursor?: string;
  /** 1–100, default 25. */
  limit?: number;
  /** Facets to count. Each facet's counts ignore that facet's own filter, so choices can be widened. */
  facets?: LocalFacet[];
  /** Return the exact total for the active filters (one more query). */
  total?: boolean;
};
export type LocalFacet = "emirate" | "place" | "category" | "flags";

export type LocalHit = { id: string; name: string; emirateCode: string | null; placeId: string | null; primaryNodeId: string | null; flags: Flag[]; businessStatus: string };

/** Counts are exact for the active filter combination (no precomputed or approximate counts). */
export type FacetCounts = { value: string | null; count: number }[];

export type LocalResult = {
  items: LocalHit[];
  nextCursor: string | null;
  total?: number;
  facets: Partial<Record<LocalFacet, FacetCounts>>;
  /** Results removed by the privacy check after the query (normally 0: hidden rows are excluded at write time). */
  withheld: number;
  /** Where the counts came from: exact precomputed counts (only when current) or computed live. */
  counts?: "precomputed" | "live";
};

export type LocalProfile = LocalHit & { address: string | null; lat: number | null; lng: number | null; website: string | null; description: string | null; hours: unknown; categories: string[] };

export interface LocalSearchService {
  search(q: LocalQuery): Promise<LocalResult>;
  /** A published, visible business; null when hidden, unpublished, unknown or suppressed. Contact values are never included. */
  profile(id: string): Promise<LocalProfile | null>;
}

export class InvalidQuery extends Error {}
