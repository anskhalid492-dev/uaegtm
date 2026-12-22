// Search filters <-> URL query string. Pure (no I/O) so the shape of every shareable search URL is
// tested once. The server validates every query again (b2b-request.ts); this only builds it.
//
// Encoding (readable, stable):
//   q=words                     keywords
//   industry=a,b                include values;  industry_not=c  exclude values
//   employees=10-500            range; "10-" = at least 10; "-500" = at most 500
//   domain=example.com          exact company domain (scheme, www and path removed)
//   has=email,linkedin          "has" flags (all must be on file)
//   title=ceo,founder           job titles, any of them (People, up to 5; same key as saved searches)
//   sort=employees_desc         a sort order from sorts.ts (the server checks it)
//   per=25                      results per page: 10, 25, 50 (default) or 100
import type { CompanyQuery, PeopleQuery, Range } from "./b2b-types";
import type { IncludeExclude } from "./types";

type Params = { get(name: string): string | null };

export const list = (v: string | null | undefined): string[] =>
  (v ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

export function readFacet(p: Params, key: string): IncludeExclude | undefined {
  const inc = list(p.get(key));
  const exc = list(p.get(`${key}_not`));
  return inc.length || exc.length ? { ...(inc.length ? { in: inc } : {}), ...(exc.length ? { out: exc } : {}) } : undefined;
}

/** "10-500" → {min: 10, max: 500}; "10-" → {min: 10}; "-500" → {max: 500}; anything else → undefined. */
export function parseRange(v: string | null | undefined): Range | undefined {
  const m = /^(\d{1,15})?-(\d{1,15})?$/.exec((v ?? "").trim());
  if (!m || (!m[1] && !m[2])) return undefined;
  const r: Range = {};
  if (m[1]) r.min = Number(m[1]);
  if (m[2]) r.max = Number(m[2]);
  return r;
}

export function formatRange(min: number | undefined, max: number | undefined): string {
  return min === undefined && max === undefined ? "" : `${min ?? ""}-${max ?? ""}`;
}

/** What someone pastes ("https://www.Acme.ae/about") → the stored form ("acme.ae"); "" if it isn't a domain. */
export function normalizeDomain(raw: string): string {
  const d = raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[/?#].*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) && d.length <= 253 ? d : "";
}

const text = (p: Params) => p.get("q")?.trim() || undefined;
const flags = <K extends string>(p: Params, allowed: readonly K[]) => {
  const all = list(p.get("has")).filter((f): f is K => (allowed as readonly string[]).includes(f));
  return all.length ? { all } : undefined;
};

export function peopleQueryFromParams<K extends string>(p: Params, flagIds: readonly K[]): PeopleQuery {
  return {
    text: text(p),
    seniority: readFacet(p, "seniority"),
    function: readFacet(p, "function"),
    emirates: readFacet(p, "emirate"),
    industries: readFacet(p, "industry"),
    sizeBands: readFacet(p, "size"),
    companyId: p.get("company") || undefined,
    titles: titlesOf(p),
    locations: keywordsOf(p, "location"),
    technologies: keywordsOf(p, "tech"),
    employees: parseRange(p.get("employees")),
    flags: flags(p, flagIds) as PeopleQuery["flags"],
  };
}

/** Job titles to match (any of them): at most 5, trimmed, duplicates removed. */
export const MAX_TITLES = 5;
export function titlesOf(p: Params): string[] | undefined {
  return keywordsOf(p, "title");
}
/** Typed keywords of one filter (job titles, locations, technologies): at most 5, trimmed, duplicates removed. */
export function keywordsOf(p: Params, key: string): string[] | undefined {
  const seen = new Set<string>();
  for (const t of (p.get(key) ?? "").split(",")) {
    const v = t.trim().replace(/\s+/g, " ");
    if (v && v.length <= 60) seen.add(v);
  }
  const out = [...seen].slice(0, MAX_TITLES);
  return out.length ? out : undefined;
}

export const PAGE_SIZES = [10, 25, 50, 100] as const;
/** Default results per page (founder, 2026-12-18). */
export const DEFAULT_PAGE_SIZE = 50;
/** Results per page from the URL; anything else is the default. */
export const perPage = (p: Params, fallback: number = DEFAULT_PAGE_SIZE): number => {
  const n = Number(p.get("per"));
  return (PAGE_SIZES as readonly number[]).includes(n) ? n : fallback;
};
/** The sort id from the URL, shape-checked only (the server allowlists it). */
export const sortOf = (p: Params): string | undefined => {
  const s = p.get("sort") ?? "";
  return /^[a-z_]{1,40}$/.test(s) ? s : undefined;
};
/** Keys that aren't filters: kept by "Clear all". */
export const NOT_FILTERS = ["q", "sort", "per"] as const;

export function companyQueryFromParams<K extends string>(p: Params, flagIds: readonly K[]): CompanyQuery {
  const domain = normalizeDomain(p.get("domain") ?? "");
  return {
    text: text(p),
    industries: readFacet(p, "industry"),
    sizeBands: readFacet(p, "size"),
    emirates: readFacet(p, "emirate"),
    countries: readFacet(p, "country"),
    employees: parseRange(p.get("employees")),
    revenue: parseRange(p.get("revenue")),
    founded: parseRange(p.get("founded")),
    domain: domain || undefined,
    flags: flags(p, flagIds) as CompanyQuery["flags"],
  };
}

/** Next query string after one change; empty values remove the key. Keeps every other filter. */
export function withParam(current: string, key: string, value: string): string {
  const next = new URLSearchParams(current);
  if (value) next.set(key, value);
  else next.delete(key);
  return next.toString();
}

/** Include/exclude toggles for one facet value: a value is in at most one of the two lists. */
export function toggleFacet(current: string, key: string, value: string, mode: "include" | "exclude" | "off"): string {
  const p = new URLSearchParams(current);
  const inc = list(p.get(key)).filter((v) => v !== value);
  const exc = list(p.get(`${key}_not`)).filter((v) => v !== value);
  if (mode === "include") inc.push(value);
  if (mode === "exclude") exc.push(value);
  let s = withParam(p.toString(), key, inc.join(","));
  s = withParam(s, `${key}_not`, exc.join(","));
  return s;
}
