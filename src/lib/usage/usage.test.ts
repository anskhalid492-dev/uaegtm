import { describe, expect, it } from "vitest";
import { ALLOWANCES } from "./allowances";
import { billingPeriod, readUsage, type UsageReading } from "./analytics";
import { decide, REPORTED_ONLY, REQUIRED } from "./guard";

const full = (over: Partial<UsageReading["metrics"]> = {}): UsageReading => ({
  period: { start: "2026-12-01T00:00:00Z", end: "2026-12-14T00:00:00Z" },
  readAt: new Date().toISOString(),
  metrics: { d1RowsRead: 1e9, d1RowsWritten: 5e6, d1StorageBytes: 0.5e9, workersRequests: 1e5, workersCpuMs: 1e5, workflowSteps: 1000, queueOperations: 100, r2ClassA: 1000, r2ClassB: 1000, r2StorageBytes: 1e8, doRequests: 1000, ...over },
  databaseSizes: { "bench-local": 0.2e9 },
  unavailable: {},
  notes: {},
});

describe("usage guard (C-50)", () => {
  it("goes when the planned work fits within the allowance minus the 20% margin", () => {
    const d = decide(full(), { add: { d1RowsWritten: 2e6, d1StorageBytes: 0.15e9, workflowSteps: 200 }, databases: { "bench-local": 0.15e9 } });
    expect(d.go).toBe(true);
    expect(d.estimatedChargesUsd).toBe(0);
    expect(d.lines.find((l) => l.metric === "d1RowsWritten")).toMatchObject({ used: 5e6, projected: 7e6, limit: 40e6 });
  });

  it("pauses before passing the limit, counting unreported and running work", () => {
    const d = decide(full({ d1RowsWritten: 35e6 }), { add: { d1RowsWritten: 2e6 }, unreported: { d1RowsWritten: 2e6 }, reserved: { d1RowsWritten: 1.5e6 } });
    expect(d.go).toBe(false);
    expect(d.reasons.join()).toMatch(/D1 rows written: 40\.50M would pass the limit of 40\.00M/);
  });

  it("fails closed when any required metric can't be read, or the reading is stale", () => {
    const r = full();
    delete r.metrics.workersCpuMs;
    r.unavailable.workersCpuMs = "Cannot query field cpuTimeUs";
    expect(decide(r, { add: {} })).toMatchObject({ go: false, reasons: [expect.stringMatching(/Workers CPU time \(ms\): unavailable/)] });
    expect(decide(null, { add: {} }).go).toBe(false);
    const old = { ...full(), readAt: new Date(Date.now() - 3600_000).toISOString() };
    expect(decide(old, { add: {} }).reasons).toContain("Usage reading is too old; read it again");
  });

  it("keeps each database under 80% of D1's 10 GB cap and estimates charges honestly", () => {
    const d = decide(full(), { add: {}, databases: { "bench-local": 7.9e9 } });
    expect(d.go).toBe(false);
    expect(d.reasons.join()).toMatch(/80% of the 10 GB cap/);
    const over = decide(full({ d1RowsWritten: 60e6 }), { add: {} }, { required: [] });
    expect(over.estimatedChargesUsd).toBe(10); // 10M over × $1 per million
  });

  it("covers every metric the founder listed", () => {
    expect(new Set([...REQUIRED, ...REPORTED_ONLY])).toEqual(new Set(Object.keys(ALLOWANCES)));
  });
});

