// Starting, finishing and failing validation / import runs of a job.

import { auditStatement } from "../audit/log";
import type { Db } from "../db/types";
import { nowIso } from "../db/types";
import type { Product } from "../data-sources/model";
import { findField } from "./catalog";
import type { JobMapping } from "./mapping";
import { emptyCounts, getCheckpoint, reportPrefix, type Counts, type PipelineBucket, type Plan, type PlanFile, type Run } from "./pipeline";
import { getJob, transitionJob } from "./repo";
import { DIMENSIONS } from "./transform";
import { listFileRows } from "./uploads";
import { analysableFiles, parseAnalysis } from "./workflow";

type Actor = { email: string; ip?: string | null };
type Fail = { ok: false; status: 400 | 404 | 409 | 503; error: string };

/** Starts a Cloudflare Workflow instance; abstracted so tests can capture calls. */
export type WorkflowStarter = { create(o: { id: string; params: { jobId: string; run: Run } }): Promise<unknown> };

export type PlanFileWithDelimiter = PlanFile & { delimiter: string };

export async function loadPlan(core: Db, jobId: string, run: Run): Promise<Plan & { files: PlanFileWithDelimiter[] }> {
  const job = await getJob(core, jobId);
  if (!job) throw new Error("Import job not found.");
  const row = await core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(jobId).first<{ mapping: string | null }>();
  if (!row?.mapping) throw new Error("The job has no saved mapping.");
  const mapping = JSON.parse(row.mapping) as JobMapping;
  const files = analysableFiles(await listFileRows(core, jobId)).map((f) => {
    const a = parseAnalysis(f);
    const m = mapping.files[f.id];
    if (!a || !m) throw new Error(`${f.original_name} has no analysis or mapping.`);
    return { id: f.id, name: f.original_name, r2Key: f.r2_key, size: f.size_bytes, headers: a.headers, mapping: m, delimiter: a.delimiter };
  });
  const src = await core.prepare("SELECT data_kind FROM data_sources WHERE id = ?").bind(job.sourceId).first<{ data_kind: string }>();
  return { jobId, sourceId: job.sourceId, product: job.product, run, files, synthetic: src?.data_kind === "synthetic" };
}

/** Clears everything a previous validation of this job left behind. */
async function resetValidation(intake: Db, bucket: PipelineBucket, jobId: string) {
  await intake.batch([
    intake.prepare("DELETE FROM import_checkpoints WHERE job_id = ? AND run = 'validate'").bind(jobId),
    intake.prepare("DELETE FROM job_keys WHERE job_id = ?").bind(jobId),
    intake.prepare("DELETE FROM job_value_counts WHERE job_id = ?").bind(jobId),
  ]);
  await deletePrefix(bucket, reportPrefix(jobId, "validate"));
}

