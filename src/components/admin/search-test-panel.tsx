"use client";

// Phase 3.2 search test from the deployed staging app (founder, 2026-12-15). Runs in this browser:
// virtual users call the same protected search path customers use, on the 1M synthetic benchmark
// database. Measures single-user latency (cold and warm), 5/10/25/50/100 concurrent users with a
// realistic mix and think time, the per-user rate limit, and a separate controlled overload test
// with strict stopping conditions and recovery time. Times are measured in the browser (includes
// the network to Cloudflare) and on the server (database time, rows read).

import { useRef, useState } from "react";
import { Button, ConfirmDialog, Notice, Panel } from "@/components/ui";
import { MIX, scenarios, type Op, type OpGroup } from "@/lib/bench/scenarios";
import { summarize, type LevelResult, type OverloadResult, type Sample, type SearchTestRecord, type Summary } from "@/lib/bench/search-test";

const SEED = 3202;
const LEVELS = [5, 10, 25, 50, 100];
const LEVEL_SECONDS = 30;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ms = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(2)} s` : `${Math.round(x)} ms`);

type Ctx = { token: string; size: number; samples: Sample[]; stop: { now: boolean } };

async function call(ctx: Ctx, scenario: string, group: string, op: Op, vu: number, workspace?: string): Promise<Sample & { nextCursor?: string | null }> {
  const t0 = performance.now();
  const body = { action: "op", token: ctx.token, vu, workspace, op: op.kind === "profile" ? { op: "profile", id: op.id } : op.kind === "counts" ? { op: "counts", query: op.query, facets: op.facets } : { op: "results", query: op.query } };
  try {
    const res = await fetch("/api/admin/benchmark/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = (await res.json().catch(() => ({}))) as { timing?: { totalMs: number; d1Ms: number; rowsRead: number; queries: number; guardMs?: number; fresh?: boolean }; error?: string; data?: { nextCursor?: string | null } };
    const s: Sample & { nextCursor?: string | null } = {
      scenario,
      group,
      status: res.status,
      clientMs: performance.now() - t0,
      serverMs: j.timing?.totalMs ?? 0,
      d1Ms: j.timing?.d1Ms ?? 0,
      guardMs: j.timing?.guardMs ?? 0,
      fresh: j.timing?.fresh ?? false,
      rowsRead: j.timing?.rowsRead ?? 0,
      queries: j.timing?.queries ?? 0,
      error: res.status === 200 ? undefined : j.error,
      t: Date.now(),
      nextCursor: j.data?.nextCursor,
    };
    ctx.samples.push(s);
    return s;
  } catch {
    const s: Sample = { scenario, group, status: 0, clientMs: performance.now() - t0, serverMs: 0, d1Ms: 0, rowsRead: 0, queries: 0, error: "network", t: Date.now() };
    ctx.samples.push(s);
    return s;
  }
}

function pickGroup(r: number): OpGroup {
  let acc = 0;
  for (const [g, w] of MIX) if ((acc += w) >= r) return g;
  return "basic";
}

export function SearchTestPanel({ datasetLoaded }: { datasetLoaded: number }) {
  const [running, setRunning] = useState<null | "test" | "overload">(null);
  const [confirm, setConfirm] = useState<null | "test" | "overload">(null);
  const [log, setLog] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<SearchTestRecord | null>(null);
  const stopRef = useRef({ now: false });
  const say = (m: string) => setLog((l) => [...l.slice(-30), `${new Date().toLocaleTimeString()} ${m}`]);

  const start = async (ops: number) => {
    const r = await fetch("/api/admin/benchmark/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "start", ops }) });
    const j = (await r.json().catch(() => ({}))) as { token?: string; datasetSize?: number; error?: string };
    if (!r.ok || !j.token) throw new Error(j.error ?? "Could not start the test.");
    return { token: j.token, size: j.datasetSize ?? datasetLoaded };
  };

  const save = async (ctx: Ctx, rec: SearchTestRecord) => {
    const r = await fetch("/api/admin/benchmark/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "save", token: ctx.token, result: rec }) });
    const j = (await r.json().catch(() => ({}))) as { workerCpu?: SearchTestRecord["workerCpu"] };
    setResult({ ...rec, workerCpu: j.workerCpu });
  };

  const runTest = async () => {
    setRunning("test");
    setErr(null);
    setResult(null);
    stopRef.current = { now: false };
    const startedAt = new Date().toISOString();
    try {
      const { token, size } = await start(3_500);
      const ctx: Ctx = { token, size, samples: [], stop: stopRef.current };
      const all = scenarios(size, SEED);
      const base = Math.floor(Math.random() * 1_000_000);
      // 1. One user: each operation once with fresh inputs (cold), then the same operation 10 times (warm).
      say("Single user: cold and warm runs of every operation…");
      const single: SearchTestRecord["single"] = [];
      for (const sc of all) {
        if (stopRef.current.now) break;
        const cold = await call(ctx, sc.name, sc.group, sc.make(base + 1), 0);
        const warm: Sample[] = [];
        const op = sc.make(base + 2);
        for (let i = 0; i < 10; i++) warm.push(await call(ctx, sc.name, sc.group, op, 0));
        single.push({ scenario: sc.name, group: sc.group, cold: summarize([cold]), warm: summarize(warm) });
      }
      // 2. Rate limit: one user firing 60 searches at once must be throttled.
      say("Rate limit check: one user, 60 searches at once…");
      const rl = await Promise.all(Array.from({ length: 60 }, (_, i) => call(ctx, "rate_limit", "basic", all[0].make(base + 100 + i), 9_999)));
      const rateLimitCheck = { requests: rl.length, limited: rl.filter((s) => s.status === 429).length };
      await sleep(11_000); // let that user's window pass
      // 3. Concurrent users with think time (a realistic session mix).
      const levels: LevelResult[] = [];
      for (const users of LEVELS) {
        if (stopRef.current.now) break;
        if (users === 100) {
          const prev = levels[levels.length - 1];
          if (!prev || prev.stopped || prev.all.p95 > 2000) {
            say("Skipping 100 users: the previous level was not stable.");
            break;
          }
        }
        say(`${users} concurrent users for ${LEVEL_SECONDS} s…`);
        const from = ctx.samples.length;
        const until = Date.now() + LEVEL_SECONDS * 1000;
        await Promise.all(
          Array.from({ length: users }, async (_, vu) => {
            let cursorQuery: (Op & { kind: "results" }) | null = null;
            let k = base + 1000 + vu * 1000;
            while (Date.now() < until && !stopRef.current.now) {
              const g = pickGroup(Math.random());
              k++;
              const paging = cursorQuery as (Op & { kind: "results" }) | null;
              if (g === "pagination" && paging) {
                const s = await call(ctx, "next_page", "pagination", paging, vu);
                cursorQuery = s.nextCursor ? { kind: "results", query: { ...paging.query, cursor: s.nextCursor } } : null;
              } else {
                const options = all.filter((sc) => sc.group === (g === "pagination" ? "geo" : g));
                const sc = options[k % options.length];
                const op = sc.make(k);
                const s = await call(ctx, sc.name, sc.group, op, vu);
                if (op.kind === "results" && s.nextCursor) cursorQuery = { kind: "results", query: { ...op.query, cursor: s.nextCursor } };
              }
              await sleep(1000 + Math.random() * 2000); // a person reading the results
            }
          }),
        );
        const level = ctx.samples.slice(from);
        const byGroup: Record<string, Summary> = {};
        for (const g of [...new Set(level.map((s) => s.group))]) byGroup[g] = summarize(level.filter((s) => s.group === g));
        const sum = summarize(level);
        const bad = (sum.errors + sum.busy) / Math.max(sum.n, 1);
        const res: LevelResult = { users, seconds: LEVEL_SECONDS, requests: level.length, throughputPerSec: Math.round((level.length / LEVEL_SECONDS) * 10) / 10, all: sum, byGroup };
        if (bad > 0.05) res.stopped = `${Math.round(bad * 100)}% errors or busy answers`;
        levels.push(res);
        say(`${users} users: ${res.requests} searches, p95 ${ms(sum.p95)}, errors ${sum.errors}, busy ${sum.busy}`);
        if (res.stopped) break;
      }
      const rec: SearchTestRecord = { id: `t-${Date.now().toString(36)}`, startedAt, finishedAt: new Date().toISOString(), by: "", datasetSize: size, single, levels, overload: null, rateLimitCheck, note: "Times measured in the browser include the network to Cloudflare; server time and rows read come from the Worker. Warm = the same search repeated." };
      await save(ctx, rec);
      say("Saved.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The test failed.");
    } finally {
      setRunning(null);
    }
  };

  const runOverload = async () => {
    setRunning("overload");
    setErr(null);
    stopRef.current = { now: false };
    const startedAt = new Date().toISOString();
    try {
      const { token, size } = await start(40_000);
      const ctx: Ctx = { token, size, samples: [], stop: stopRef.current };
      const heavy = scenarios(size, SEED).filter((s) => s.group === "counts" || s.group === "keyword" || s.group === "combined");
      const base = Math.floor(Math.random() * 1_000_000);
      const steps: OverloadResult["steps"] = [];
      let users = 0;
      let stoppedBecause = "reached 300 users without overload";
      let firstOverloadAtUsers: number | null = null;
      let firstOverloadAfterSec: number | null = null;
      const t0 = Date.now();
      const stopAll = { now: false };
      const workers: Promise<void>[] = [];
      const spawn = (vu: number) =>
        workers.push(
          (async () => {
            let k = base + vu * 997;
            while (!stopAll.now && !stopRef.current.now) {
              const sc = heavy[k++ % heavy.length];
              const s = await call(ctx, sc.name, sc.group, sc.make(k), vu, `bench-ws-o${vu}`);
              if (s.status === 503 && firstOverloadAtUsers === null) {
                firstOverloadAtUsers = users;
                firstOverloadAfterSec = Math.round((Date.now() - t0) / 100) / 10;
              }
              await sleep(334); // ≤ 3 searches a second per user: under the per-user limit, so the database is what's tested
            }
          })(),
        );
      // Ramp: +20 users every 5 s, no reading pauses. Stop at the first overload, >5% errors, or 60 s.
      while (!stopRef.current.now) {
        for (let i = 0; i < 20; i++) spawn(users + i);
        users += 20;
        say(`Overload test: ${users} users…`);
        const from = ctx.samples.length;
        await sleep(5000);
        const step = summarize(ctx.samples.slice(from));
        steps.push({ users, requests: step.n, errors: step.errors, busy: step.busy, p95: step.p95 });
        if (firstOverloadAtUsers !== null) {
          stoppedBecause = "first overload (the database asked for back-off)";
          break;
        }
        if ((step.errors + step.busy) / Math.max(step.n, 1) > 0.05) {
          stoppedBecause = "more than 5% errors";
          break;
        }
        if (Date.now() - t0 > 60_000) {
          stoppedBecause = "60 s limit";
          break;
        }
        if (users >= 300) break;
      }
      stopAll.now = true;
      await Promise.all(workers);
      // Recovery: how long until a plain search succeeds three times in a row.
      say("Measuring recovery…");
      const r0 = Date.now();
      let okInRow = 0;
      let recoveryMs: number | null = null;
      for (let i = 0; i < 120 && okInRow < 3; i++) {
        const s = await call(ctx, "recovery", "basic", { kind: "results", query: { limit: 25 } }, 50_000 + i);
        okInRow = s.status === 200 ? okInRow + 1 : 0;
        if (okInRow === 3) recoveryMs = Date.now() - r0;
        else await sleep(500);
      }
      const all = summarize(ctx.samples.filter((s) => s.scenario !== "recovery"));
      const peak = Math.max(...steps.map((s) => s.requests / 5));
      const overload: OverloadResult = { maxUsers: users, firstOverloadAtUsers, firstOverloadAfterSec, stoppedBecause, recoveryMs, peakThroughputPerSec: Math.round(peak * 10) / 10, all, steps };
      const rec: SearchTestRecord = { id: `o-${Date.now().toString(36)}`, startedAt, finishedAt: new Date().toISOString(), by: "", datasetSize: size, single: [], levels: [], overload, rateLimitCheck: null, note: "Controlled overload test: no reading pauses, heavy operations only, ramped until the first overload signal." };
      await save(ctx, rec);
      say(`Overload test stopped: ${stoppedBecause}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The test failed.");
    } finally {
      setRunning(null);
    }
  };

  const row = (label: string, s: Summary) => (
    <tr key={label} className="border-t border-line">
      <td className="py-1 pe-3">{label}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.n}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{ms(s.p50)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{ms(s.p95)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{ms(s.p99)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{ms(s.serverP95)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.serverMax === undefined ? "—" : ms(s.serverMax)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{ms(s.d1P95)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.guardP95 === undefined ? "—" : ms(s.guardP95)}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.fresh ?? "—"}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.rowsMean.toLocaleString()}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.rowsMax.toLocaleString()}</td>
      <td className="py-1 pe-3 text-right tabular-nums">{s.errors + s.busy + s.rateLimited}</td>
    </tr>
  );
  const head = (
    <thead className="text-xs text-muted">
      <tr>
        {["", "Searches", "p50", "p95", "p99", "Server p95", "Server max", "Database p95", "Privacy check p95", "New instances", "Rows read (mean)", "Rows read (max)", "Errors / busy / limited"].map((h, i) => (
          <th key={h || "x"} className={`py-1 pe-3 font-medium ${i ? "text-right" : ""}`}>
            {h}
          </th>
        ))}
      </tr>
    </thead>
  );

  return (
    <Panel
      title="Search test from this app"
      description="Runs in this browser against the deployed staging app and the 1M synthetic database, through the same protected search path customers use. Before starting, the server checks the whole account's usage with the 20% margin. Keep this tab open while it runs."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={running !== null || datasetLoaded === 0} onClick={() => setConfirm("test")}>
            Run search test
          </Button>
          <Button size="sm" variant="secondary" disabled={running !== null || datasetLoaded === 0} onClick={() => setConfirm("overload")}>
            Run overload test
          </Button>
          <Button size="sm" variant="quiet" disabled={running === null} onClick={() => (stopRef.current.now = true)}>
            Stop
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-sm">
        {err && <Notice tone="error">{err}</Notice>}
        {log.length > 0 && (
          <pre className="max-h-48 overflow-auto rounded bg-surface p-3 text-xs" aria-live="polite">
            {log.join("\n")}
          </pre>
        )}
        {result && (
          <div className="space-y-4">
            {result.workerCpu && "cpuMs" in result.workerCpu && (
              <p className="text-muted">
                Worker CPU in the test window (Cloudflare analytics, all staging traffic): {Math.round(result.workerCpu.cpuMs).toLocaleString()} ms over {result.workerCpu.requests.toLocaleString()} requests; per request p50 {result.workerCpu.p50Ms ?? "—"} ms, p99 {result.workerCpu.p99Ms ?? "—"} ms.
              </p>
            )}
            {result.single.length > 0 && (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Single user">
                <table className="w-full text-left text-sm">
                  <caption className="py-1 text-left font-medium">One user: warm (same search repeated 10×); cold p50 in the first column label</caption>
                  {head}
                  <tbody>{result.single.map((x) => row(`${x.scenario} (cold ${ms(x.cold.p50)})`, x.warm))}</tbody>
                </table>
              </div>
            )}
            {result.rateLimitCheck && (
              <p>
                Rate limit: {result.rateLimitCheck.limited} of {result.rateLimitCheck.requests} simultaneous searches from one user were throttled (429).
              </p>
            )}
            {result.levels.length > 0 && (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Concurrent users">
                <table className="w-full text-left text-sm">
                  <caption className="py-1 text-left font-medium">Concurrent users (1–3 s reading time between searches)</caption>
                  {head}
                  <tbody>{result.levels.map((l) => row(`${l.users} users · ${l.throughputPerSec}/s${l.stopped ? ` · stopped: ${l.stopped}` : ""}`, l.all))}</tbody>
                </table>
              </div>
            )}
            {result.overload && (
              <div className="space-y-2">
                <p>
                  Overload test: up to {result.overload.maxUsers} users, peak {result.overload.peakThroughputPerSec} searches/s. Stopped: {result.overload.stoppedBecause}.{" "}
                  {result.overload.firstOverloadAtUsers !== null ? `First overload at ${result.overload.firstOverloadAtUsers} users after ${result.overload.firstOverloadAfterSec} s.` : "No overload signal."} Recovery: {result.overload.recoveryMs !== null ? ms(result.overload.recoveryMs) : "not reached"}.
                </p>
                <table className="w-full text-left text-sm">
                  {head}
                  <tbody>{row("all heavy searches", result.overload.all)}</tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "overload" ? "Run the controlled overload test?" : "Run the search test?"}
        confirmLabel={confirm === "overload" ? "Run overload test" : "Run search test"}
        tone="primary"
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c === "overload") void runOverload();
          else void runTest();
        }}
        onCancel={() => setConfirm(null)}
      >
        <p className="text-sm">
          {confirm === "overload"
            ? "Ramps up to 300 users doing heavy searches without pauses and stops at the first sign of overload, at more than 5% errors, or after 60 seconds. Then measures how long search takes to recover. Uses the benchmark database only."
            : "About 6 minutes: one user (cold and warm), the rate limit, then 5, 10, 25, 50 and (if stable) 100 concurrent users for 30 seconds each. Uses the benchmark database only."}{" "}
          The server checks the account&apos;s usage before starting and refuses if it wouldn&apos;t fit.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}