describe("analytics reader", () => {
  it("reads each metric on its own; a failing one is unavailable, never zero", async () => {
    const fetchMock = (async (_url: string, init: { body: string }) => {
      const q = JSON.parse(init.body).query as string;
      const json = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 });
      if (q.includes("cpuTimeUs")) return new Response(JSON.stringify({ errors: [{ message: "unknown field cpuTimeUs" }] }), { status: 200 });
      if (q.includes("d1AnalyticsAdaptiveGroups")) return json({ viewer: { accounts: [{ d1AnalyticsAdaptiveGroups: [{ sum: { rowsRead: 10, rowsWritten: 4 } }, { sum: { rowsRead: 5, rowsWritten: 1 } }] }] } });
      if (q.includes("d1StorageAdaptiveGroups")) return json({ viewer: { accounts: [{ d1StorageAdaptiveGroups: [{ max: { databaseSizeBytes: 300 }, dimensions: { databaseId: "a", date: "2026-12-14" } }, { max: { databaseSizeBytes: 200 }, dimensions: { databaseId: "a", date: "2026-12-13" } }, { max: { databaseSizeBytes: 50 }, dimensions: { databaseId: "b", date: "2026-12-14" } }] }] } });
      if (q.includes("r2OperationsAdaptiveGroups")) return json({ viewer: { accounts: [{ r2OperationsAdaptiveGroups: [{ sum: { requests: 7 }, dimensions: { actionType: "PutObject" } }, { sum: { requests: 9 }, dimensions: { actionType: "GetObject" } }, { sum: { requests: 3 }, dimensions: { actionType: "DeleteObject" } }] }] } });
      return new Response("nope", { status: 500 });
    }) as unknown as typeof fetch;
    const r = await readUsage({ accountId: "acc", token: "t", fetch: fetchMock }, { start: new Date("2026-12-01"), end: new Date("2026-12-14") });
    expect(r.metrics).toMatchObject({ d1RowsRead: 15, d1RowsWritten: 5, d1StorageBytes: 350, r2ClassA: 7, r2ClassB: 9 });
    expect(r.databaseSizes).toEqual({ a: 300, b: 50 });
    expect(r.metrics.workersCpuMs).toBeUndefined();
    expect(r.unavailable.workersCpuMs).toMatch(/unknown field/);
    expect(r.unavailable.workersRequests).toMatch(/500/);
    expect(JSON.stringify(r)).not.toContain('"t"'); // the token never appears in a reading
  });

  it("Workflow steps: falls back to day-by-day and then to all events, and says which method was used", async () => {
    const answer = (n: number) => new Response(JSON.stringify({ data: { viewer: { accounts: [{ r: [{ count: n }] }] } } }), { status: 200 });
    const failWhole = (async (_u: string, init: { body: string }) => {
      const { query, variables } = JSON.parse(init.body) as { query: string; variables: { start: string; end: string } };
      if (!query.includes("workflowsAdaptiveGroups")) return new Response("x", { status: 500 });
      const long = new Date(variables.end).getTime() - new Date(variables.start).getTime() > 86400_000;
      if (long) return new Response(JSON.stringify({ errors: [{ message: "unable to execute query, please try again later" }] }), { status: 200 });
      return answer(query.includes("ATTEMPT_START") ? 3 : 2);
    }) as unknown as typeof fetch;
    const r = await readUsage({ accountId: "acc", token: "t", fetch: failWhole }, { start: new Date("2026-12-12T00:00:00Z"), end: new Date("2026-12-15T00:00:00Z") });
    expect(r.metrics.workflowSteps).toBe(9); // 3 days × max(2, 3)
    expect(r.notes.workflowSteps).toBe("day by day, steps and attempts");
    const noEventType = (async (_u: string, init: { body: string }) => {
      const { query } = JSON.parse(init.body) as { query: string };
      if (!query.includes("workflowsAdaptiveGroups")) return new Response("x", { status: 500 });
      if (query.includes("eventType")) return new Response(JSON.stringify({ errors: [{ message: "unknown argument eventType" }] }), { status: 200 });
      return answer(10);
    }) as unknown as typeof fetch;
    const r2 = await readUsage({ accountId: "acc", token: "t", fetch: noEventType }, { start: new Date("2026-12-14T00:00:00Z"), end: new Date("2026-12-15T00:00:00Z") });
    expect(r2.metrics.workflowSteps).toBe(10);
    expect(r2.notes.workflowSteps).toMatch(/all Workflow events/);
  });

  it("billing period starts on the cycle day", () => {
    expect(billingPeriod(new Date("2026-12-14T10:00:00Z"), 12).start.toISOString()).toBe("2026-12-12T00:00:00.000Z");
    expect(billingPeriod(new Date("2026-12-10T10:00:00Z"), 12).start.toISOString()).toBe("2026-11-12T00:00:00.000Z");
  });
});
