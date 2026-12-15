// Phase 3.2 benchmark, local rehearsal on the real D1 engine (workerd's SQLite via Wrangler):
// loads the synthetic lean dataset, measures billable writes and bytes per business, checks that the
// bulk loader writes exactly what Publish writes, and runs the query suite. Same code as the remote run.
// UAEGTM_BENCH_SIZE (default 5000), UAEGTM_BENCH_RUNS (default 5), UAEGTM_BENCH_OUT=<file> for JSON.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { metered, newMeter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import { refreshCounts } from "@/lib/search/local-counts";
import { upsertStatements } from "@/lib/search/local-index";
import { benchBusiness, bulkInsertStatements } from "./lean";
import { cases, runCase, runConcurrent } from "./queries";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-bench-d1-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

const SIZE = Number(process.env.UAEGTM_BENCH_SIZE ?? 5000);
const RUNS = Number(process.env.UAEGTM_BENCH_RUNS ?? 5);
const SEED = 3202;

it("loads the synthetic dataset, measures its cost and runs the query suite", async () => {
  const cfg = join(dir, "wrangler.json");
  writeFileSync(cfg, JSON.stringify({ name: "uaegtm-bench", compatibility_date: "2026-12-01", d1_databases: [{ binding: "LOCAL_DB", database_name: "bench-local", database_id: "00000000-0000-4000-8000-000000000041", migrations_dir: join(ROOT, "migrations/local") }] }));
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "LOCAL_DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: "pipe" });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  const raw = (proxy.env as Record<string, Db>).LOCAL_DB;
  const m = newMeter();
  const db = metered(raw, m);
  const at = "2026-12-15T00:00:00.000Z";

  // 1. Same businesses through Publish's writer and the bulk loader: identical search-index writes.
  const sample = Array.from({ length: 200 }, (_, k) => benchBusiness(SEED, 90_000_000 + k));
  let viaPublish = 0;
  for (const d of sample) viaPublish += (await raw.batch(await upsertStatements(raw, d, at))).reduce((a, r) => a + ((r.meta as { rows_written?: number }).rows_written ?? 0), 0);
  const moved = sample.map((d) => ({ ...d, locationId: d.locationId.replace("loc_bench_9", "loc_bench_8") }));
  const bulk = await raw.batch(bulkInsertStatements(raw, moved, "bench", at));
  const viaBulk = bulk.slice(1, -1).reduce((a, r) => a + ((r.meta as { rows_written?: number }).rows_written ?? 0), 0);
  expect(viaBulk).toBe(viaPublish);
  // A retried chunk writes nothing but the version bump.
  expect((await raw.batch(bulkInsertStatements(raw, moved, "bench", at))).reduce((a, r) => a + ((r.meta as { rows_written?: number }).rows_written ?? 0), 0)).toBe(1);
  await raw.batch([raw.prepare("DELETE FROM search_local_words"), raw.prepare("DELETE FROM search_local_categories"), raw.prepare("DELETE FROM search_local"), raw.prepare("DELETE FROM locations")]);

  // 2. Load.
  const before = { ...m };
  const t0 = Date.now();
  for (let i = 0; i < SIZE; i += 400) {
    const docs = Array.from({ length: Math.min(400, SIZE - i) }, (_, k) => benchBusiness(SEED, i + k));
    await db.batch(bulkInsertStatements(db, docs, "bench", at));
  }
  const loadMs = Date.now() - t0;
  const t1 = Date.now();
  const refresh = await refreshCounts(db);
  const refreshMs = Date.now() - t1;
  await raw.prepare("PRAGMA optimize").run(); // as after every load and publish (D1 docs: run after index changes)
  const count = (await raw.prepare("SELECT COUNT(*) AS n FROM search_local").first<{ n: number }>())!.n;
  expect(count).toBe(SIZE);
  const stats = (await raw.prepare("SELECT (SELECT COUNT(*) FROM search_local_words) AS terms, (SELECT COUNT(*) FROM search_local_categories) AS cats").first<{ terms: number; cats: number }>())!;
  const load = {
    businesses: SIZE,
    ms: loadMs,
    perSecond: Math.round(SIZE / (loadMs / 1000)),
    writesPerBusiness: +((m.rowsWritten - before.rowsWritten) / SIZE).toFixed(2),
    searchIndexWritesPerBusiness: +(viaPublish / sample.length).toFixed(2),
    bytesPerBusiness: m.sizeAfter ? Math.round(m.sizeAfter / SIZE) : null,
    keywordsPerBusiness: +(stats.terms / SIZE).toFixed(2),
    categoriesPerBusiness: +(stats.cats / SIZE).toFixed(2),
    countsRefresh: { ...refresh, ms: refreshMs },
  };

  // 3. Query suite.
  const all = cases(SIZE, SEED);
  const results = [];
  for (const c of all) results.push(await runCase(raw, c, RUNS));
  const concurrency = [await runConcurrent(raw, all, 10, 2), await runConcurrent(raw, all, 50, 1)];
  const report = { environment: "local D1 engine (Wrangler/workerd), not Cloudflare", load, cases: results, concurrency };
  if (process.env.UAEGTM_BENCH_OUT) writeFileSync(process.env.UAEGTM_BENCH_OUT, JSON.stringify(report, null, 1));
  for (const r of results) expect(r.warm.errors, `${r.name}: ${r.cold.error ?? ""}`).toBe(0);
  for (const r of results) expect(r.cold.error, r.name).toBeUndefined();
  // Every result-producing case finds something on this dataset (the suite is meaningful).
  for (const r of results.filter((x) => !["rare_category", "two_words"].includes(x.name))) expect(r.warm.meanResults, r.name).toBeGreaterThan(0);
}, 900_000);
