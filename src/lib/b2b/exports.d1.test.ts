// Exports on the real D1 engine (C-56 §9.7): download slots under concurrency, and what an export
// of 100 / 1,000 / 5,000 / 10,000 records costs: time, CPU spent in our code, memory while
// streaming, D1 rows read and written, batches, an interruption at the halfway point.
// CI runs up to 1,000 records; set UAEGTM_EXPORT_PERF=1 for the full set and
// UAEGTM_EXPORT_PERF_OUT=<file> to write the measurements as JSON. Synthetic data only.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { DEFAULT_ACCESS, saveAccess } from "@/lib/access/settings";
import { grant } from "@/lib/credits/ledger";
import { changePrice } from "@/lib/credits/prices";
import { diff, metered, newMeter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import {
  normalizeB2BChunk,
  startB2BNormalize,
} from "@/lib/normalize/b2b-batch";
import {
  b2bPublicationReadiness,
  publishB2BBatch,
} from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { generateB2B } from "@/lib/synthetic/b2b";
import { createWorkspace } from "@/lib/workspaces/service";
import {
  acquireLease,
  confirmExport,
  previewExport,
  startDownload,
  type ExportDeps,
} from "./exports";

const FULL = process.env.UAEGTM_EXPORT_PERF === "1";
const SIZES = FULL ? [100, 1000, 5000, 10_000] : [100, 1000];
const PEOPLE = Math.max(...SIZES);
const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-export-d1-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
let raw: Record<string, Db>;
let deps: ExportDeps;
const m = { core: newMeter(), b2b: newMeter(), identity: newMeter() };
const actor = {
  userId: "perf-user",
  email: "perf@example.com",
  emailVerified: true,
};
let ws = "";
let people: string[] = [];
const key = () => crypto.randomUUID().replace(/-/g, "");

afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

beforeAll(async () => {
  const cfg = join(dir, "wrangler.json");
  const db = (binding: string, set: string, n: number) => ({
    binding,
    database_name: `export-${binding}`,
    database_id: `00000000-0000-4000-8000-0000000002${n}`,
    migrations_dir: join(ROOT, `migrations/${set}`),
  });
  writeFileSync(
    cfg,
    JSON.stringify({
      name: "uaegtm-export-d1",
      compatibility_date: "2026-12-01",
      d1_databases: [
        db("DB", "core", 10),
        db("B2B_DB", "b2b", 11),
        db("IDENTITY_DB", "identity", 12),
      ],
    }),
  );
  for (const b of ["DB", "B2B_DB", "IDENTITY_DB"])
    execFileSync(
      "npx",
      [
        "wrangler",
        "d1",
        "migrations",
        "apply",
        b,
        "--local",
        "--persist-to",
        join(dir, "state"),
        "-c",
        cfg,
      ],
      {
        cwd: ROOT,
        env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
        stdio: "pipe",
      },
    );
  proxy = await getPlatformProxy({
    configPath: cfg,
    persist: { path: join(dir, "state", "v3") },
  });
  raw = proxy.env as Record<string, Db>;
  const core = metered(raw.DB, m.core);
  const b2b = metered(raw.B2B_DB, m.b2b);
  const identity = metered(raw.IDENTITY_DB, m.identity);
  const keys = await testContactKeys();
  const { csv } = generateB2B({ people: PEOPLE, seed: 77, distinct: true });
  const imp = await importCsvForTest(csv, {
    core: core as never,
    intake: b2b,
    product: "b2b",
    name: "Synthetic B2B export perf",
  });
  const nd = {
    core,
    b2b,
    identity,
    contactKeys: keys,
    privacy: { ...imp.privacy, core },
    history: memoryHistory(),
    actor: "perf",
  };
  const s = await startB2BNormalize(nd, imp.jobId, "perf");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 100_000; i++)
    if ((await normalizeB2BChunk(nd, s.batchId, 250)).done) break;
  const ready = await b2bPublicationReadiness(
    { core, b2b, identity, appEnv: "staging" },
    s.batchId,
  );
  const pub = await publishB2BBatch(
    { core, b2b, identity, privacy: nd.privacy },
    s.batchId,
    "perf",
    ready,
  );
  if (!pub.ok) throw new Error("publish failed");
  deps = {
    core,
    b2b,
    identity,
    contactKeys: keys,
    privacy: nd.privacy,
    appEnv: "staging",
  };
  await changePrice(core, { email: "admin@example.com" }, "b2b.email_reveal", {
    credits: 1,
    description: "Test value",
    enabled: true,
    isTest: true,
    effectiveAt: "",
    reason: "Perf test",
  });
  await saveAccess(
    core,
    {
      ...DEFAULT_ACCESS,
      exportsEnabled: true,
      exportRequestsPerMinute: 60,
      concurrentDownloadsPerUser: 5,
    },
    { email: "admin@example.com" },
  );
  const at = new Date().toISOString();
  await raw.DB.prepare(
    `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Perf', ?, 1, ?, ?)`,
  )
    .bind(actor.userId, actor.email, at, at)
    .run();
  const w = await createWorkspace(core, actor, {
    name: "Perf",
    website: null,
    industry: null,
    companySize: null,
    primaryUse: "sales",
  });
  if (!w.ok) throw new Error(w.error);
  ws = w.workspace.id;
  await grant(core, {
    workspaceId: ws,
    source: "admin_grant",
    credits: 100_000,
    expiresAt: null,
    actor: { type: "admin", id: "admin@example.com" },
    reason: "Perf test",
    idempotencyKey: key(),
  });
  const { results } = await raw.B2B_DB.prepare(
    "SELECT 'b2b:' || contact_id AS ref FROM search_people WHERE visible = 1 ORDER BY contact_id",
  ).all<{ ref: string }>();
  people = results.map((r) => r.ref);
}, 900_000);

