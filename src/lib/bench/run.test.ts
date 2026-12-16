import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { testContactKeys } from "@/lib/identity/crypto";
import { testPrivacyKeys } from "@/lib/privacy/keys";
import type { UsageReading } from "@/lib/usage/analytics";
import type { UsageResult } from "@/lib/usage/from-env";
import { readControl, readState, runLoad, runPipeline, runRebuildWords, writeControl, type BenchConfig, type BenchDeps, type Step, type Store } from "./run";

const PERIOD = "2026-12-12T00:00:00.000Z";

function memoryStore(): Store & { data: Map<string, Uint8Array> } {
  const data = new Map<string, Uint8Array>();
  const etags = new Map<string, string>();
  let n = 0;
  const enc = (v: string | Uint8Array | ArrayBuffer) => (typeof v === "string" ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : new Uint8Array(v));
  return {
    data,
    async put(key: string, value: string | Uint8Array | ArrayBuffer, opts?: { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } }) {
      if (opts?.onlyIf?.etagMatches !== undefined && etags.get(key) !== opts.onlyIf.etagMatches) return null;
      if (opts?.onlyIf?.etagDoesNotMatch === "*" && etags.has(key)) return null;
      data.set(key, enc(value));
      etags.set(key, String(++n));
      return { key };
    },
    async get(key: string, opts?: { range?: { offset: number; length: number } }) {
      const o = data.get(key);
      if (!o) return null;
      const slice = opts?.range ? o.subarray(opts.range.offset, opts.range.offset + opts.range.length) : o;
      return { arrayBuffer: async () => slice.slice().buffer, text: async () => new TextDecoder().decode(slice), etag: etags.get(key)! };
    },
    async list({ prefix }: { prefix: string }) {
      return { objects: [...data.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key })), truncated: false };
    },
    async delete(keys: string | string[]) {
      for (const k of Array.isArray(keys) ? keys : [keys]) data.delete(k);
    },
  } as unknown as Store & { data: Map<string, Uint8Array> };
}

function reading(over: Partial<UsageReading["metrics"]> = {}, period = PERIOD): UsageReading {
  return {
    period: { start: period, end: "2027-01-12T00:00:00.000Z" },
    readAt: new Date().toISOString(),
    metrics: { d1RowsRead: 1e6, d1RowsWritten: 1e4, d1StorageBytes: 1e6, workersRequests: 1e4, workersCpuMs: 1e5, workflowSteps: 100, queueOperations: 10, r2ClassA: 100, r2ClassB: 100, r2StorageBytes: 1e6, doRequests: 100, ...over },
    databaseSizes: {},
    unavailable: {},
    notes: {},
  };
}

const SMALL: Partial<BenchConfig> = { target: 2000, batch: 1000, chunk: 500, insertBatch: 200, suiteAt: [1000, 2000], runs: 2, liveRuns: 1, concurrency: [3], pipelineFiles: 2, pipelineFileRows: 60 };
const direct: Step = (_name, fn) => fn();

async function setup(usage: () => Promise<UsageResult> = async () => ({ ok: true, reading: reading(), cycleKnown: true })) {
  const store = memoryStore();
  const core = createTestDb("core");
  const deps: BenchDeps = {
    core,
    local: createTestDb("local"),
    identity: createTestDb("identity"),
    store,
    usage,
    dbIds: { local: "bench-local-id", identity: "bench-identity-id" },
    actor: "admin@example.com",
    privacy: { core, keys: await testPrivacyKeys(), journal: store },
    contactKeys: await testContactKeys(),
    config: SMALL,
  };
  await writeControl(store, { pause: false, approvedPeriodStart: PERIOD, by: "admin@example.com", at: new Date().toISOString() });
  return deps;
}
const count = async (deps: BenchDeps, sql: string) => (await deps.local.prepare(sql).first<{ n: number }>())!.n;

