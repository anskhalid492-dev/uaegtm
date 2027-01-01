// Validates a search request body at the boundary (CLAUDE.md §6) and gives each operation a stable
// key for de-duplication and caching. Pure: no I/O.

import type { Flag } from "./local-index";
import { FLAGS } from "./local-index";
import { InvalidQuery, type IncludeExclude, type LocalFacet, type LocalQuery } from "./types";

export type SearchOp = { op: "results"; query: LocalQuery } | { op: "counts"; query: LocalQuery; facets: LocalFacet[] } | { op: "profile"; id: string };

const strings = (v: unknown, what: string): string[] | undefined => {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length > 200 || v.some((x) => typeof x !== "string")) throw new InvalidQuery(`Invalid ${what}`);
  return v as string[];
};
const inOut = (v: unknown, what: string): IncludeExclude | undefined => {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "object" || Array.isArray(v)) throw new InvalidQuery(`Invalid ${what}`);
  const o = v as Record<string, unknown>;
  const r: IncludeExclude = { in: strings(o.in, what), out: strings(o.out, what) };
  return r.in || r.out ? r : undefined;
};

/** Custom categories one search may name (C-163). */
export const MAX_CATEGORY_TEXT = 5;

export function parseQuery(v: unknown): LocalQuery {
  if (v === undefined || v === null) return {};
  if (typeof v !== "object" || Array.isArray(v)) throw new InvalidQuery("Invalid query");
  const o = v as Record<string, unknown>;
  if (o.text !== undefined && typeof o.text !== "string") throw new InvalidQuery("Invalid keywords");
  if (o.cursor !== undefined && (typeof o.cursor !== "string" || o.cursor.length > 1000)) throw new InvalidQuery("Invalid cursor");
  if (o.limit !== undefined && (typeof o.limit !== "number" || !Number.isFinite(o.limit))) throw new InvalidQuery("Invalid limit");
  let flags: LocalQuery["flags"];
  if (o.flags !== undefined && o.flags !== null) {
    if (typeof o.flags !== "object" || Array.isArray(o.flags)) throw new InvalidQuery("Invalid flags");
    const f = o.flags as Record<string, unknown>;
    const check = (x: unknown) => {
      const a = strings(x, "flags");
      if (a?.some((k) => !(FLAGS as string[]).includes(k))) throw new InvalidQuery("Unknown flag");
      return a as Flag[] | undefined;
    };
    flags = { all: check(f.all), none: check(f.none), any: check(f.any) };
  }
  const min = (v: unknown, max: number, what: string) => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > max) throw new InvalidQuery(`Invalid ${what}`);
    return v;
  };
  const categoryText = strings(o.categoryText, "categories")?.map((x) => x.trim()).filter(Boolean);
  if (categoryText && (categoryText.length > MAX_CATEGORY_TEXT || categoryText.some((x) => x.length > 60))) throw new InvalidQuery(`At most ${MAX_CATEGORY_TEXT} custom categories of 60 characters`);
  if (o.sort !== undefined && (typeof o.sort !== "string" || !/^[a-z_]{1,40}$/.test(o.sort))) throw new InvalidQuery("Unknown sort order");
  return {
    sort: o.sort as string | undefined,
    ratingMin: min(o.ratingMin, 5, "minimum rating"),
    reviewsMin: min(o.reviewsMin, 10_000_000, "minimum reviews"),
    text: (o.text as string | undefined)?.trim() || undefined,
    emirates: inOut(o.emirates, "emirates"),
    places: inOut(o.places, "areas"),
    categories: inOut(o.categories, "categories"),
    ...(categoryText?.length ? { categoryText } : {}),
    flags,
    status: strings(o.status, "status"),
    cursor: o.cursor as string | undefined,
    limit: o.limit as number | undefined,
  };
}

export function parseOp(body: unknown): SearchOp {
  if (!body || typeof body !== "object") throw new InvalidQuery("Invalid request");
  const b = body as Record<string, unknown>;
  if (b.op === "results") return { op: "results", query: parseQuery(b.query) };
  if (b.op === "counts") {
    const facets = strings(b.facets, "facets") ?? [];
    if (facets.some((f) => !["emirate", "place", "category", "flags"].includes(f))) throw new InvalidQuery("Unknown facet");
    return { op: "counts", query: { ...parseQuery(b.query), cursor: undefined, limit: undefined, sort: undefined }, facets: facets as LocalFacet[] };
  }
  if (b.op === "profile" && typeof b.id === "string" && b.id.length <= 100) return { op: "profile", id: b.id };
  throw new InvalidQuery("Invalid request");
}

/** A stable key: the same operation always gives the same key (sorted values, no undefined fields). */
export function opKey(o: SearchOp): string {
  const sortDeep = (v: unknown): unknown => {
    if (Array.isArray(v)) return [...v].map(sortDeep).sort();
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sortDeep(x)]));
    return v;
  };
  return JSON.stringify(sortDeep(o));
}