describe("exports on the real D1 engine", () => {
  it("download slots: 20 simultaneous requests against a limit of 2 get exactly 2", async () => {
    const id = `exp_${"a".repeat(24)}`;
    const at = new Date().toISOString();
    await raw.DB.prepare(
      "INSERT INTO exports (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, record_ids, order_seed, status, created_at, valid_until) VALUES (?, ?, ?, 'lease-test-key-0001', 'csv', 'people', 'selection', '[]', 0, 0, '[]', 1, 'confirmed', ?, ?)",
    )
      .bind(
        id,
        ws,
        actor.userId,
        at,
        new Date(Date.now() + 86_400_000).toISOString(),
      )
      .run();
    const now = new Date();
    const got = await Promise.all(
      Array.from({ length: 20 }, () =>
        acquireLease(raw.DB, {
          exportId: id,
          workspaceId: ws,
          userId: actor.userId,
          now,
          perUser: 2,
          perWorkspace: 10,
        }),
      ),
    );
    expect(got.filter(Boolean)).toHaveLength(2);
    await raw.DB.prepare(
      "UPDATE export_downloads SET outcome = 'interrupted' WHERE export_id = ?",
    )
      .bind(id)
      .run();
  });

  it(`measures exports of ${SIZES.join(" / ")} records (streamed, nothing stored)`, async () => {
    const out: Record<string, unknown>[] = [];
    for (const n of SIZES) {
      const sel = {
        kind: "people",
        refs: people.slice(0, n),
        fields: ["email"],
      };
      const snap = () => ({
        core: { ...m.core },
        b2b: { ...m.b2b },
        identity: { ...m.identity },
        t: performance.now(),
        cpu: process.cpuUsage(),
      });
      const cost = (a: ReturnType<typeof snap>, b: ReturnType<typeof snap>) => {
        const d = [
          diff(a.core, b.core),
          diff(a.b2b, b.b2b),
          diff(a.identity, b.identity),
        ];
        const cpu = process.cpuUsage(a.cpu);
        return {
          ms: Math.round(b.t - a.t),
          cpuMs: Math.round((cpu.user + cpu.system) / 1000),
          rowsRead: d.reduce((s, x) => s + x.rowsRead, 0),
          rowsWritten: d.reduce((s, x) => s + x.rowsWritten, 0),
          queries: d.reduce((s, x) => s + x.queries, 0),
        };
      };
      const s0 = snap();
      const p = await previewExport(deps, actor, ws, sel);
      if (!p.ok) throw new Error(p.message);
      const s1 = snap();
      const c = await confirmExport(
        deps,
        actor,
        ws,
        sel,
        p.preview.quote.token,
        key(),
      );
      if (!c.ok) throw new Error(c.message);
      const s2 = snap();
      expect(c.export.records).toBe(n);
      expect(c.export.credits).toBe(p.preview.quote.total); // not every synthetic person has an email

      // Full download, reading chunk by chunk like a browser; memory sampled while streaming.
      const d = await startDownload(deps, actor, c.export.id);
      if (!d.ok) throw new Error(d.message);
      const reader = d.stream.getReader();
      const dec = new TextDecoder();
      let bytes = 0;
      let lines = 0;
      let chunks = 0;
      let heapPeak = 0;
      const heap0 = process.memoryUsage().heapUsed;
      for (;;) {
        const r = await reader.read();
        if (r.done) break;
        chunks++;
        bytes += r.value.byteLength;
        lines += (dec.decode(r.value).match(/\r\n/g) ?? []).length;
        heapPeak = Math.max(heapPeak, process.memoryUsage().heapUsed - heap0);
      }
      const s3 = snap();
      expect(lines).toBe(n + 1);
      const dl = await raw.DB.prepare(
        "SELECT outcome, rows_written FROM export_downloads WHERE export_id = ?",
      )
        .bind(c.export.id)
        .first<{ outcome: string; rows_written: number }>();
      expect(dl).toEqual({ outcome: "completed", rows_written: n });

      // Interrupted halfway: stays interrupted; the retry is free.
      const credits = await raw.DB.prepare(
        "SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ?",
      )
        .bind(ws)
        .first<{ n: number }>();
      const again = await startDownload(deps, actor, c.export.id);
      if (!again.ok) throw new Error(again.message);
      const r2 = again.stream.getReader();
      let read = 0;
      while (read < Math.ceil(chunks / 2)) {
        await r2.read();
        read++;
      }
      await r2.cancel();
      const last = await raw.DB.prepare(
        "SELECT outcome, rows_written FROM export_downloads WHERE export_id = ? ORDER BY started_at DESC, rowid DESC LIMIT 1",
      )
        .bind(c.export.id)
        .first<{ outcome: string; rows_written: number }>();
      expect(last!.outcome).toBe("interrupted");
      expect(last!.rows_written).toBeLessThan(n + 1);
      expect(
        await raw.DB.prepare(
          "SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ?",
        )
          .bind(ws)
          .first(),
      ).toEqual(credits);

      out.push({
        records: n,
        preview: cost(s0, s1),
        confirm: cost(s1, s2),
        download: {
          ...cost(s2, s3),
          bytes,
          chunks,
          heapPeakMB: +(heapPeak / 1048576).toFixed(1),
        },
        interruptedAtRow: last!.rows_written,
      });
    }
    console.log("export measurements", JSON.stringify(out, null, 1));
    if (process.env.UAEGTM_EXPORT_PERF_OUT)
      writeFileSync(
        process.env.UAEGTM_EXPORT_PERF_OUT,
        JSON.stringify(out, null, 1),
      );
  }, 1_800_000);
});
