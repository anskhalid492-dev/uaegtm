// Phase 3.2 search test, measured from the deployed staging application (founder, 2026-12-15): the
// browser drives virtual users against the same protected search path customers use, on the 1M
// synthetic benchmark database. Types and statistics shared by the browser runner and the server.

export type Sample = { scenario: string; group: string; status: number; clientMs: number; serverMs: number; d1Ms: number; guardMs?: number; fresh?: boolean; rowsRead: number; queries: number; error?: string; t: number };
/** guardP95: privacy check; serverMax: slowest server time; fresh: requests that were a new Worker instance's first. */
export type Summary = { n: number; errors: number; busy: number; rateLimited: number; p50: number; p95: number; p99: number; max: number; serverP50: number; serverP95: number; serverMax?: number; d1P95: number; guardP95?: number; fresh?: number; rowsMean: number; rowsMax: number };
export type LevelResult = { users: number; seconds: number; requests: number; throughputPerSec: number; all: Summary; byGroup: Record<string, Summary>; stopped?: string };
export type OverloadResult = { maxUsers: number; firstOverloadAtUsers: number | null; firstOverloadAfterSec: number | null; stoppedBecause: string; recoveryMs: number | null; peakThroughputPerSec: number; all: Summary; steps: { users: number; requests: number; errors: number; busy: number; p95: number }[] };
export type SearchTestRecord = {
  id: string;
  startedAt: string;
  finishedAt: string;
  by: string;
  datasetSize: number;
  single: { scenario: string; group: string; cold: Summary; warm: Summary }[];
  levels: LevelResult[];
  overload: OverloadResult | null;
  rateLimitCheck: { requests: number; limited: number } | null;
  workerCpu?: { requests: number; cpuMs: number; p50Ms: number | null; p99Ms: number | null } | { error: string };
  note: string;
};

const pct = (xs: number[], p: number) => (xs.length ? xs[Math.min(xs.length - 1, Math.max(0, Math.ceil((p / 100) * xs.length) - 1))] : 0);
export function summarize(samples: Sample[]): Summary {
  const ok = samples.filter((s) => s.status === 200);
  const c = ok.map((s) => s.clientMs).sort((a, b) => a - b);
  const sv = ok.map((s) => s.serverMs).sort((a, b) => a - b);
  const d1 = ok.map((s) => s.d1Ms).sort((a, b) => a - b);
  const guard = ok.map((s) => s.guardMs ?? 0).sort((a, b) => a - b);
  const rows = ok.map((s) => s.rowsRead);
  return {
    n: samples.length,
    errors: samples.filter((s) => s.status !== 200 && s.status !== 429 && s.status !== 503).length,
    busy: samples.filter((s) => s.status === 503).length,
    rateLimited: samples.filter((s) => s.status === 429).length,
    p50: pct(c, 50),
    p95: pct(c, 95),
    p99: pct(c, 99),
    max: c[c.length - 1] ?? 0,
    serverP50: pct(sv, 50),
    serverP95: pct(sv, 95),
    serverMax: sv[sv.length - 1] ?? 0,
    d1P95: pct(d1, 95),
    guardP95: pct(guard, 95),
    fresh: ok.filter((s) => s.fresh).length,
    rowsMean: rows.length ? Math.round(rows.reduce((a, b) => a + b, 0) / rows.length) : 0,
    rowsMax: rows.length ? Math.max(...rows) : 0,
  };
}

/** Upper bound of the work one test may do, for the allowance check before it starts. */
export const TEST_PLAN = {
  maxOps: 60_000,
  /** Every operation is bounded (search/d1-local.ts): ≤ 50k rows read. */
  readsPerOp: 50_000,
  cpuMsPerOp: 50,
};
