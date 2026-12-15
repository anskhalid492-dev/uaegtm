// Phase 3.2 benchmark runs (C-50): the search load (synthetic businesses in batches of 100k up to
// 1M, with the query suite at 100k, 500k and 1M) and the 20k full-pipeline run. Staging only, on the
// two benchmark databases; production and the normal staging databases are never written (the
// pipeline run only registers its synthetic source and import job in the staging core database).
//
// Cost safety:
// - Nothing starts without an admin pressing Start (Admin → System → Benchmark).
// - Before every batch and every suite the whole account's usage is read and checked with the 20%
//   margin (usage/guard.ts), counting our own recent work that analytics may not show yet. If usage
//   can't be read, or the plan doesn't fit, the run pauses itself.
// - A new billing cycle pauses the run until an admin approves continuing in it.
// - Per chunk, measured writes are compared with the plan; 20% over the plan pauses the run.
//
// Each function takes a step runner, so the Workflow makes every part a durable, retryable step.
// Every step is idempotent (deterministic ids, INSERT OR IGNORE), so a retried step is harmless.

import { metered, newMeter, type Meter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import type { ContactKeys } from "@/lib/identity/crypto";
import { processChunk, type PipelineBucket } from "@/lib/imports/pipeline";
import { finishRun, loadPlan, startImport, startValidation } from "@/lib/imports/runs";
import { addSyntheticFile, createSyntheticJob, finishSyntheticJob } from "@/lib/imports/synthetic-job";
import { normalizeChunk, startNormalize, type HistoryStore } from "@/lib/normalize/batch";
import { publishBatch } from "@/lib/normalize/publish";
import type { JournalStore } from "@/lib/privacy/journal";
import type { PrivacyCtx } from "@/lib/privacy/suppression";
import { refreshCounts } from "@/lib/search/local-counts";
import { generateFitness } from "@/lib/synthetic/fitness";
import type { Metric } from "@/lib/usage/allowances";
import type { UsageResult } from "@/lib/usage/from-env";
import { decide, type Amounts, type Decision } from "@/lib/usage/guard";
import { benchBusiness, bulkInsertStatements } from "./lean";
import { cases, runCase, runConcurrent, suiteReadEstimate, type CaseResult, type ConcurrencyResult } from "./queries";

export const BENCH = {
  seed: 3202,
  target: 1_000_000,
  batch: 100_000,
  chunk: 5_000,
  insertBatch: 200, // keeps each JSON parameter well under 100 KB
  suiteAt: [100_000, 500_000, 1_000_000],
  runs: 30,
  liveRuns: 8,
  concurrency: [10, 50],
  pipelineFiles: 10,
  pipelineFileRows: 2_000,
  /** Plan before anything was measured remotely: the local D1-engine measurements (2026-12-15), +25%. */
  initial: { writes: 14.74 * 1.25, reads: 2 * 1.25, bytes: 1030 * 1.25 },
  pipelineInitial: { writes: 48.7 * 1.25, reads: 1100, bytes: 16_000 },
  /** Our own measured work this recent is added to the analytics reading (analytics can lag). */
  unreportedWindowMs: 2 * 3600_000,
};
export type BenchConfig = typeof BENCH;

export type Step = <T>(name: string, fn: () => Promise<T>) => Promise<T>;
export type Store = PipelineBucket & JournalStore & HistoryStore;
const text = async (o: { arrayBuffer(): Promise<ArrayBuffer> }) => new TextDecoder().decode(await o.arrayBuffer());
export type BenchDeps = {
  core: Db;
  local: Db;
  identity: Db;
  store: Store;
  usage: () => Promise<UsageResult>;
  dbIds: { local: string; identity: string };
  actor: string;
  /** Pipeline run only. */
  privacy?: PrivacyCtx;
  contactKeys?: ContactKeys;
  now?: () => Date;
  /** Smaller sizes for tests; the real run uses BENCH. */
  config?: Partial<BenchConfig>;
};
const cfg = (deps: { config?: Partial<BenchConfig> }): BenchConfig => ({ ...BENCH, ...deps.config });

const STATE_KEY = "benchmarks/phase-3.2/state.json";
const CONTROL_KEY = "benchmarks/phase-3.2/control.json";

type Work = { at: string; writes: number; reads: number };
export type BatchRecord = { from: number; to: number; startedAt: string; finishedAt: string; ms: number; writes: number; reads: number; sizeAfter: number | null; writesPerBusiness: number; bytesPerBusiness: number | null; perSecond: number; countsRefresh: { status: string; rowsScanned: number; countsWritten: number; ms: number } };
export type SuiteRecord = { size: number; visible: number; startedAt: string; finishedAt: string; cases: CaseResult[]; concurrency: ConcurrencyResult[]; rowsRead: number };
export type DecisionRecord = { at: string; for: string; go: boolean; reasons: string[]; estimatedChargesUsd: number; lines: { metric: Metric; used: number | null; projected: number | null; limit: number }[]; databases: Decision["databaseLines"] };
export type PipelineRecord = {
  status: "running" | "finished" | "failed";
  sourceId: string;
  jobId: string;
  batchId?: string;
  rows: number;
  phases: { name: string; ms: number; steps: number; records: number; perSecond: number; writes: { core: number; local: number; identity: number }; reads: { core: number; local: number; identity: number } }[];
  sizes?: { local: number | null; identity: number | null };
  error?: string;
  startedAt: string;
  finishedAt?: string;
};
export type BenchState = {
  status: "idle" | "running" | "paused" | "finished" | "failed";
  message: string | null;
  loaded: number;
  instanceId: string | null;
  batches: BatchRecord[];
  suites: SuiteRecord[];
  decisions: DecisionRecord[];
  pipeline: PipelineRecord | null;
  work: Work[];
  /** Browser search tests against the deployed staging app (summaries; full results in R2). */
  searchTests?: { id: string; startedAt: string; finishedAt: string; summary: string }[];
  updatedAt: string;
};
export type Control = { pause: boolean; approvedPeriodStart: string | null; by: string; at: string };

export const emptyState = (): BenchState => ({ status: "idle", message: null, loaded: 0, instanceId: null, batches: [], suites: [], decisions: [], pipeline: null, work: [], updatedAt: new Date(0).toISOString() });

export async function readState(store: Store): Promise<BenchState> {
  const o = await store.get(STATE_KEY);
  return o ? { ...emptyState(), ...(JSON.parse(await text(o)) as BenchState) } : emptyState();
}
async function writeState(deps: BenchDeps, change: (s: BenchState) => void): Promise<BenchState> {
  const s = await readState(deps.store);
  change(s);
  s.updatedAt = (deps.now?.() ?? new Date()).toISOString();
  await deps.store.put(STATE_KEY, JSON.stringify(s));
  return s;
}
async function setStatus(deps: BenchDeps, status: BenchState["status"], message: string | null): Promise<true> {
  await writeState(deps, (s) => {
    s.status = status;
    s.message = message;
  });
  return true;
}

export async function readControl(store: Store): Promise<Control | null> {
  const o = await store.get(CONTROL_KEY);
  return o ? (JSON.parse(await text(o)) as Control) : null;
}
export async function writeControl(store: Store, c: Control) {
  await store.put(CONTROL_KEY, JSON.stringify(c));
}

const meterSum = (ms: Meter[]) => ms.reduce((a, m) => ({ ...a, rowsRead: a.rowsRead + m.rowsRead, rowsWritten: a.rowsWritten + m.rowsWritten, queries: a.queries + m.queries, d1Ms: a.d1Ms + m.d1Ms, sizeAfter: m.sizeAfter ?? a.sizeAfter }), newMeter());

/** Measured cost per business so far (never below the initial plan, which carries a 25% margin). */
function perBusiness(C: BenchConfig, s: BenchState) {
  const n = s.batches.reduce((a, b) => a + (b.to - b.from), 0);
  const w = s.batches.reduce((a, b) => a + b.writes, 0);
  const r = s.batches.reduce((a, b) => a + b.reads, 0);
  const last = s.batches.at(-1);
  return {
    writes: Math.max(C.initial.writes, n ? (w / n) * 1.1 : 0),
    reads: Math.max(C.initial.reads, n ? (r / n) * 1.1 : 0),
    bytes: Math.max(C.initial.bytes, last?.bytesPerBusiness ? last.bytesPerBusiness * 1.1 : 0),
  };
}

/** Reads usage and decides whether `add` still fits (whole account, 20% margin). Pauses the run if not. */
async function check(deps: BenchDeps, what: string, add: Amounts, dbAdd: Record<string, number>): Promise<{ go: boolean; reason?: string }> {
  const C = cfg(deps);
  const now = deps.now?.() ?? new Date();
  const control = await readControl(deps.store);
  const pause = async (message: string) => {
    await writeState(deps, (s) => {
      s.status = "paused";
      s.message = message;
    });
    return { go: false, reason: message };
  };
  if (control?.pause) return pause("Paused by an admin.");
  const u = await deps.usage();
  if (!u.ok) return pause(`Usage could not be read (${u.reason}), so the run paused instead of assuming capacity is available.`);
  if (!u.cycleKnown) return pause("The billing cycle day isn't configured (BILLING_CYCLE_DAY), so the run paused.");
  if (!control?.approvedPeriodStart || control.approvedPeriodStart !== u.reading.period.start)
    return pause(`A new billing cycle started on ${u.reading.period.start.slice(0, 10)}. The run continues in it only after an admin approves it.`);
  const state = await readState(deps.store);
  const recent = state.work.filter((w) => now.getTime() - new Date(w.at).getTime() < C.unreportedWindowMs);
  const unreported: Amounts = { d1RowsWritten: recent.reduce((a, w) => a + w.writes, 0), d1RowsRead: recent.reduce((a, w) => a + w.reads, 0) };
  const d = decide(u.reading, { add, unreported, databases: dbAdd }, { now });
  const rec: DecisionRecord = { at: now.toISOString(), for: what, go: d.go, reasons: d.reasons, estimatedChargesUsd: d.estimatedChargesUsd, lines: d.lines.map((l) => ({ metric: l.metric, used: l.used, projected: l.projected, limit: l.limit })), databases: d.databaseLines };
  await writeState(deps, (s) => {
    s.decisions = [...s.decisions, rec].slice(-30);
  });
  if (!d.go) return pause(`Paused before ${what}: ${d.reasons.join("; ")}`);
  return { go: true };
}

// ── Search load ──────────────────────────────────────────────────────────────────────────────────

async function loadChunk(deps: BenchDeps, from: number, n: number, batchId: string): Promise<Meter & { ms: number }> {
  const C = cfg(deps);
  const m = newMeter();
  const db = metered(deps.local, m);
  const at = (deps.now?.() ?? new Date()).toISOString();
  const t0 = Date.now();
  for (let i = 0; i < n; i += C.insertBatch) {
    const docs = Array.from({ length: Math.min(C.insertBatch, n - i) }, (_, k) => benchBusiness(C.seed, from + i + k));
    await db.batch(bulkInsertStatements(db, docs, batchId, at));
  }
  return { ...m, ms: Date.now() - t0 };
}

export async function runLoad(deps: BenchDeps, step: Step): Promise<void> {
  const C = cfg(deps);
  await step("mark running", () => setStatus(deps, "running", null));
  let loaded = await step("read progress", async () => (await readState(deps.store)).loaded);
  for (;;) {
    // A suite due at this size runs before anything more is loaded (also after a pause or restart).
    if ((C.suiteAt as readonly number[]).includes(loaded)) {
      const done = await step(`suite done ${loaded}`, async () => (await readState(deps.store)).suites.some((x) => x.size === loaded));
      if (!done && !(await runSuite(deps, step, loaded))) return;
    }
    if (loaded >= C.target) break;
    const from = loaded;
    const to = Math.min(from + C.batch, C.target);
    const state = await step(`plan ${from}`, () => readState(deps.store));
    const per = perBusiness(C, state);
    const n = to - from;
    const suiteNext = (C.suiteAt as readonly number[]).includes(to);
    const add: Amounts = {
      d1RowsWritten: per.writes * n,
      d1RowsRead: per.reads * n + to + (suiteNext ? suiteReadEstimate(to, C.runs, [...C.concurrency], 1) : 0), // + the counts refresh pass
      d1StorageBytes: per.bytes * n,
      workflowSteps: n / C.chunk + 40,
      workersRequests: 200,
      workersCpuMs: 120_000,
      r2ClassA: 60,
      r2ClassB: 60,
    };
    const ok = await step(`check before ${from}`, () => check(deps, `loading businesses ${from + 1}–${to}`, add, { [deps.dbIds.local]: per.bytes * n }));
    if (!ok.go) return;
    const startedAt = (deps.now?.() ?? new Date()).toISOString();
    const meters: (Meter & { ms: number })[] = [];
    for (let c = from; c < to; c += C.chunk) {
      const r = await step(`load ${c}`, async () => {
        const m = await loadChunk(deps, c, Math.min(C.chunk, to - c), `bench-${from}`);
        const loadedNow = c + Math.min(C.chunk, to - c);
        await writeState(deps, (s) => {
          s.loaded = Math.max(s.loaded, loadedNow);
          s.work = [...s.work, { at: (deps.now?.() ?? new Date()).toISOString(), writes: m.rowsWritten, reads: m.rowsRead }].slice(-400);
        });
        return m;
      });
      meters.push(r);
      // Writes per business far above the plan: stop before the plan stops being true.
      if (r.rowsWritten / Math.min(C.chunk, to - c) > per.writes * 1.2) {
        await step(`over plan ${c}`, () => setStatus(deps, "paused", `Paused: ${(r.rowsWritten / Math.min(C.chunk, to - c)).toFixed(1)} writes per business measured, above the plan of ${per.writes.toFixed(1)}.`));
        return;
      }
    }
    await step(`finish ${to}`, async () => {
      const m = newMeter();
      const t0 = Date.now();
      const refresh = await refreshCounts(metered(deps.local, m));
      const refreshMs = Date.now() - t0;
      await deps.local.prepare("PRAGMA optimize").run();
      const total = meterSum(meters);
      const size = total.sizeAfter;
      const ms = meters.reduce((a, x) => a + x.ms, 0);
      const rec: BatchRecord = {
        from,
        to,
        startedAt,
        finishedAt: (deps.now?.() ?? new Date()).toISOString(),
        ms,
        writes: total.rowsWritten + m.rowsWritten,
        reads: total.rowsRead + m.rowsRead,
        sizeAfter: size,
        writesPerBusiness: +(total.rowsWritten / n).toFixed(2),
        bytesPerBusiness: size ? Math.round(size / to) : null,
        perSecond: Math.round(n / Math.max(ms / 1000, 0.001)),
        countsRefresh: { ...refresh, ms: refreshMs },
      };
      await writeState(deps, (s) => {
        s.batches = [...s.batches.filter((b) => b.from !== from), rec];
        s.loaded = Math.max(s.loaded, to);
        s.work = [...s.work, { at: rec.finishedAt, writes: m.rowsWritten, reads: m.rowsRead }].slice(-400);
      });
      return true;
    });
    loaded = to;
  }
  await step("mark finished", async () => {
    const s = await readState(deps.store);
    return s.loaded >= C.target ? setStatus(deps, "finished", "Loaded 1M and ran every suite.") : setStatus(deps, "paused", s.message);
  });
}

async function runSuite(deps: BenchDeps, step: Step, size: number): Promise<boolean> {
  const C = cfg(deps);
  const ok = await step(`check suite ${size}`, () => check(deps, `the query suite at ${size}`, { d1RowsRead: suiteReadEstimate(size, C.runs, [...C.concurrency], 1), workflowSteps: 40, workersRequests: 200, workersCpuMs: 120_000, r2ClassA: 40, r2ClassB: 40 }, {}));
  if (!ok.go) return false;
  const startedAt = (deps.now?.() ?? new Date()).toISOString();
  const all = cases(size, C.seed);
  const results: CaseResult[] = [];
  for (const c of all) results.push(await step(`suite ${size} ${c.name}`, () => runCase(deps.local, c, c.name === "deep_pages" ? C.liveRuns : C.runs)));
  const conc: ConcurrencyResult[] = [];
  for (const k of C.concurrency) conc.push(await step(`suite ${size} concurrency ${k}`, () => runConcurrent(deps.local, all, k, k >= 50 ? 1 : 3)));
  await step(`suite ${size} save`, async () => {
    const visible = (await deps.local.prepare("SELECT COUNT(*) AS n FROM search_local WHERE visible = 1").first<{ n: number }>())?.n ?? 0;
    const rowsRead = results.reduce((a, r) => a + r.cold.rowsRead + r.warm.meanRowsRead * r.warm.runs, 0) + conc.reduce((a, c) => a + c.rowsRead, 0);
    const rec: SuiteRecord = { size, visible, startedAt, finishedAt: (deps.now?.() ?? new Date()).toISOString(), cases: results, concurrency: conc, rowsRead };
    await deps.store.put(`benchmarks/phase-3.2/suite-${size}.json`, JSON.stringify(rec, null, 1));
    await writeState(deps, (s) => {
      s.suites = [...s.suites.filter((x) => x.size !== size), rec];
      s.work = [...s.work, { at: rec.finishedAt, writes: 0, reads: rowsRead + visible }].slice(-400);
    });
    return true;
  });
  return true;
}

// ── Recompute precomputed counts on the loaded data (after the count scopes change; no reload) ──

export async function runRefreshCounts(deps: BenchDeps, step: Step): Promise<void> {
  const ok = await step("check refresh", () => check(deps, "recomputing the precomputed counts", { d1RowsRead: 2_500_000, d1RowsWritten: 400_000, d1StorageBytes: 50_000_000, workflowSteps: 10, workersRequests: 20, workersCpuMs: 120_000, r2ClassA: 10, r2ClassB: 10 }, { [deps.dbIds.local]: 50_000_000 }));
  if (!ok.go) return;
  await step("refresh counts started", () => setStatus(deps, "running", "Recomputing counts: reading every business (about 2–5 minutes at 1M)…"));
  await step("refresh counts", async () => {
    const m = newMeter();
    const db = metered(deps.local, m);
    const t0 = Date.now();
    // Mark the index changed so every scope (including new ones) is recomputed from the rows.
    await db.prepare("UPDATE search_local_state SET version = version + 1 WHERE id = 1").run();
    const r = await refreshCounts(db);
    await deps.local.prepare("PRAGMA optimize").run();
    await writeState(deps, (s) => {
      s.status = s.loaded >= cfg(deps).target ? "finished" : "idle";
      s.message = `Counts recomputed: ${r.rowsScanned.toLocaleString("en-US")} rows scanned, ${r.countsWritten.toLocaleString("en-US")} counts written, ${Math.round((Date.now() - t0) / 1000)} s, ${m.rowsRead.toLocaleString("en-US")} rows read, ${m.rowsWritten.toLocaleString("en-US")} rows written.`;
      s.work = [...s.work, { at: new Date().toISOString(), writes: m.rowsWritten, reads: m.rowsRead }].slice(-400);
    });
    return true;
  });
}

// ── Rebuild the keyword index in name order (migration local/0008) on the loaded data, in chunks ──

const WORDS_CHUNK = 20_000;

export async function runRebuildWords(deps: BenchDeps, step: Step): Promise<void> {
  // ~2.6 keywords per business at 1M: ~2.6M rows written, ~3.6M rows read (rows + keyword lists).
  const ok = await step("check rebuild words", () => check(deps, "rebuilding the keyword index", { d1RowsRead: 4_000_000, d1RowsWritten: 3_000_000, d1StorageBytes: 200_000_000, workflowSteps: 70, workersRequests: 100, workersCpuMs: 120_000, r2ClassA: 200, r2ClassB: 200 }, { [deps.dbIds.local]: 200_000_000 }));
  if (!ok.go) return;
  const maxDoc = await step("rebuild words: size", async () => (await deps.local.prepare("SELECT COALESCE(MAX(doc), 0) AS n FROM search_local").first<{ n: number }>())?.n ?? 0);
  const t0 = Date.now();
  let writes = 0;
  let reads = 0;
  for (let from = 0; from < maxDoc; from += WORDS_CHUNK) {
    // An admin pause is honoured between chunks (the index is consistent at every chunk boundary).
    const paused = await step(`rebuild words: control ${from}`, async () => (await readControl(deps.store))?.pause ?? false);
    if (paused) {
      await step(`rebuild words: paused ${from}`, () => setStatus(deps, "paused", `Keyword index rebuild paused at business ${from.toLocaleString("en-US")} of ${maxDoc.toLocaleString("en-US")}. Start it again to continue (finished chunks are skipped).`));
      return;
    }
    const r = await step(`rebuild words ${from}`, async () => {
      const m = newMeter();
      // INSERT OR IGNORE: a retried or resumed chunk writes nothing it already wrote.
      await metered(deps.local, m)
        .prepare("INSERT OR IGNORE INTO search_local_words (term, sort_key, doc) SELECT j.value, s.sort_key, s.doc FROM search_local s, json_each(s.terms) j WHERE s.doc > ? AND s.doc <= ?")
        .bind(from, from + WORDS_CHUNK)
        .run();
      await setStatus(deps, "running", `Rebuilding the keyword index: ${Math.min(from + WORDS_CHUNK, maxDoc).toLocaleString("en-US")} of ${maxDoc.toLocaleString("en-US")} businesses…`);
      await writeState(deps, (s) => {
        s.work = [...s.work, { at: new Date().toISOString(), writes: m.rowsWritten, reads: m.rowsRead }].slice(-400);
      });
      return { writes: m.rowsWritten, reads: m.rowsRead };
    });
    writes += r.writes;
    reads += r.reads;
  }
  await step("rebuild words: finish", async () => {
    await deps.local.prepare("PRAGMA optimize").run();
    const size = (await deps.local.prepare("SELECT COUNT(*) AS n FROM search_local_words").run()) as unknown as { meta?: { size_after?: number } };
    const n = (await deps.local.prepare("SELECT COUNT(*) AS n FROM search_local_words").first<{ n: number }>())?.n ?? 0;
    await writeState(deps, (s) => {
      s.status = s.loaded >= cfg(deps).target ? "finished" : "idle";
      s.message = `Keyword index rebuilt: ${n.toLocaleString("en-US")} keyword entries for ${maxDoc.toLocaleString("en-US")} businesses, ${writes.toLocaleString("en-US")} rows written, ${reads.toLocaleString("en-US")} rows read, ${Math.round((Date.now() - t0) / 1000)} s${size.meta?.size_after ? `, database ${(size.meta.size_after / 1e9).toFixed(2)} GB` : ""}.`;
    });
    return true;
  });
}

// ── 20k full pipeline ────────────────────────────────────────────────────────────────────────────

async function deterministicUuid(seed: string): Promise<string> {
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export async function runPipeline(deps: BenchDeps, step: Step): Promise<void> {
  const C = cfg(deps);
  if (!deps.privacy || !deps.contactKeys) throw new Error("Privacy and contact keys are required");
  const rows = C.pipelineFiles * C.pipelineFileRows;
  const ok = await step("check pipeline", () =>
    check(deps, `the ${rows / 1000}k pipeline run`, { d1RowsWritten: C.pipelineInitial.writes * rows, d1RowsRead: C.pipelineInitial.reads * rows, d1StorageBytes: C.pipelineInitial.bytes * rows, workflowSteps: 1000, workersRequests: 2000, workersCpuMs: 600_000, r2ClassA: 2000, r2ClassB: 2000 }, { [deps.dbIds.local]: 12_000 * rows, [deps.dbIds.identity]: 4_000 * rows }),
  );
  if (!ok.go) return;
  const admin = { email: deps.actor };
  const ids = await step("pipeline setup", async () => {
    const s = await readState(deps.store);
    if (s.pipeline?.jobId) return { sourceId: s.pipeline.sourceId, jobId: s.pipeline.jobId };
    const r = await createSyntheticJob(deps.core, `Benchmark 3.2 synthetic pipeline (${rows / 1000}k)`, "Phase 3.2 benchmark: generated, fictional records. Loaded only into the staging benchmark databases.", admin);
    await writeState(deps, (st) => {
      st.pipeline = { status: "running", sourceId: r.sourceId, jobId: r.jobId, rows, phases: [], startedAt: new Date().toISOString() };
      st.status = "running";
      st.message = "Pipeline benchmark running";
    });
    return r;
  });
  const phases: PipelineRecord["phases"] = [];
  const meters = () => ({ core: newMeter(), local: newMeter(), identity: newMeter() });
  type M = ReturnType<typeof meters>;
  const wrap = (m: M) => ({ core: metered(deps.core, m.core), local: metered(deps.local, m.local), identity: metered(deps.identity, m.identity) });
  const phase = async (name: string, records: number, run: (count: (r: { m: M; ms: number }) => void) => Promise<void>) => {
    const acc = { ms: 0, steps: 0, m: meters() };
    await run((r) => {
      acc.ms += r.ms;
      acc.steps++;
      for (const k of ["core", "local", "identity"] as const) {
        acc.m[k].rowsRead += r.m[k].rowsRead;
        acc.m[k].rowsWritten += r.m[k].rowsWritten;
        acc.m[k].sizeAfter = r.m[k].sizeAfter ?? acc.m[k].sizeAfter;
      }
    });
    phases.push({ name, ms: acc.ms, steps: acc.steps, records, perSecond: Math.round(records / Math.max(acc.ms / 1000, 0.001)), writes: { core: acc.m.core.rowsWritten, local: acc.m.local.rowsWritten, identity: acc.m.identity.rowsWritten }, reads: { core: acc.m.core.rowsRead, local: acc.m.local.rowsRead, identity: acc.m.identity.rowsRead } });
    const last = phases[phases.length - 1];
    await step(`record ${name}`, async () => {
      await writeState(deps, (s) => {
        if (!s.pipeline) return;
        s.pipeline.phases = [...phases];
        s.work = [...s.work, { at: new Date().toISOString(), writes: last.writes.core + last.writes.local + last.writes.identity, reads: last.reads.core + last.reads.local + last.reads.identity }].slice(-400);
      });
      return true;
    });
  };
  const timed = async (m: M, fn: (d: ReturnType<typeof wrap>) => Promise<unknown>) => {
    const t0 = Date.now();
    const out = await fn(wrap(m));
    return { m, ms: Date.now() - t0, out };
  };
  try {
    await phase("generate files", rows, async (count) => {
      for (let f = 0; f < C.pipelineFiles; f++)
        count(
          await step(`pipeline file ${f}`, async () => {
            const m = meters();
            const r = await timed(m, async (d) => {
              const { csv } = generateFitness({ rows: C.pipelineFileRows, seed: C.seed + f, idPrefix: `b${f}x` });
              await addSyntheticFile(d.core, deps.store, ids.jobId, await deterministicUuid(`${ids.jobId}/${f}`), `synthetic-${f + 1}.csv`, csv);
            });
            return { m: r.m, ms: r.ms };
          }),
        );
      await step("pipeline mapping", () => finishSyntheticJob(deps.core, ids.jobId, admin).then(() => true));
    });
    const runPhase = async (name: "validate" | "import") =>
      phase(name === "validate" ? "validate" : "import", rows, async (count) => {
        await step(`pipeline start ${name}`, async () => {
          const workflow = { create: async () => undefined }; // chunks run here, as steps of this Workflow
          const r = name === "validate" ? await startValidation({ core: deps.core, intake: deps.local, bucket: deps.store, workflow }, ids.jobId, admin) : await startImport({ core: deps.core, workflow }, ids.jobId, admin);
          if (!r.ok) throw new Error(`${name}: ${r.error}`);
          return true;
        });
        const files = (await step(`pipeline plan ${name}`, () => loadPlan(deps.core, ids.jobId, name))).files;
        for (const file of files)
          for (let i = 0; ; i++) {
            const r = await step(`pipeline ${name} ${file.id} ${i}`, async () => {
              const m = meters();
              const t = await timed(m, async (d) => processChunk(await loadPlan(d.core, ids.jobId, name), file, { core: d.core, intake: d.local, bucket: deps.store, privacy: { ...deps.privacy!, core: d.core } }));
              return { m: t.m, ms: t.ms, done: (t.out as { done: boolean }).done };
            });
            count(r);
            if (r.done) break;
          }
        await step(`pipeline finish ${name}`, async () => {
          await finishRun(deps.core, deps.local, await loadPlan(deps.core, ids.jobId, name));
          return true;
        });
      });
    await runPhase("validate");
    await runPhase("import");
    let batchId = "";
    await phase("normalise + identity", rows, async (count) => {
      batchId = await step("pipeline start normalise", async () => {
        const r = await startNormalize({ core: deps.core, local: deps.local }, ids.jobId, deps.actor);
        if (!r.ok) throw new Error(r.error);
        return r.batchId;
      });
      for (let i = 0; ; i++) {
        const r = await step(`pipeline normalise ${i}`, async () => {
          const m = meters();
          let done = false;
          const t = await timed(m, async (d) => {
            // Four production-sized chunks (50 records) per step: same code path, fewer steps.
            for (let k = 0; k < 4 && !done; k++) done = (await normalizeChunk({ ...d, contactKeys: deps.contactKeys!, privacy: { ...deps.privacy!, core: d.core }, history: deps.store, actor: deps.actor }, batchId)).done;
          });
          return { m: t.m, ms: t.ms, done };
        });
        count(r);
        if (r.done) break;
      }
    });
    await phase("publish (benchmark database only)", rows, async (count) => {
      count(
        await step("pipeline publish", async () => {
          const m = meters();
          // Readiness is forced only here, and only into the benchmark database: synthetic data is never
          // publishable to customers (publicationReadiness), and nothing reads the benchmark database
          // except this benchmark.
          const t = await timed(m, async (d) => {
            const r = await publishBatch({ core: d.core, local: d.local, identity: d.identity, privacy: { ...deps.privacy!, core: d.core } }, batchId, deps.actor, { ok: true });
            if (!r.ok) throw new Error(r.error);
            await refreshCounts(d.local);
          });
          return { m: t.m, ms: t.ms };
        }),
      );
    });
    await step("pipeline done", async () => {
      const size = async (db: Db) => {
        const r = await db.prepare("SELECT 1").run();
        return ((r.meta as { size_after?: number }).size_after ?? null) as number | null;
      };
      const sizes = { local: await size(deps.local), identity: await size(deps.identity) };
      await writeState(deps, (s) => {
        if (!s.pipeline) return;
        s.pipeline.status = "finished";
        s.pipeline.batchId = batchId;
        s.pipeline.sizes = sizes;
        s.pipeline.finishedAt = new Date().toISOString();
        s.status = s.loaded >= C.target ? "finished" : "idle";
        s.message = "Pipeline benchmark finished.";
      });
      return true;
    });
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 300) : "failed";
    await step("pipeline failed", async () => {
      await writeState(deps, (s) => {
        if (s.pipeline) {
          s.pipeline.status = "failed";
          s.pipeline.error = message;
        }
        s.status = "failed";
        s.message = `Pipeline benchmark failed: ${message}`;
      });
      return true;
    });
  }
}

