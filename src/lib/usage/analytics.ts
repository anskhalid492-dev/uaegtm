// Month-to-date usage for the whole Cloudflare account from the GraphQL Analytics API (C-50).
// Each metric is fetched on its own: a failed or unknown field never hides the others, and a metric
// that can't be read is reported as unavailable (callers treat that as "pause"), never as zero.
// Dataset names: https://developers.cloudflare.com/analytics/graphql-api/ (D1, Workers, Queues,
// Workflows, R2 pages), checked 2026-12-14. Fields marked "unverified" are confirmed on first use.

import type { Metric } from "./allowances";

export type UsageConfig = { accountId: string; token: string; fetch?: typeof fetch };
export type Period = { start: Date; end: Date };
export type UsageReading = {
  period: { start: string; end: string };
  readAt: string;
  metrics: Partial<Record<Metric, number>>;
  databaseSizes: Record<string, number>;
  unavailable: Partial<Record<Metric | "databaseSizes", string>>;
  /** How a metric was read when there is more than one way (shown to admins). */
  notes: Partial<Record<Metric, string>>;
};

const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
const R2_CLASS_B = new Set(["HeadBucket", "HeadObject", "GetObject", "UsageSummary", "GetBucketEncryption", "GetBucketLocation", "GetBucketCors", "GetBucketLifecycleConfiguration"]);
const R2_FREE = new Set(["DeleteObject", "DeleteBucket", "AbortMultipartUpload"]);

async function gql<T>(cfg: UsageConfig, query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await (cfg.fetch ?? fetch)(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Analytics API returned ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] | null };
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join("; ").slice(0, 300));
  if (!body.data) throw new Error("Analytics API returned no data");
  return body.data;
}

type Accounts<K extends string, R> = { viewer: { accounts: Array<Record<K, R[]>> } };
const rowsOf = <K extends string, R>(d: Accounts<K, R>, k: K): R[] => d.viewer.accounts[0]?.[k] ?? [];
const day = (d: Date) => d.toISOString().slice(0, 10);