describe("benchmark load", () => {
  it("loads in batches, checks usage before each, refreshes counts and runs the suite at each size", async () => {
    const deps = await setup();
    await runLoad(deps, direct);
    const s = await readState(deps.store);
    expect(s).toMatchObject({ status: "finished", loaded: 2000 });
    expect(s.batches.map((b) => [b.from, b.to])).toEqual([[0, 1000], [1000, 2000]]);
    expect(s.batches[0].writesPerBusiness).toBeGreaterThan(5); // SQLite's count without index writes here; D1's own figure remotely
    expect(s.suites.map((x) => x.size)).toEqual([1000, 2000]);
    expect(s.suites[1].cases.every((c) => c.warm.errors === 0 && !c.cold.error)).toBe(true);
    expect(s.decisions.filter((d) => d.go).length).toBe(4); // two batches, two suites
    expect(await count(deps, "SELECT COUNT(*) AS n FROM search_local")).toBe(2000);
    expect(await count(deps, "SELECT counts_version - version AS n FROM search_local_state")).toBe(0);
    // Running again does nothing more.
    await runLoad(deps, direct);
    expect((await readState(deps.store)).batches.length).toBe(2);
  });

  it("rebuilds the keyword index from the stored keyword lists, in chunks, idempotently and pausably", async () => {
    const deps = await setup();
    await runLoad({ ...deps, config: { ...SMALL, target: 1000, suiteAt: [] } }, direct);
    const want = await count(deps, "SELECT COUNT(*) AS n FROM search_local_words");
    expect(want).toBeGreaterThan(1000);
    await deps.local.prepare("DELETE FROM search_local_words").run();
    // Pause between chunks: stops and says where; starting again (pause lifted) finishes the rest.
    await writeControl(deps.store, { pause: true, approvedPeriodStart: PERIOD, by: "a", at: "x" });
    await runRebuildWords(deps, direct);
    expect((await readState(deps.store)).status).toBe("paused");
    await writeControl(deps.store, { pause: false, approvedPeriodStart: PERIOD, by: "a", at: "x" });
    const retried: Step = async (name, fn) => {
      if (name.startsWith("rebuild words 0")) await fn(); // a retried chunk adds nothing twice
      return fn();
    };
    await runRebuildWords(deps, retried);
    expect(await count(deps, "SELECT COUNT(*) AS n FROM search_local_words")).toBe(want);
    expect(await count(deps, "SELECT COUNT(*) AS n FROM search_local_words w JOIN search_local s ON s.doc = w.doc WHERE w.sort_key <> s.sort_key")).toBe(0);
    expect((await readState(deps.store)).message).toMatch(/^Keyword index rebuilt/);
  });

  it("a step that runs twice (retry after a crash) adds nothing twice", async () => {
    const deps = await setup();
    const twice: Step = async (name, fn) => {
      if (name.startsWith("load ")) await fn();
      return fn();
    };
    await runLoad({ ...deps, config: { ...SMALL, target: 1000, suiteAt: [] } }, twice);
    expect(await count(deps, "SELECT COUNT(*) AS n FROM search_local")).toBe(1000);
    expect(await count(deps, "SELECT COUNT(*) AS n FROM locations")).toBe(1000);
  });

  it("pauses instead of loading when usage can't be read, would pass the margin, a new cycle began, or an admin paused", async () => {
    const cases: [string, () => Promise<UsageResult>, RegExp][] = [
      ["unreadable", async () => ({ ok: false, reason: "Secret CF_ANALYTICS_TOKEN is not set" }), /could not be read/],
      ["near the limit", async () => ({ ok: true, reading: reading({ d1RowsWritten: 39_999_000 }), cycleKnown: true }), /D1 rows written/],
      ["unknown cycle", async () => ({ ok: true, reading: reading(), cycleKnown: false }), /billing cycle day/],
      ["new cycle", async () => ({ ok: true, reading: reading({}, "2027-01-12T00:00:00.000Z"), cycleKnown: true }), /new billing cycle started on 2027-01-12/],
      ["one metric missing", async () => ({ ok: true, reading: { ...reading(), metrics: { ...reading().metrics, workflowSteps: undefined }, unavailable: { workflowSteps: "x" } }, cycleKnown: true }), /Workflow steps: unavailable/],
    ];
    for (const [label, usage, message] of cases) {
      const deps = await setup(usage);
      await runLoad(deps, direct);
      const s = await readState(deps.store);
      expect(s.status, label).toBe("paused");
      expect(s.message, label).toMatch(message);
      expect(await count(deps, "SELECT COUNT(*) AS n FROM search_local"), label).toBe(0);
    }
    const deps = await setup();
    await writeControl(deps.store, { ...(await readControl(deps.store))!, pause: true });
    await runLoad(deps, direct);
    expect(await readState(deps.store)).toMatchObject({ status: "paused", message: "Paused by an admin.", loaded: 0 });
  });

  it("counts its own recent work that analytics may not show yet", async () => {
    // Analytics never move here: room for one batch (plan ≈ 18.4k writes) but not for a second one
    // once the first batch's measured writes are added.
    const deps = await setup(async () => ({ ok: true, reading: reading({ d1RowsWritten: 40_000_000 - 22_000 }), cycleKnown: true }));
    await runLoad({ ...deps, config: { ...SMALL, suiteAt: [] } }, direct);
    const s = await readState(deps.store);
    expect(s.loaded).toBe(1000);
    expect(s.status).toBe("paused");
    expect(s.message).toMatch(/D1 rows written/);
  });
});

describe("benchmark pipeline", () => {
  it("runs import, normalise, identity and publish on synthetic files into the benchmark databases and measures each phase", async () => {
    const deps = await setup();
    await runPipeline(deps, direct);
    const s = await readState(deps.store);
    expect(s.pipeline?.error).toBeUndefined();
    expect(s.pipeline).toMatchObject({ status: "finished", rows: 120 });
    expect(s.pipeline!.phases.map((p) => p.name)).toEqual(["generate files", "validate", "import", "normalise + identity", "publish (benchmark database only)"]);
    for (const p of s.pipeline!.phases.slice(1)) expect(p.writes.local + p.writes.identity + p.writes.core, p.name).toBeGreaterThan(0);
    const src = await deps.core.prepare("SELECT data_kind, publish_allowed FROM data_sources WHERE id = ?").bind(s.pipeline!.sourceId).first<{ data_kind: string; publish_allowed: number }>();
    expect(src).toEqual({ data_kind: "synthetic", publish_allowed: 0 });
    expect(await count(deps, "SELECT COUNT(*) AS n FROM locations")).toBeGreaterThan(100);
    expect(await count(deps, "SELECT COUNT(*) AS n FROM search_local")).toBeGreaterThan(90);
    expect((await deps.identity.prepare("SELECT COUNT(*) AS n FROM contact_points").first<{ n: number }>())!.n).toBeGreaterThan(50);
    // Contact values are stored encrypted; synthetic values only.
    expect(JSON.stringify((await deps.identity.prepare("SELECT * FROM contact_points LIMIT 20").all()).results)).not.toMatch(/@example|\+971/);
  });
});
