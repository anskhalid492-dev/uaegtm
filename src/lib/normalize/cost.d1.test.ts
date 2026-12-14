// What the pipeline costs per business on the real D1 engine (C-50): billable rows written (index
// writes included), rows read and storage, per step, using D1's own `meta`. Synthetic data only.
// Set UAEGTM_COST_OUT=<file> to write the measurements as JSON.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { diff, metered, newMeter, type Meter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { normalizeChunk, startNormalize } from "./batch";
import { publishBatch } from "./publish";
import { memoryHistory } from "./history.testutil";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-cost-d1-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

it("measures billable writes, reads and storage per business for every pipeline step", async () => {
  const cfg = join(dir, "wrangler.json");
  const db = (binding: string, set: string, n: number) => ({ binding, database_name: `cost-${binding}`, database_id: `00000000-0000-4000-8000-0000000000${n}`, migrations_dir: join(ROOT, `migrations/${set}`) });
  writeFileSync(cfg, JSON.stringify({ name: "uaegtm-cost", compatibility_date: "2026-12-01", d1_databases: [db("DB", "core", 30), db("LOCAL_DB", "local", 31), db("IDENTITY_DB", "identity", 32)] }));
  for (const b of ["DB", "LOCAL_DB", "IDENTITY_DB"]) execFileSync("npx", ["wrangler", "d1", "migrations", "apply", b, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: "pipe" });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  const env = proxy.env as Record<string, Db>;
  const m = { core: newMeter(), local: newMeter(), identity: newMeter() };
  const core = metered(env.DB, m.core);
  const local = metered(env.LOCAL_DB, m.local);
  const identity = metered(env.IDENTITY_DB, m.identity);
  const snap = () => ({ core: { ...m.core }, local: { ...m.local }, identity: { ...m.identity } });
  const step = (a: ReturnType<typeof snap>, b: ReturnType<typeof snap>) => ({ core: diff(a.core, b.core), local: diff(a.local, b.local), identity: diff(a.identity, b.identity) });

  const csv = readFileSync(join(ROOT, "e2e/fixtures/synthetic-fitness.csv"), "utf8").replace(/^﻿/, "");
  const s0 = snap();
  const imp = await importCsvForTest(csv, { core: core as never, intake: local });
  const s1 = snap();
  const deps = { core, local, identity, contactKeys: await testContactKeys(), privacy: { ...imp.privacy, core }, history: memoryHistory(), actor: "cost" };
  const run = async () => {
    const s = await startNormalize(deps, imp.jobId, "cost");
    if (!s.ok) throw new Error(s.error);
    for (let i = 0; i < 100; i++) if ((await normalizeChunk(deps, s.batchId)).done) break;
    return s.batchId;
  };
  const batchId = await run();
  const s2 = snap();
  // Normalising the same, unchanged records again (e.g. a repeated import): should write next to nothing.
  await local.prepare("UPDATE normalize_batches SET status = 'running', next_staged_id = 0 WHERE batch_id = ?").bind(batchId).run();
  await run();
  const s3 = snap();
  await publishBatch({ core, local, identity, privacy: deps.privacy }, batchId, "cost", { ok: true });
  const s4 = snap();

  const n = (await env.LOCAL_DB.prepare("SELECT COUNT(*) AS n FROM locations").first<{ n: number }>())!.n;
  const per = (x: Meter) => ({ written: +(x.rowsWritten / n).toFixed(1), read: +(x.rowsRead / n).toFixed(1) });
  const steps = { import: step(s0, s1), normalize: step(s1, s2), renormalizeUnchanged: step(s2, s3), publish: step(s3, s4) };
  const report = {
    businesses: n,
    perBusiness: Object.fromEntries(Object.entries(steps).map(([k, v]) => [k, { local: per(v.local), identity: per(v.identity), core: per(v.core) }])),
    totalWrittenPerBusiness: +((["import", "normalize", "publish"] as const).reduce((a, k) => a + steps[k].local.rowsWritten + steps[k].identity.rowsWritten + steps[k].core.rowsWritten, 0) / n).toFixed(1),
    sizeBytes: { local: m.local.sizeAfter, identity: m.identity.sizeAfter, core: m.core.sizeAfter },
  };
  if (process.env.UAEGTM_COST_OUT) writeFileSync(process.env.UAEGTM_COST_OUT, JSON.stringify(report, null, 1));
  expect(n).toBe(240);
  // Regression guards (C-50). Measured 2026-12-14: 122 → 43.1 per business; unchanged re-runs ≈ 0.
  expect(report.totalWrittenPerBusiness).toBeLessThanOrEqual(50);
  // Only progress checkpoints are written (one per chunk), never record data.
  expect((steps.renormalizeUnchanged.local.rowsWritten + steps.renormalizeUnchanged.identity.rowsWritten) / n).toBeLessThan(0.1);
}, 600_000);
