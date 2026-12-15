// Phase 3.2 search test against the deployed staging app (admin only, staging only). The browser
// runner sends each virtual user's operations here; they run through the same protected search path
// customers use (src/lib/search/handler.ts) on the 1M synthetic benchmark database.
//
// A test starts only after an allowance check of the whole account (usage/guard.ts, 20% margin) for
// the test's upper-bound cost; the check returns a token that expires after 30 minutes, and every
// operation must carry it.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { writeAudit } from "@/lib/audit/log";
import { benchMatcher } from "@/lib/bench/queries";
import { readState, type Store } from "@/lib/bench/run";
import { TEST_PLAN, type SearchTestRecord } from "@/lib/bench/search-test";
import type { Db } from "@/lib/db/types";
import { json, readJson } from "@/lib/http";
import { workerCpuWindow } from "@/lib/usage/analytics";
import { usageFromEnv, type UsageEnv } from "@/lib/usage/from-env";
import { decide } from "@/lib/usage/guard";
import { handleSearch } from "@/lib/search/handler";
import { privacyGuard, protectionFor, type SearchEnv } from "@/lib/search/env";
import type { PrivacyGuard } from "@/lib/search/d1-local";

type Env = SearchEnv & UsageEnv & { APP_ENV?: string; BENCH_LOCAL_DB?: Db; FILES: Store & SearchEnv["FILES"]; KV?: { get(k: string): Promise<string | null>; put(k: string, v: string, o: { expirationTtl: number }): Promise<void> } };
const tokens = new Map<string, number>();
let guardCache: { at: number; g: PrivacyGuard } | null = null;

async function env(): Promise<Env> {
  return (await getCloudflareContext({ async: true })).env as unknown as Env;
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const e = await env();
  if (e.APP_ENV !== "staging" || !e.BENCH_LOCAL_DB || !e.KV) return json({ error: "The search test runs on staging only." }, 403);
  const body = (await readJson(request, 512_000)) as Record<string, unknown> | undefined;
  if (!body) return json({ error: "Invalid request" }, 400);

  if (body.action === "start") {
    const ops = Math.min(Math.max(Number(body.ops) || 0, 1), TEST_PLAN.maxOps);
    const u = await usageFromEnv(e);
    if (!u.ok) return json({ error: `Usage can't be read (${u.reason}), so the test was not started.` }, 409);
    const d = decide(u.reading, { add: { d1RowsRead: ops * TEST_PLAN.readsPerOp, workersRequests: ops * 2, workersCpuMs: ops * TEST_PLAN.cpuMsPerOp, r2ClassB: ops, d1RowsWritten: 100, r2ClassA: 10 }, databases: {} });
    if (!d.go) return json({ error: `Not started: ${d.reasons.join("; ")}` }, 409);
    const token = crypto.randomUUID();
    await e.KV.put(`bench:searchtest:${token}`, auth.email, { expirationTtl: 1800 });
    await writeAudit(e.DB, { actor: auth.email, action: "benchmark.started", targetType: "benchmark", targetId: `search-test-${token.slice(0, 8)}`, detail: { kind: "search_test", ops } });
    return json({ ok: true, token, datasetSize: (await readState(e.FILES)).loaded, estimatedChargesUsd: d.estimatedChargesUsd });
  }

  // Every other action needs a live test token.
  const token = typeof body.token === "string" ? body.token : "";
  const cached = tokens.get(token);
  if (!cached || cached < Date.now()) {
    if (!token || !(await e.KV.get(`bench:searchtest:${token}`))) return json({ error: "The test token expired. Start the test again." }, 403);
    tokens.set(token, Date.now() + 60_000);
  }

  if (body.action === "op") {
    if (!guardCache || Date.now() - guardCache.at > 60_000) guardCache = { at: Date.now(), g: await privacyGuard(e) };
    const vu = Math.max(0, Math.min(Number(body.vu) || 0, 10_000));
    const r = await handleSearch(body.op, {
      db: e.BENCH_LOCAL_DB,
      guard: guardCache.g,
      categoryWords: benchMatcher(),
      protection: { ...protectionFor(e, e.BENCH_LOCAL_DB), onPressure: undefined },
      userId: `bench-vu-${vu}`,
      workspaceId: typeof body.workspace === "string" ? body.workspace.slice(0, 40) : `bench-ws-${vu}`,
    });
    // The client needs the server timing as data too (Server-Timing is also set).
    const payload = await r.response.json();
    return json({ ...(payload as object), timing: r.timing }, r.response.status);
  }

  if (body.action === "save") {
    const rec = body.result as SearchTestRecord | undefined;
    if (!rec || typeof rec.id !== "string" || !/^[a-z0-9-]{8,60}$/.test(rec.id)) return json({ error: "Invalid result" }, 400);
    rec.by = auth.email;
    rec.workerCpu = await workerCpuWindow({ accountId: e.CF_ACCOUNT_ID ?? "", token: e.CF_ANALYTICS_TOKEN ?? "" }, "uaegtm-staging", new Date(rec.startedAt), new Date(rec.finishedAt));
    await e.FILES.put(`benchmarks/phase-3.2/search-test-${rec.id}.json`, JSON.stringify(rec, null, 1));
    const s = await readState(e.FILES);
    const summary = rec.levels.map((l) => `${l.users} users: p95 ${l.all.p95} ms`).join("; ");
    s.searchTests = [...(s.searchTests ?? []).filter((x) => x.id !== rec.id), { id: rec.id, startedAt: rec.startedAt, finishedAt: rec.finishedAt, summary }].slice(-20);
    await e.FILES.put("benchmarks/phase-3.2/state.json", JSON.stringify(s));
    return json({ ok: true, workerCpu: rec.workerCpu });
  }
  return json({ error: "Unknown action" }, 400);
}

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const e = await env();
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[a-z0-9-]{8,60}$/.test(id)) return json({ error: "Invalid id" }, 400);
  const o = await e.FILES.get(`benchmarks/phase-3.2/search-test-${id}.json`);
  if (!o) return json({ error: "Not found" }, 404);
  return new Response(await (o as unknown as { text(): Promise<string> }).text(), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

