import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { memoryJournal } from "@/lib/privacy/journal";
import type { UsageResult } from "@/lib/usage/from-env";
import { benchView, pauseBench, startBench, type BenchAdminCtx } from "./admin";
import { readControl, readState, type Store } from "./run";

const reading = { period: { start: "2026-12-12T00:00:00.000Z", end: "2027-01-12T00:00:00.000Z" }, readAt: new Date().toISOString(), metrics: {}, databaseSizes: {}, unavailable: {}, notes: {} };

function ctx(over: Partial<BenchAdminCtx> = {}) {
  const created: string[] = [];
  const status = new Map<string, string>();
  const j = memoryJournal();
  const store = { ...j, get: async (k: string) => { const o = await j.get(k); return o && { ...o, arrayBuffer: async () => new TextEncoder().encode(await o.text()).buffer } }, delete: async () => undefined } as unknown as Store;
  const c: BenchAdminCtx = {
    appEnv: "staging",
    core: createTestDb("core"),
    store,
    databasesBound: true,
    usage: async (): Promise<UsageResult> => ({ ok: true, reading, cycleKnown: true }),
    workflow: {
      create: async (o) => void (created.push(o.id), status.set(o.id, "running")),
      get: async (id) => ({ status: async () => ({ status: status.get(id) ?? "unknown" }) }),
    },
    ...over,
  };
  return { c, created, status };
}

describe("benchmark admin controls", () => {
  it("start: staging only, bindings required, usage must be readable, one run at a time; records the approved billing cycle and an audit entry", async () => {
    expect(await startBench(ctx({ appEnv: "production" }).c, "load", "a@example.com")).toEqual({ ok: false, error: "The benchmark runs on staging only." });
    expect((await startBench(ctx({ databasesBound: false }).c, "load", "a@example.com")).ok).toBe(false);
    expect(await startBench(ctx({ usage: async () => ({ ok: false, reason: "no token" }) }).c, "load", "a@example.com")).toEqual({ ok: false, error: "Usage can't be read (no token), so nothing was started." });
    const { c, created, status } = ctx();
    const r = await startBench(c, "load", "a@example.com");
    expect(r.ok).toBe(true);
    expect(created).toHaveLength(1);
    expect(await readControl(c.store)).toMatchObject({ pause: false, approvedPeriodStart: "2026-12-12T00:00:00.000Z" });
    expect((await readState(c.store)).status).toBe("running");
    expect(await startBench(c, "pipeline", "a@example.com")).toMatchObject({ ok: false, error: expect.stringMatching(/already in progress/) });
    const audit = await c.core.prepare("SELECT action, actor FROM admin_audit_log WHERE action LIKE 'benchmark.%'").all();
    expect(audit.results).toEqual([{ action: "benchmark.started", actor: "a@example.com" }]);
    // Pause, then the instance ends: a new start (resume) is allowed again.
    await pauseBench(c, "a@example.com");
    expect((await benchView(c)).paused).toBe(true);
    status.set(created[0], "complete");
    expect((await startBench(c, "load", "a@example.com")).ok).toBe(true);
    expect((await readControl(c.store))!.pause).toBe(false);
  });

  it("shows Cloudflare's status when a run ended without recording its result", async () => {
    const { c, created, status } = ctx();
    await startBench(c, "load", "a@example.com");
    expect((await benchView(c)).state.status).toBe("running");
    status.set(created[0], "complete");
    const v = await benchView(c);
    expect(v.state.status).toBe("idle");
    expect(v.state.message).toMatch(/ended without recording a result/);
    status.set(created[0], "errored");
    expect((await benchView(c)).state.status).toBe("failed");
  });
});
