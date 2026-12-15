// Phase 3.2 benchmark: realistic customer search operations over the synthetic dataset (lean.ts).
// Shared by the local rehearsal (queries.ts, on the D1 engine) and the browser load test against the
// deployed staging application, so both measure the same operations.
//
// Results and counts are separate operations, as the app calls them: results first, counts after.

import type { LocalFacet, LocalQuery, LocalSearchService } from "@/lib/search/types";
import { BENCH_TAXONOMY, benchBusiness } from "./lean";

export type OpGroup = "basic" | "geo" | "combined" | "keyword" | "pagination" | "profile" | "counts";
export type Op =
  | { kind: "results"; query: LocalQuery }
  | { kind: "counts"; query: LocalQuery; facets: LocalFacet[] }
  | { kind: "profile"; id: string };
export type Scenario = { name: string; group: OpGroup; description: string; make: (k: number) => Op };

/** `k` varies the inputs between runs (different words, ids, areas), so repeats are realistic. */
export function scenarios(size: number, seed: number): Scenario[] {
  const cats = BENCH_TAXONOMY.filter((n) => n.parent_id).map((n) => n.id);
  const popular = cats.slice(0, 5);
  const rare = cats.slice(-10);
  const someBusiness = (k: number) => benchBusiness(seed, Math.floor(((k * 2654435761) >>> 0) % size));
  const wordOf = (k: number) => {
    for (let t = 0; t < 20; t++) {
      const w = someBusiness(k + t * 7).terms.find((x) => x.length >= 4 && /^[a-z]+$/.test(x) && x !== "llc");
      if (w) return w;
    }
    return "gold";
  };
  const area = (k: number) => `bench-place-AE-DU-00${1 + (k % 5)}`;
  const multi = (k: number): LocalQuery => ({ emirates: { in: ["AE-DU"] }, categories: { in: [popular[k % 5]] }, flags: { all: ["website", "instagram"] }, status: ["operational"] });
  const r = (query: LocalQuery): Op => ({ kind: "results", query: { limit: 25, ...query } });
  const c = (query: LocalQuery, facets: LocalFacet[]): Op => ({ kind: "counts", query, facets });
  return [
    { name: "browse", group: "basic", description: "Landing page: first 25 businesses, no filter", make: () => r({}) },
    { name: "browse_counts", group: "counts", description: "Landing page counts: total, emirate, category, flags", make: () => c({}, ["emirate", "category", "flags"]) },
    { name: "category", group: "geo", description: "One popular category", make: (k) => r({ categories: { in: [popular[k % 5]] } }) },
    { name: "category_counts", group: "counts", description: "Counts for one category: total, emirate, area", make: (k) => c({ categories: { in: [popular[k % 5]] } }, ["emirate", "place"]) },
    { name: "rare_category", group: "geo", description: "One rare category", make: (k) => r({ categories: { in: [rare[k % 10]] } }) },
    { name: "emirate", group: "geo", description: "One emirate", make: (k) => r({ emirates: { in: [["AE-DU", "AE-AZ", "AE-SH", "AE-UQ"][k % 4]] } }) },
    { name: "emirate_area", group: "geo", description: "Emirate + popular area", make: (k) => r({ emirates: { in: ["AE-DU"] }, places: { in: [area(k)] } }) },
    { name: "emirate_area_counts", group: "counts", description: "Counts for emirate + area: total, category, flags", make: (k) => c({ emirates: { in: ["AE-DU"] }, places: { in: [area(k)] } }, ["category", "flags"]) },
    { name: "emirate_category", group: "combined", description: "Emirate + category", make: (k) => r({ emirates: { in: ["AE-DU"] }, categories: { in: [popular[k % 5]] } }) },
    { name: "multi_filter", group: "combined", description: "Emirate + category + website and Instagram + operational", make: (k) => r(multi(k)) },
    { name: "multi_filter_counts", group: "counts", description: "Counts for the multi-filter: total, category, flags", make: (k) => c(multi(k), ["category", "flags"]) },
    { name: "exclude", group: "combined", description: "Exclude a popular category and an emirate", make: (k) => r({ categories: { out: [popular[k % 5]] }, emirates: { out: ["AE-DU"] } }) },
    { name: "flags_only", group: "combined", description: "Has email and phone, no website", make: () => r({ flags: { all: ["email", "phone"], none: ["website"] } }) },
    { name: "name_prefix", group: "keyword", description: "Keyword: first 3 letters of a name word", make: (k) => r({ text: wordOf(k).slice(0, 3) }) },
    { name: "name_word", group: "keyword", description: "Keyword: a whole name word", make: (k) => r({ text: wordOf(k) }) },
    { name: "two_words", group: "keyword", description: "Keyword: a common word + a name word", make: (k) => r({ text: `golden ${wordOf(k).slice(0, 4)}` }) },
    { name: "category_word", group: "keyword", description: "Keyword matching a category name + emirates", make: (k) => r({ text: ["restaurant", "gym", "salon", "clinic", "trading"][k % 5], emirates: { in: ["AE-DU", "AE-SH"] } }) },
    { name: "arabic_word", group: "keyword", description: "Arabic keyword", make: (k) => r({ text: ["مطعم", "الصقر", "مركز", "النور"][k % 4] }) },
    { name: "keyword_counts", group: "counts", description: "Counts for a keyword: total, emirate", make: (k) => c({ text: wordOf(k) }, ["emirate"]) },
    { name: "profile", group: "profile", description: "Open one business profile", make: (k) => ({ kind: "profile", id: someBusiness(k).locationId }) },
  ];
}

/** Weighted mix for concurrent users: what a customer session mostly does. */
export const MIX: [OpGroup, number][] = [
  ["basic", 0.1],
  ["geo", 0.25],
  ["combined", 0.15],
  ["keyword", 0.2],
  ["counts", 0.15],
  ["pagination", 0.1],
  ["profile", 0.05],
];

/** Runs one operation on a search service; returns what the customer would see. */
export async function runOp(s: LocalSearchService, op: Op): Promise<{ results: number; nextCursor: string | null; partial?: boolean; exhaustive?: boolean; countKind?: string; countSource?: string }> {
  if (op.kind === "results") {
    const r = await s.search(op.query);
    return { results: r.items.length, nextCursor: r.nextCursor, partial: r.partial, exhaustive: r.exhaustive };
  }
  if (op.kind === "counts") {
    const r = await s.counts(op.query, op.facets);
    return { results: r.total.value, nextCursor: null, countKind: r.total.kind, countSource: r.source };
  }
  return { results: (await s.profile(op.id)) ? 1 : 0, nextCursor: null };
}