export async function deletePrefix(bucket: PipelineBucket, prefix: string) {
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor });
    if (page.objects.length) await bucket.delete(page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

const instanceId = (jobId: string, run: Run) => `${run}-${jobId}-${Date.now().toString(36)}`;

/** mapping → validating, then starts the validation run. */
export async function startValidation(
  deps: { core: Db; intake: Db; bucket: PipelineBucket; workflow: WorkflowStarter | undefined },
  jobId: string,
  actor: Actor,
): Promise<{ ok: true } | Fail> {
  const { core, intake, bucket, workflow } = deps;
  if (!workflow) return { ok: false, status: 503, error: "Background processing isn't available in this environment." };
  const job = await getJob(core, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status !== "mapping" && job.status !== "ready") return { ok: false, status: 409, error: "Save the column mapping first." };
  const saved = await core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(jobId).first<{ mapping: string | null }>();
  if (!saved?.mapping) return { ok: false, status: 409, error: "Save the column mapping first." };

  if (job.status === "ready") {
    const back = await transitionJob(core, { jobId, to: "mapping", actor, expectedVersion: job.version });
    if (!back.ok) return { ok: false, status: 409, error: "The job changed. Reload the page." };
  }
  await resetValidation(intake, bucket, jobId);
  const current = (await getJob(core, jobId))!;
  const t = await transitionJob(core, { jobId, to: "validating", actor, expectedVersion: current.version });
  if (!t.ok) return { ok: false, status: 409, error: "The job changed. Reload the page." };

  const id = instanceId(jobId, "validate");
  await core.prepare("UPDATE import_jobs SET workflow_instance = ?, profile = NULL, progress = NULL WHERE id = ?").bind(id, jobId).run();
  await workflow.create({ id, params: { jobId, run: "validate" } });
  return { ok: true };
}

/** ready → processing (or failed → ready → processing to resume), then starts the import run. */
export async function startImport(
  deps: { core: Db; workflow: WorkflowStarter | undefined },
  jobId: string,
  actor: Actor,
): Promise<{ ok: true } | Fail> {
  const { core, workflow } = deps;
  if (!workflow) return { ok: false, status: 503, error: "Background processing isn't available in this environment." };
  const job = await getJob(core, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status === "failed") {
    const r = await transitionJob(core, { jobId, to: "ready", actor, expectedVersion: job.version, reason: "Retrying the import" });
    if (!r.ok) return { ok: false, status: 409, error: "The job changed. Reload the page." };
  } else if (job.status !== "ready") {
    return { ok: false, status: 409, error: "Run validation before importing." };
  }
  const current = (await getJob(core, jobId))!;
  const t = await transitionJob(core, { jobId, to: "processing", actor, expectedVersion: current.version });
  if (!t.ok) return { ok: false, status: 409, error: "The job changed. Reload the page." };

  const id = instanceId(jobId, "import");
  await core.prepare("UPDATE import_jobs SET workflow_instance = ?, progress = NULL WHERE id = ?").bind(id, jobId).run();
  await workflow.create({ id, params: { jobId, run: "import" } });
  return { ok: true };
}

/** ready → mapping, to change the mapping after seeing the validation results. */
export async function backToMapping(core: Db, jobId: string, actor: Actor): Promise<{ ok: true } | Fail> {
  const job = await getJob(core, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status !== "ready") return { ok: false, status: 409, error: "Only a validated job can go back to mapping." };
  const r = await transitionJob(core, { jobId, to: "mapping", actor, expectedVersion: job.version });
  return r.ok ? { ok: true } : { ok: false, status: 409, error: "The job changed. Reload the page." };
}

export function mergeCounts(a: Counts, b: Counts): Counts {
  const out = { ...a, rejectReasons: { ...a.rejectReasons }, problems: { ...a.problems }, filled: { ...a.filled } };
  for (const k of ["rows", "emptyRows", "rejected", "valid", "duplicates", "created", "updated", "unchanged", "suppressed", "parseErrors", "warnings", "extraFilled"] as const) out[k] += b[k];
  for (const [k, v] of Object.entries(b.rejectReasons)) out.rejectReasons[k] = (out.rejectReasons[k] ?? 0) + v;
  for (const [k, v] of Object.entries(b.problems)) out.problems[k] = (out.problems[k] ?? 0) + v;
  for (const [k, v] of Object.entries(b.filled)) out.filled[k] = (out.filled[k] ?? 0) + v;
  return out;
}

export type Profile = {
  run: "validate";
  finishedAt: string;
  totals: Counts;
  files: Array<{ id: string; name: string; counts: Counts }>;
  fields: Array<{ key: string; label: string; filled: number; problems: Record<string, number> }>;
  dimensions: Array<{ dim: string; label: string; distinct: number; top: Array<{ value: string; n: number }> }>;
  /** From the browser analysis: values with garbled or invalid characters. */
  encoding: { mojibake: number; invalidChars: number };
};

export type ImportReport = {
  run: "import";
  startedAt: string | null;
  finishedAt: string;
  durationMs: number | null;
  totals: Counts;
  files: Array<{ id: string; name: string; counts: Counts }>;
  warnings: string[];
};

async function collectCounts(intake: Db, plan: Plan) {
  const files: Array<{ id: string; name: string; counts: Counts }> = [];
  let totals = emptyCounts();
  for (const f of plan.files) {
    const cp = await getCheckpoint(intake, plan.jobId, plan.run, f.id);
    if (!cp?.done) throw new Error(`${f.name} wasn't fully processed.`);
    files.push({ id: f.id, name: f.name, counts: cp.counts });
    totals = mergeCounts(totals, cp.counts);
  }
  return { files, totals };
}

/** Builds the profile (validate) or report (import) and moves the job on. */
export async function finishRun(core: Db, intake: Db, plan: Plan): Promise<void> {
  const { files, totals } = await collectCounts(intake, plan);
  const at = nowIso();

  if (plan.run === "validate") {
    const fieldKeys = new Set([...Object.keys(totals.filled), ...Object.keys(totals.problems).map((k) => k.split(":")[0])]);
    const fields = [...fieldKeys]
      .map((key) => ({
        key,
        label: findField(plan.product as Product, key)?.label ?? key,
        filled: totals.filled[key] ?? 0,
        problems: Object.fromEntries(Object.entries(totals.problems).filter(([k]) => k.split(":")[0] === key).map(([k, n]) => [k.split(":")[1], n])),
      }))
      .sort((a, b) => b.filled - a.filled);

    const dimensions: Profile["dimensions"] = [];
    for (const d of DIMENSIONS[plan.product]) {
      const { results } = await intake.prepare("SELECT value, n FROM job_value_counts WHERE job_id = ? AND dim = ? ORDER BY n DESC, value LIMIT 15").bind(plan.jobId, d.dim).all<{ value: string; n: number }>();
      const distinct = await intake.prepare("SELECT count(*) AS c FROM job_value_counts WHERE job_id = ? AND dim = ?").bind(plan.jobId, d.dim).first<{ c: number }>();
      if (results.length) dimensions.push({ dim: d.dim, label: d.label, distinct: distinct?.c ?? 0, top: results });
    }

    const encoding = { mojibake: 0, invalidChars: 0 };
    for (const f of analysableFiles(await listFileRows(core, plan.jobId))) {
      const a = parseAnalysis(f);
      for (const c of a?.columns ?? []) {
        encoding.mojibake += c.mojibake;
        encoding.invalidChars += c.invalidChars;
      }
    }
    const profile: Profile = { run: "validate", finishedAt: at, totals, files, fields, dimensions, encoding };
    await core.prepare("UPDATE import_jobs SET profile = ?, progress = NULL WHERE id = ?").bind(JSON.stringify(profile), plan.jobId).run();
    await transitionJob(core, { jobId: plan.jobId, to: "ready", actor: "system" });
    return;
  }

  const job = await getJob(core, plan.jobId);
  const startedAt = job?.startedAt ?? null;
  const warnings: string[] = [];
  if (totals.suppressed) warnings.push(`${totals.suppressed} row(s) matched the suppression list and were not imported.`);
  if (totals.warnings) warnings.push(`${totals.warnings} value(s) couldn't be cleaned and were left out. See the error report.`);
  if (totals.parseErrors) warnings.push(`${totals.parseErrors} row(s) had quoting problems.`);
  const report: ImportReport = {
    run: "import",
    startedAt,
    finishedAt: at,
    durationMs: startedAt ? Date.parse(at) - Date.parse(startedAt) : null,
    totals,
    files,
    warnings,
  };
  await core.batch([
    core
      .prepare(
        "UPDATE import_jobs SET report = ?, progress = NULL, rows_processed = ?, rows_rejected = ?, rows_duplicate = ?, rows_updated = ?, rows_skipped = ? WHERE id = ?",
      )
      .bind(JSON.stringify(report), totals.rows - totals.emptyRows, totals.rejected, totals.duplicates, totals.updated, totals.unchanged + totals.suppressed, plan.jobId),
    auditStatement(core, { actor: "system", action: "import_job.completed", targetType: "import_job", targetId: plan.jobId, detail: { created: totals.created, updated: totals.updated, rejected: totals.rejected } }, at),
  ]);
  await transitionJob(core, { jobId: plan.jobId, to: "completed", actor: "system" });
  // Validation scratch data is no longer needed once the import has finished.
  await intake.batch([
    intake.prepare("DELETE FROM job_keys WHERE job_id = ?").bind(plan.jobId),
    intake.prepare("DELETE FROM job_value_counts WHERE job_id = ?").bind(plan.jobId),
  ]);
}

/** A run that failed after its retries: validation returns to mapping, an import becomes failed (resumable). */
export async function failRun(core: Db, plan: Pick<Plan, "jobId" | "run">, message: string): Promise<void> {
  const job = await getJob(core, plan.jobId);
  if (!job) return;
  const reason = message.slice(0, 500);
  if (plan.run === "validate" && job.status === "validating") await transitionJob(core, { jobId: plan.jobId, to: "mapping", actor: "system", reason: `Validation failed: ${reason}` });
  else if (plan.run === "import" && job.status === "processing") await transitionJob(core, { jobId: plan.jobId, to: "failed", actor: "system", reason });
  await core.prepare("UPDATE import_jobs SET progress = NULL WHERE id = ?").bind(plan.jobId).run();
}

export async function isStopped(core: Db, jobId: string, run: Run): Promise<boolean> {
  const job = await getJob(core, jobId);
  return !job || job.status !== (run === "validate" ? "validating" : "processing");
}
