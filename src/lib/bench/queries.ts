// Phase 3.2 benchmark: the search query suite. Realistic customer searches over the synthetic
// dataset (lean.ts), each timed and metered (rows read as D1 reports them). Runs against any Db, so
// the same suite runs locally on the D1 engine and remotely on the staging benchmark database.

import { metered, newMeter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import { normalizeTerm } from "@/lib/reference/normalize";
import { matcherFromNodes } from "@/lib/search/category-words";
import { D1LocalSearch } from "@/lib/search/d1-local";
import type { LocalQuery } from "@/lib/search/types";
import { BENCH_TAXONOMY, benchBusiness } from "./lean";

export const benchMatcher = () =>
  matcherFromNodes(BENCH_TAXONOMY.map((n) => ({ id: n.id, parent_id: n.parent_id, words: [n.name_en, n.name_ar ?? ""].flatMap((s) => normalizeTerm(s).split(" ")).filter((w) => w.length >= 2) })));

export type Sample = { ms: number; d1Ms: number; rowsRead: number; queries: number; results: number; error?: string };
export type Stats = { runs: number; errors: number; p50: number; p95: number; p99: number; max: number; meanD1Ms: number; meanRowsRead: number; maxRowsRead: number; meanQueries: number; meanResults: number };
export type CaseResult = { name: string; description: string; cold: Sample; warm: Stats };
export type ConcurrencyResult = { concurrency: number; rounds: number; wallMs: number; throughputPerSec: number; latency: Stats; rowsRead: number };
export type SuiteResult = { size: number; startedAt: string; finishedAt: string; cases: CaseResult[]; concurrency: ConcurrencyResult[]; totalRowsRead: number; note: string };

const pct = (xs: number[], p: number) => (xs.length ? xs[Math.min(xs.length - 1, Math.ceil((p / 100) * xs.length) - 1)] : 0);
export function stats(samples: Sample[]): Stats {
  const ok = samples.filter((s) => !s.error);
  const ms = ok.map((s) => s.ms).sort((a, b) => a - b);
  const mean = (f: (s: Sample) => number) => (ok.length ? Math.round((ok.reduce((a, s) => a + f(s), 0) / ok.length) * 10) / 10 : 0);
  return { runs: samples.length, errors: samples.length - ok.length, p50: pct(ms, 50), p95: pct(ms, 95), p99: pct(ms, 99), max: ms[ms.length - 1] ?? 0, meanD1Ms: mean((s) => s.d1Ms), meanRowsRead: mean((s) => s.rowsRead), maxRowsRead: Math.max(0, ...ok.map((s) => s.rowsRead)), meanQueries: mean((s) => s.queries), meanResults: mean((s) => s.results) };
}

type Case = { name: string; description: string; counts?: "live"; run: (s: D1LocalSearch, k: number) => Promise<number> };

/** The cases. `k` varies the inputs between runs (different words, ids, places) so repeats are realistic. */
export function cases(size: number, seed: number): Case[] {
  const cats = BENCH_TAXONOMY.filter((n) => n.parent_id).map((n) => n.id);
  const popular = cats.slice(0, 5);
  const rare = cats.slice(-10);
  const someBusiness = (k: number) => benchBusiness(seed, Math.floor(((k * 2654435761) >>> 0) % size));
  const wordOf = (k: number) => {
    for (let t = 0; t < 20; t++) {
      const b = someBusiness(k + t * 7);
      const w = b.terms.find((x) => x.length >= 4 && /^[a-z]+$/.test(x) && x !== "llc");
      if (w) return w;
    }
    return "gold";
  };
  const search = (q: LocalQuery) => (s: D1LocalSearch) => s.search(q).then((r) => r.items.length);
  const multi = (k: number): LocalQuery => ({ emirates: { in: ["AE-DU"] }, categories: { in: [popular[k % 5]] }, flags: { all: ["website", "instagram"] }, status: ["operational"], limit: 25, total: true, facets: ["category", "flags"] });
  return [
    { name: "browse_all", description: "No filters, first page, total + emirate/category/flags counts (landing page)", run: (s) => search({ limit: 25, total: true, facets: ["emirate", "category", "flags"] })(s) },
    { name: "browse_all_live", description: "Same as browse_all with every count computed live (before the precomputed-counts optimisation)", counts: "live", run: (s) => search({ limit: 25, total: true, facets: ["emirate", "category", "flags"] })(s) },
    { name: "name_prefix", description: "Keyword: first 3 letters of a business name word", run: (s, k) => search({ text: wordOf(k).slice(0, 3), limit: 25, total: true })(s) },
    { name: "name_word", description: "Keyword: a whole name word, with counts", run: (s, k) => search({ text: wordOf(k), limit: 25, total: true, facets: ["emirate", "category"] })(s) },
    { name: "two_words", description: "Keyword: two words (common word + name word)", run: (s, k) => search({ text: `golden ${wordOf(k).slice(0, 4)}`, limit: 25 })(s) },
    { name: "category_word", description: "Keyword that matches a category name (\"restaurant\", \"gym\"…) + emirate", run: (s, k) => search({ text: ["restaurant", "gym", "salon", "clinic", "trading"][k % 5], emirates: { in: ["AE-DU", "AE-SH"] }, limit: 25, total: true })(s) },
    { name: "arabic_word", description: "Arabic keyword", run: (s, k) => search({ text: ["مطعم", "الصقر", "مركز", "النور"][k % 4], limit: 25, total: true })(s) },
    { name: "popular_category", description: "Popular category, with counts", run: (s, k) => search({ categories: { in: [popular[k % 5]] }, limit: 25, total: true, facets: ["emirate", "place"] })(s) },
    { name: "popular_category_live", description: "Same as popular_category with counts computed live", counts: "live", run: (s, k) => search({ categories: { in: [popular[k % 5]] }, limit: 25, total: true, facets: ["emirate", "place"] })(s) },
    { name: "rare_category", description: "Rare category, with counts", run: (s, k) => search({ categories: { in: [rare[k % 10]] }, limit: 25, total: true, facets: ["emirate"] })(s) },
    { name: "emirate_area", description: "Emirate + popular area, with counts", run: (s, k) => search({ emirates: { in: ["AE-DU"] }, places: { in: [`bench-place-AE-DU-00${1 + (k % 5)}`] }, limit: 25, total: true, facets: ["category"] })(s) },
    { name: "small_emirate", description: "Small emirate (Umm Al Quwain), with counts", run: (s) => search({ emirates: { in: ["AE-UQ"] }, limit: 25, total: true, facets: ["category"] })(s) },
    { name: "multi_filter", description: "Emirate + category + has website and Instagram + operational, with counts", run: (s, k) => search(multi(k))(s) },
    { name: "exclude", description: "Exclude a popular category and an emirate", run: (s, k) => search({ categories: { out: [popular[k % 5]] }, emirates: { out: ["AE-DU"] }, limit: 25, total: true })(s) },
    { name: "flags_only", description: "Has email and phone, no website", run: (s) => search({ flags: { all: ["email", "phone"], none: ["website"] }, limit: 25, total: true })(s) },
    {
      name: "deep_pages",
      description: "Popular category, 20 pages of 50 by cursor",
      run: async (s, k) => {
        let cursor: string | undefined;
        let n = 0;
        for (let p = 0; p < 20; p++) {
          const r = await s.search({ categories: { in: [popular[k % 5]] }, limit: 50, cursor });
          n += r.items.length;
          if (!r.nextCursor) break;
          cursor = r.nextCursor;
        }
        return n;
      },
    },
    {
      name: "saved_search",
      description: "Re-run a saved multi-filter search and open page 2 (no saved-search feature yet: simulated)",
      run: async (s, k) => {
        const first = await s.search(multi(k));
        return first.nextCursor ? (await s.search({ ...multi(k), cursor: first.nextCursor, total: false, facets: [] })).items.length : first.items.length;
      },
    },
    { name: "profile", description: "Open one business profile", run: async (s, k) => ((await s.profile(someBusiness(k).locationId)) ? 1 : 0) },
  ];
}

async function sample(db: Db, run: (s: D1LocalSearch) => Promise<number>, counts?: "live"): Promise<Sample> {
  const m = newMeter();
  const s = new D1LocalSearch(metered(db, m), async () => new Set(), benchMatcher(), { counts: counts ?? "auto" });
  const t0 = Date.now();
  try {
    const results = await run(s);
    return { ms: Date.now() - t0, d1Ms: Math.round(m.d1Ms * 10) / 10, rowsRead: m.rowsRead, queries: m.queries, results };
  } catch (e) {
    return { ms: Date.now() - t0, d1Ms: m.d1Ms, rowsRead: m.rowsRead, queries: m.queries, results: 0, error: e instanceof Error ? e.message.slice(0, 200) : "error" };
  }
}

/** One case: the first run is "cold" (first time this query shape runs after loading), then `runs` warm repeats. */
export async function runCase(db: Db, c: Case, runs: number): Promise<CaseResult> {
  const cold = await sample(db, (s) => c.run(s, 0), c.counts);
  const warm: Sample[] = [];
  for (let k = 1; k <= runs; k++) warm.push(await sample(db, (s) => c.run(s, k), c.counts));
  return { name: c.name, description: c.description, cold, warm: stats(warm) };
}

/** `concurrency` searches at once (a mix of cases), `rounds` times. D1 runs one query at a time per database, so this shows queueing. */
export async function runConcurrent(db: Db, all: Case[], concurrency: number, rounds: number): Promise<ConcurrencyResult> {
  const mix = all.filter((c) => !c.counts && !["browse_all", "deep_pages"].includes(c.name));
  const samples: Sample[] = [];
  const t0 = Date.now();
  for (let r = 0; r < rounds; r++) samples.push(...(await Promise.all(Array.from({ length: concurrency }, (_, i) => sample(db, (s) => mix[(r * concurrency + i) % mix.length].run(s, 1000 + r * concurrency + i))))));
  const wallMs = Date.now() - t0;
  return { concurrency, rounds, wallMs, throughputPerSec: Math.round((samples.length / Math.max(wallMs, 1)) * 1000 * 10) / 10, latency: stats(samples), rowsRead: samples.reduce((a, s) => a + s.rowsRead, 0) };
}

/** Upper bound of rows read by one full suite at `size` businesses, for the allowance check before it runs. */
export function suiteReadEstimate(size: number, runs: number, concurrency: number[], rounds: number): number {
  // Worst case per search: every facet and the total scan the whole index (4 full passes) plus paging.
  const perSearch = size * 5 + 5_000;
  const searches = cases(1, 1).length * (runs + 1) + 20 * (runs + 1) + concurrency.reduce((a, c) => a + c * rounds, 0);
  return perSearch * searches;
}
