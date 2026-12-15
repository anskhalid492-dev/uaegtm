// Phase 3.2 benchmark: the search query suite. Realistic customer searches over the synthetic
// dataset (lean.ts), each timed and metered (rows read as D1 reports them). Runs against any Db, so
// the same suite runs locally on the D1 engine and remotely on the staging benchmark database.

import { metered, newMeter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import { normalizeTerm } from "@/lib/reference/normalize";
import { matcherFromNodes } from "@/lib/search/category-words";
import { D1LocalSearch } from "@/lib/search/d1-local";
import { BENCH_TAXONOMY } from "./lean";
import { runOp, scenarios } from "./scenarios";

export const benchMatcher = () =>
  matcherFromNodes(BENCH_TAXONOMY.map((n) => ({ id: n.id, parent_id: n.parent_id, words: [n.name_en, n.name_ar ?? ""].flatMap((s) => normalizeTerm(s).split(" ")).filter((w) => w.length >= 2) })));

export type Sample = { ms: number; d1Ms: number; rowsRead: number; queries: number; results: number; error?: string };
export type Stats = { runs: number; errors: number; firstError?: string; p50: number; p95: number; p99: number; max: number; meanD1Ms: number; meanRowsRead: number; maxRowsRead: number; meanQueries: number; meanResults: number };
export type CaseResult = { name: string; description: string; cold: Sample; warm: Stats };
export type ConcurrencyResult = { concurrency: number; rounds: number; wallMs: number; throughputPerSec: number; latency: Stats; rowsRead: number };
export type SuiteResult = { size: number; startedAt: string; finishedAt: string; cases: CaseResult[]; concurrency: ConcurrencyResult[]; totalRowsRead: number; note: string };

const pct = (xs: number[], p: number) => (xs.length ? xs[Math.min(xs.length - 1, Math.ceil((p / 100) * xs.length) - 1)] : 0);
export function stats(samples: Sample[]): Stats {
  const ok = samples.filter((s) => !s.error);
  const ms = ok.map((s) => s.ms).sort((a, b) => a - b);
  const mean = (f: (s: Sample) => number) => (ok.length ? Math.round((ok.reduce((a, s) => a + f(s), 0) / ok.length) * 10) / 10 : 0);
  return { runs: samples.length, errors: samples.length - ok.length, firstError: samples.find((s) => s.error)?.error, p50: pct(ms, 50), p95: pct(ms, 95), p99: pct(ms, 99), max: ms[ms.length - 1] ?? 0, meanD1Ms: mean((s) => s.d1Ms), meanRowsRead: mean((s) => s.rowsRead), maxRowsRead: Math.max(0, ...ok.map((s) => s.rowsRead)), meanQueries: mean((s) => s.queries), meanResults: mean((s) => s.results) };
}

type Case = { name: string; description: string; run: (s: D1LocalSearch, k: number) => Promise<number> };

/** The suite: every scenario, plus following the cursor through 20 pages of a popular category. */
export function cases(size: number, seed: number): Case[] {
  const popular = BENCH_TAXONOMY.filter((n) => n.parent_id).map((n) => n.id).slice(0, 5);
  return [
    ...scenarios(size, seed).map((sc) => ({ name: sc.name, description: sc.description, run: async (s: D1LocalSearch, k: number) => (await runOp(s, sc.make(k))).results })),
    {
      name: "deep_pages",
      description: "Popular category, 20 pages of 50 by cursor",
      run: async (s: D1LocalSearch, k: number) => {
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
  ];
}

async function sample(db: Db, run: (s: D1LocalSearch) => Promise<number>): Promise<Sample> {
  const m = newMeter();
  const s = new D1LocalSearch(metered(db, m), async () => new Set(), benchMatcher());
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
  const cold = await sample(db, (s) => c.run(s, 0));
  const warm: Sample[] = [];
  for (let k = 1; k <= runs; k++) warm.push(await sample(db, (s) => c.run(s, k)));
  return { name: c.name, description: c.description, cold, warm: stats(warm) };
}

/** `concurrency` searches at once (a mix of cases), `rounds` times. D1 runs one query at a time per database, so this shows queueing. */
export async function runConcurrent(db: Db, all: Case[], concurrency: number, rounds: number): Promise<ConcurrencyResult> {
  const mix = all.filter((c) => c.name !== "deep_pages");
  const samples: Sample[] = [];
  const t0 = Date.now();
  for (let r = 0; r < rounds; r++) samples.push(...(await Promise.all(Array.from({ length: concurrency }, (_, i) => sample(db, (s) => mix[(r * concurrency + i) % mix.length].run(s, 1000 + r * concurrency + i))))));
  const wallMs = Date.now() - t0;
  return { concurrency, rounds, wallMs, throughputPerSec: Math.round((samples.length / Math.max(wallMs, 1)) * 1000 * 10) / 10, latency: stats(samples), rowsRead: samples.reduce((a, s) => a + s.rowsRead, 0) };
}

/** Upper bound of rows read by one full suite at `size` businesses, for the allowance check before it runs. */
export function suiteReadEstimate(_size: number, runs: number, concurrency: number[], rounds: number): number {
  // Every operation is bounded (search/d1-local.ts): at most ~2 × the results window or the counts
  // budget, whatever the size of the index. 60k per operation is a safe upper bound.
  const perSearch = 60_000;
  const searches = cases(1, 1).length * (runs + 1) + 20 * (runs + 1) + concurrency.reduce((a, c) => a + c * rounds, 0);
  return perSearch * searches;
}
