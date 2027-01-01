// Test helper: runs a CSV through the real import pipeline (analyse → map → validate → import) on
// fresh SQLite databases, exactly like the Workflow does. For tests and local, read-only profiling.
import { createTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { testPrivacyKeys } from "../privacy/keys";
import { memoryJournal } from "../privacy/journal";
import type { PrivacyCtx } from "../privacy/suppression";
import { processChunk, type PipelineBucket, type Plan } from "./pipeline";
import { createJob } from "./repo";
import { addSyntheticFile, createSyntheticJob, finishSyntheticJob } from "./synthetic-job";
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

async function newJob(core: Db, sourceId: string) {
  const j = await createJob(core, sourceId, admin);
  if (!j.ok) throw new Error(`Could not create the import job: ${JSON.stringify(j)}`);
  return { sourceId, jobId: j.job.id };
}

export async function importCsvForTest(csv: string, opts: { name?: string; core?: ReturnType<typeof createTestDb>; intake?: Db; dataKind?: "real" | "synthetic"; product?: "local" | "b2b"; jobName?: string; sourceId?: string } = {}) {
  const core = opts.core ?? createTestDb("core");
  const intake = opts.intake ?? createTestDb(opts.product ?? "local");
  const bucket = memoryBucket();
  const privacy: PrivacyCtx = { core, keys: await testPrivacyKeys(), journal: memoryJournal() };
  const workflow: WorkflowStarter = { create: async () => undefined };
  // A later import into an existing source (a re-export), or a new source.
  const { sourceId, jobId } = opts.sourceId ? await newJob(core, opts.sourceId) : await createSyntheticJob(core, opts.name ?? "Test businesses", "", admin, opts.dataKind ?? "synthetic", opts.product ?? "local");
  await addSyntheticFile(core, bucket, jobId, crypto.randomUUID(), "file.csv", csv, { inMemoryTest: true });
  await finishSyntheticJob(core, jobId, admin);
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
  return { core, intake, sourceId, jobId, privacy, bucket };
}