export async function readUsage(cfg: UsageConfig, p: Period, now = new Date()): Promise<UsageReading> {
  const out: UsageReading = { period: { start: p.start.toISOString(), end: p.end.toISOString() }, readAt: now.toISOString(), metrics: {}, databaseSizes: {}, unavailable: {}, notes: {} };
  const vars = { accountTag: cfg.accountId, start: p.start.toISOString(), end: p.end.toISOString(), startDate: day(p.start), endDate: day(p.end) };
  const tasks: Array<[(Metric | "databaseSizes")[], () => Promise<void>]> = [
    [
      ["d1RowsRead", "d1RowsWritten"],
      async () => {
        const d = await gql<Accounts<"d1AnalyticsAdaptiveGroups", { sum: { rowsRead: number; rowsWritten: number } }>>(
          cfg,
          `query($accountTag: string!, $startDate: Date!, $endDate: Date!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             d1AnalyticsAdaptiveGroups(limit: 10000, filter: { date_geq: $startDate, date_leq: $endDate }) { sum { rowsRead rowsWritten } } } } }`,
          vars,
        );
        const r = rowsOf(d, "d1AnalyticsAdaptiveGroups");
        out.metrics.d1RowsRead = r.reduce((a, x) => a + (x.sum.rowsRead ?? 0), 0);
        out.metrics.d1RowsWritten = r.reduce((a, x) => a + (x.sum.rowsWritten ?? 0), 0);
      },
    ],
    [
      ["d1StorageBytes", "databaseSizes"],
      async () => {
        // Latest size per database (an upper bound for the monthly average that is billed).
        const d = await gql<Accounts<"d1StorageAdaptiveGroups", { max: { databaseSizeBytes: number }; dimensions: { databaseId: string; date: string } }>>(
          cfg,
          `query($accountTag: string!, $startDate: Date!, $endDate: Date!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             d1StorageAdaptiveGroups(limit: 10000, filter: { date_geq: $startDate, date_leq: $endDate }, orderBy: [date_DESC]) { max { databaseSizeBytes } dimensions { databaseId date } } } } }`,
          vars,
        );
        for (const r of rowsOf(d, "d1StorageAdaptiveGroups")) if (!(r.dimensions.databaseId in out.databaseSizes)) out.databaseSizes[r.dimensions.databaseId] = r.max.databaseSizeBytes;
        out.metrics.d1StorageBytes = Object.values(out.databaseSizes).reduce((a, b) => a + b, 0);
      },
    ],
    [
      ["workersRequests"],
      async () => {
        const d = await gql<Accounts<"workersInvocationsAdaptive", { sum: { requests: number } }>>(
          cfg,
          `query($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end }) { sum { requests } } } } }`,
          vars,
        );
        out.metrics.workersRequests = rowsOf(d, "workersInvocationsAdaptive").reduce((a, x) => a + x.sum.requests, 0);
      },
    ],
    [
      ["workersCpuMs"],
      async () => {
        // Summed CPU time (the docs show only percentiles); confirmed on the real API 2026-12-15.
        const d = await gql<Accounts<"workersInvocationsAdaptive", { sum: { cpuTimeUs: number } }>>(
          cfg,
          `query($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end }) { sum { cpuTimeUs } } } } }`,
          vars,
        );
        out.metrics.workersCpuMs = rowsOf(d, "workersInvocationsAdaptive").reduce((a, x) => a + x.sum.cpuTimeUs, 0) / 1000;
      },
    ],
    [
      ["workflowSteps"],
      async () => {
        // Grouped Workflows data filters on datetimeHour_* (not datetime_*). The docs don't say which
        // event a billed step is, nor the longest range one query may cover. Tried in order, first
        // success wins; every method can only overstate billed steps:
        //   1. whole period: the larger of started steps and started attempts (retries included)
        //   2. the same, one day at a time
        //   3. one day at a time, every Workflow event (more events than steps)
        const q = (filter: string) =>
          `query($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             r: workflowsAdaptiveGroups(limit: 10000, filter: { datetimeHour_geq: $start, datetimeHour_leq: $end${filter} }) { count } } } }`;
        const count = async (filter: string, start: Date, end: Date) => {
          const d = await gql<{ viewer: { accounts: Array<{ r: { count: number }[] }> } }>(cfg, q(filter), { ...vars, start: start.toISOString(), end: end.toISOString() });
          return (d.viewer.accounts[0]?.r ?? []).reduce((n, x) => n + x.count, 0);
        };
        const days: [Date, Date][] = [];
        for (let t = p.start.getTime(); t < p.end.getTime(); t += 86400_000) days.push([new Date(t), new Date(Math.min(t + 86400_000 - 1000, p.end.getTime()))]);
        const steps = (start: Date, end: Date) => Promise.all([count(', eventType: "STEP_START"', start, end), count(', eventType: "ATTEMPT_START"', start, end)]).then(([a, b]) => Math.max(a, b));
        const methods: [string, () => Promise<number>][] = [
          ["whole period, steps and attempts", () => steps(p.start, p.end)],
          ["day by day, steps and attempts", async () => (await Promise.all(days.map(([a, b]) => steps(a, b)))).reduce((x, y) => x + y, 0)],
          ["day by day, all Workflow events (overstates)", async () => (await Promise.all(days.map(([a, b]) => count("", a, b)))).reduce((x, y) => x + y, 0)],
        ];
        const errors: string[] = [];
        for (const [name, run] of methods) {
          try {
            out.metrics.workflowSteps = await run();
            out.notes.workflowSteps = name;
            return;
          } catch (e) {
            errors.push(`${name}: ${e instanceof Error ? e.message : "failed"}`);
          }
        }
        throw new Error(errors.join(" | ").slice(0, 300));

      },
    ],
    [
      ["queueOperations"],
      async () => {
        const d = await gql<Accounts<"queueMessageOperationsAdaptiveGroups", { sum: { billableOperations: number } }>>(
          cfg,
          `query($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             queueMessageOperationsAdaptiveGroups(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end }) { sum { billableOperations } } } } }`,
          vars,
        );
        out.metrics.queueOperations = rowsOf(d, "queueMessageOperationsAdaptiveGroups").reduce((a, x) => a + x.sum.billableOperations, 0);
      },
    ],
    [
      ["r2ClassA", "r2ClassB"],
      async () => {
        const d = await gql<Accounts<"r2OperationsAdaptiveGroups", { sum: { requests: number }; dimensions: { actionType: string } }>>(
          cfg,
          `query($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             r2OperationsAdaptiveGroups(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end }) { sum { requests } dimensions { actionType } } } } }`,
          vars,
        );
        let a = 0;
        let b = 0;
        for (const r of rowsOf(d, "r2OperationsAdaptiveGroups")) {
          if (R2_FREE.has(r.dimensions.actionType)) continue;
          if (R2_CLASS_B.has(r.dimensions.actionType)) b += r.sum.requests;
          else a += r.sum.requests; // unknown actions counted as Class A (the more expensive class)
        }
        out.metrics.r2ClassA = a;
        out.metrics.r2ClassB = b;
      },
    ],
    [
      ["doRequests"],
      async () => {
        // Whole days from the period's start day: counts a little early usage, never less (safe side).
        const d = await gql<Accounts<"durableObjectsInvocationsAdaptiveGroups", { sum: { requests: number } }>>(
          cfg,
          `query($accountTag: string!, $startDate: Date!, $endDate: Date!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             durableObjectsInvocationsAdaptiveGroups(limit: 10000, filter: { date_geq: $startDate, date_leq: $endDate }) { sum { requests } } } } }`,
          vars,
        );
        out.metrics.doRequests = rowsOf(d, "durableObjectsInvocationsAdaptiveGroups").reduce((a, x) => a + x.sum.requests, 0);
      },
    ],
    [
      ["doDurationGbS"],
      async () => {
        // Unverified field (activeTime, microseconds); billed at 128 MB per active object. Reported,
        // not required: if it can't be read the other checks still decide.
        const d = await gql<Accounts<"durableObjectsPeriodicGroups", { sum: { activeTime: number } }>>(
          cfg,
          `query($accountTag: string!, $startDate: Date!, $endDate: Date!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             durableObjectsPeriodicGroups(limit: 10000, filter: { date_geq: $startDate, date_leq: $endDate }) { sum { activeTime } } } } }`,
          vars,
        );
        out.metrics.doDurationGbS = (rowsOf(d, "durableObjectsPeriodicGroups").reduce((a, x) => a + x.sum.activeTime, 0) / 1e6) * 0.128;
        out.notes.doDurationGbS = "active time × 128 MB (field unverified until first read)";
      },
    ],
    [
      ["r2StorageBytes"],
      async () => {
        const d = await gql<Accounts<"r2StorageAdaptiveGroups", { max: { payloadSize: number; metadataSize: number }; dimensions: { bucketName: string; datetime: string } }>>(
          cfg,
          `query($accountTag: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: { accountTag: $accountTag }) {
             r2StorageAdaptiveGroups(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end }, orderBy: [datetime_DESC]) { max { payloadSize metadataSize } dimensions { bucketName datetime } } } } }`,
          vars,
        );
        const latest = new Map<string, number>();
        for (const r of rowsOf(d, "r2StorageAdaptiveGroups")) if (!latest.has(r.dimensions.bucketName)) latest.set(r.dimensions.bucketName, r.max.payloadSize + r.max.metadataSize);
        out.metrics.r2StorageBytes = [...latest.values()].reduce((a, b) => a + b, 0);
      },
    ],
  ];
  await Promise.all(
    tasks.map(async ([names, run]) => {
      try {
        await run();
      } catch (e) {
        for (const n of names) out.unavailable[n] = e instanceof Error ? e.message : "unavailable";
      }
    }),
  );
  return out;
}

