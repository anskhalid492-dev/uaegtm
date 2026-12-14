// Test helper: runs a CSV through the real import pipeline (analyse → map → validate → import) on
// fresh SQLite databases, exactly like the Workflow does. For tests and local, read-only profiling.
import { createSource } from "../data-sources/repo";
import { createTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { testPrivacyKeys } from "../privacy/keys";
import { memoryJournal } from "../privacy/journal";
import type { PrivacyCtx } from "../privacy/suppression";
import { createAnalyzer } from "./analyze";
import { parseCsv } from "./csv-stream";
import { initialFileMapping } from "./mapping";
import { processChunk, type PipelineBucket, type Plan } from "./pipeline";
import { createJob, transitionJob } from "./repo";
import { finishRun, loadPlan, startImport, startValidation, type WorkflowStarter } from "./runs";

const admin = { email: "test-admin@example.com" };

function memoryBucket(): PipelineBucket {
  const objects = new Map<string, Uint8Array>();
  return {
    async get(key, opts) {
      const o = objects.get(key);
      if (!o) return null;
      const slice = opts?.range ? o.subarray(opts.range.offset, opts.range.offset + opts.range.length) : o;
      return { arrayBuffer: async () => slice.slice().buffer };
    },
    async put(key, value) {
      objects.set(key, typeof value === "string" ? new TextEncoder().encode(value) : value);
    },
    async list({ prefix }) {
      return { objects: [...objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false };
    },
    async delete(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) objects.delete(k);
    },
  };
}

export async function importCsvForTest(csv: string, opts: { name?: string; core?: ReturnType<typeof createTestDb>; intake?: Db; dataKind?: "real" | "synthetic" } = {}) {
  const core = opts.core ?? createTestDb("core");
  const intake = opts.intake ?? createTestDb("local");
  const bucket = memoryBucket();
  const privacy: PrivacyCtx = { core, keys: await testPrivacyKeys(), journal: memoryJournal() };
  const workflow: WorkflowStarter = { create: async () => undefined };
  const s = await createSource(core, { dataKind: opts.dataKind ?? "synthetic", name: opts.name ?? "Test businesses", product: "local", description: null, owner: "Team", collectionMethod: "Test", collectedOn: null, usagePermission: "pending", usageNotes: null, publishAllowed: false, refreshCadence: "one_off", status: "active" }, admin);
  if (!s.ok) throw new Error("source");
  const j = await createJob(core, s.source.id, admin);
  if (!j.ok) throw new Error("job");
  const jobId = j.job.id;
  const bytes = new TextEncoder().encode(csv);
  const fileId = crypto.randomUUID();
  const key = `imports/${jobId}/${fileId}/original.csv`;
  await bucket.put(key, bytes);
  const rows = parseCsv(csv).rows;
  const a = createAnalyzer(rows[0]);
  rows.slice(1).forEach((r) => a.addRow(r));
  const analysis = a.finish({ delimiter: ",", hadBom: false, durationMs: 1 });
  const mapping = initialFileMapping("local", analysis.headers, analysis.columns.map((c) => c.filled));
  await core.batch([
    core
      .prepare("INSERT INTO import_files (id, job_id, kind, format, r2_key, original_name, size_bytes, status, analysis, created_at) VALUES (?, ?, 'original', 'csv', ?, 'file.csv', ?, 'uploaded', ?, ?)")
      .bind(fileId, jobId, key, bytes.length, JSON.stringify(analysis), new Date().toISOString()),
    core.prepare("UPDATE import_jobs SET mapping = ? WHERE id = ?").bind(JSON.stringify({ catalogVersion: 1, files: { [fileId]: mapping } }), jobId),
  ]);
  for (const to of ["uploaded", "analyzing", "mapping"] as const) await transitionJob(core, { jobId, to, actor: admin });
  const runAll = async (plan: Plan) => {
    for (const f of plan.files)
      for (let i = 0; i < 100000; i++) {
        const r = await processChunk(plan, f, { core, intake, bucket, privacy, chunkBytes: 256 * 1024 });
        if (r.done) break;
      }
    await finishRun(core, intake, plan);
  };
  await startValidation({ core, intake, bucket, workflow }, jobId, admin);
  await runAll(await loadPlan(core, jobId, "validate"));
  await startImport({ core, workflow }, jobId, admin);
  await runAll(await loadPlan(core, jobId, "import"));
  return { core, intake, sourceId: s.source.id, jobId, privacy };
}