/** The current billing period: from the cycle's start day (1–28) of this or last month, in UTC. */
export function billingPeriod(now: Date, cycleStartDay: number): Period {
  const d = Math.min(Math.max(Math.trunc(cycleStartDay), 1), 28);
  let start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), d));
  if (start > now) start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, d));
  return { start, end: now };
}

/**
 * Worker CPU for one script over a time window (e.g. a benchmark run): requests, total CPU and the
 * per-invocation p50/p99 Cloudflare reports. Includes any other traffic to that script in the window.
 */
export async function workerCpuWindow(cfg: UsageConfig, scriptName: string, start: Date, end: Date): Promise<{ requests: number; cpuMs: number; p50Ms: number | null; p99Ms: number | null } | { error: string }> {
  try {
    const d = await gql<Accounts<"workersInvocationsAdaptive", { sum: { requests: number; cpuTimeUs: number }; quantiles: { cpuTimeP50: number; cpuTimeP99: number } }>>(
      cfg,
      `query($accountTag: string!, $start: Time!, $end: Time!, $script: string!) { viewer { accounts(filter: { accountTag: $accountTag }) {
         workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end, scriptName: $script }) { sum { requests cpuTimeUs } quantiles { cpuTimeP50 cpuTimeP99 } } } } }`,
      { accountTag: cfg.accountId, start: start.toISOString(), end: end.toISOString(), script: scriptName },
    );
    const rows = rowsOf(d, "workersInvocationsAdaptive");
    const requests = rows.reduce((a, x) => a + x.sum.requests, 0);
    // Quantiles come per group; with one group they are exact, with several the largest is reported.
    const q = (k: "cpuTimeP50" | "cpuTimeP99") => (rows.length ? Math.max(...rows.map((x) => x.quantiles[k])) / 1000 : null);
    return { requests, cpuMs: rows.reduce((a, x) => a + x.sum.cpuTimeUs, 0) / 1000, p50Ms: q("cpuTimeP50"), p99Ms: q("cpuTimeP99") };
  } catch (e) {
    return { error: e instanceof Error ? e.message.slice(0, 200) : "unavailable" };
  }
}
