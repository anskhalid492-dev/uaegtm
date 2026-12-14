// Analysis results, column mappings and mapping templates for import jobs.

import { auditStatement } from "../audit/log";
import { isUniqueViolation, newId, nowIso, type Db } from "../db/types";
import type { Product } from "../data-sources/model";
import { validateAnalysis, type FileAnalysis } from "./analyze";
import { CATALOG_VERSION } from "./catalog";
import { validateFileMapping, validateTemplateMapping, type JobMapping, type TemplateMapping } from "./mapping";
import { getJob, transitionJob } from "./repo";
import { listFileRows, type FileRow } from "./uploads";

type Actor = { email: string; ip?: string | null };
type Fail = { ok: false; status: 400 | 404 | 409; error: string; errors?: string[] };

/** CSV files whose contents get analysed and mapped: uploaded CSVs and converted Excel sheets. */
export function analysableFiles(files: FileRow[]): FileRow[] {
  return files.filter((f) => f.status === "uploaded" && f.format === "csv");
}

export function parseAnalysis(f: FileRow): FileAnalysis | null {
  if (!f.analysis) return null;
  try {
    return JSON.parse(f.analysis) as FileAnalysis;
  } catch {
    return null;
  }
}

/** Moves an uploaded job into analysis (uploaded → analyzing). Repeating it is harmless. */
export async function startAnalysis(db: Db, jobId: string, actor: Actor): Promise<{ ok: true } | Fail> {
  const job = await getJob(db, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status === "analyzing" || job.status === "mapping") return { ok: true };
  if (job.status !== "uploaded") return { ok: false, status: 409, error: "Finish uploading files first." };
  const r = await transitionJob(db, { jobId, to: "analyzing", actor, expectedVersion: job.version });
  return r.ok ? { ok: true } : { ok: false, status: 409, error: "The job changed. Reload the page." };
}

/**
 * Stores one file's analysis. When every analysable file has one, the job moves
 * on to mapping. Re-analysing during mapping replaces the stored result.
 */
export async function saveAnalysis(db: Db, jobId: string, fileId: string, raw: unknown, actor: Actor): Promise<{ ok: true; allDone: boolean } | Fail> {
  const job = await getJob(db, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status !== "analyzing" && job.status !== "mapping") return { ok: false, status: 409, error: "This job isn't being analysed." };
  const files = analysableFiles(await listFileRows(db, jobId));
  const file = files.find((f) => f.id === fileId);
  if (!file) return { ok: false, status: 404, error: "File not found or not analysable." };
  const analysis = validateAnalysis(raw);
  if (!analysis) return { ok: false, status: 400, error: "The analysis result is malformed." };

  const text = JSON.stringify(analysis);
  if (text.length > 1_000_000) return { ok: false, status: 400, error: "The analysis result is too large." };
  await db.prepare("UPDATE import_files SET analysis = ? WHERE id = ?").bind(text, fileId).run();

  const allDone = files.every((f) => f.id === fileId || f.analysis);
  if (allDone && job.status === "analyzing") {
    const rowsTotal = files.reduce((s, f) => s + (f.id === fileId ? analysis.rowCount - analysis.emptyRows : (parseAnalysis(f)?.rowCount ?? 0) - (parseAnalysis(f)?.emptyRows ?? 0)), 0);
    await db.prepare("UPDATE import_jobs SET rows_total = ? WHERE id = ?").bind(rowsTotal, jobId).run();
    await transitionJob(db, { jobId, to: "mapping", actor });
  }
  return { ok: true, allDone };
}

/** Validates and stores the job's working mapping (one FileMapping per analysable file). */
export async function saveMapping(db: Db, jobId: string, raw: unknown, actor: Actor): Promise<{ ok: true } | Fail> {
  const job = await getJob(db, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status !== "mapping") return { ok: false, status: 409, error: "Mapping is only possible after analysis." };

  const files = analysableFiles(await listFileRows(db, jobId));
  const filesRaw = raw && typeof raw === "object" ? (raw as { files?: unknown }).files : undefined;
  if (!filesRaw || typeof filesRaw !== "object") return { ok: false, status: 400, error: "Mapping is missing." };

  const out: JobMapping = { catalogVersion: CATALOG_VERSION, files: {} };
  const errors: string[] = [];
  for (const f of files) {
    const a = parseAnalysis(f);
    if (!a) return { ok: false, status: 409, error: "Every file needs an analysis before mapping." };
    const v = validateFileMapping(job.product, a.headers, (filesRaw as Record<string, unknown>)[f.id]);
    if (v.ok) out.files[f.id] = v.value;
    else errors.push(...v.errors.map((e) => `${f.original_name}: ${e}`));
  }
  if (errors.length) return { ok: false, status: 400, error: "The mapping has problems.", errors };

  const at = nowIso();
  await db.batch([
    db.prepare("UPDATE import_jobs SET mapping = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(out), at, jobId),
    auditStatement(db, { actor: actor.email, action: "import_job.mapping_saved", targetType: "import_job", targetId: jobId, ip: actor.ip, detail: { files: files.length } }, at),
  ]);
  return { ok: true };
}

export type MappingTemplate = {
  id: string;
  sourceId: string | null;
  sourceName: string | null;
  product: Product;
  name: string;
  version: number;
  mapping: TemplateMapping;
  createdAt: string;
  createdBy: string;
};

type TemplateRow = {
  id: string;
  source_id: string | null;
  source_name: string | null;
  product: Product;
  name: string;
  version: number;
  mapping: string;
  created_at: string;
  created_by: string;
};

const fromRow = (r: TemplateRow): MappingTemplate => ({
  id: r.id,
  sourceId: r.source_id,
  sourceName: r.source_name,
  product: r.product,
  name: r.name,
  version: r.version,
  mapping: JSON.parse(r.mapping) as TemplateMapping,
  createdAt: r.created_at,
  createdBy: r.created_by,
});

/** Latest version of each template, optionally for one product. */
export async function listTemplates(db: Db, product?: Product): Promise<MappingTemplate[]> {
  const { results } = await db
    .prepare(
      `SELECT t.*, s.name AS source_name FROM mapping_templates t LEFT JOIN data_sources s ON s.id = t.source_id
       WHERE (? IS NULL OR t.product = ?)
         AND t.version = (SELECT max(version) FROM mapping_templates x WHERE x.name = t.name AND x.source_id IS t.source_id)
       ORDER BY t.name COLLATE NOCASE`,
    )
    .bind(product ?? null, product ?? null)
    .all<TemplateRow>();
  return results.map(fromRow);
}

/** Saves a template. Saving again under the same source and name creates the next version. */
export async function saveTemplate(
  db: Db,
  input: { sourceId: string; name: unknown; mapping: unknown },
  actor: Actor,
): Promise<{ ok: true; template: MappingTemplate } | Fail> {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 120) return { ok: false, status: 400, error: "Give the template a name (up to 120 characters)." };
  const source = await db.prepare("SELECT product FROM data_sources WHERE id = ?").bind(input.sourceId).first<{ product: Product }>();
  if (!source) return { ok: false, status: 404, error: "Data source not found." };
  const mapping = validateTemplateMapping(source.product, input.mapping);
  if (!mapping) return { ok: false, status: 400, error: "The mapping is malformed." };

  const prev = await db
    .prepare("SELECT max(version) AS v FROM mapping_templates WHERE source_id = ? AND name = ?")
    .bind(input.sourceId, name)
    .first<{ v: number | null }>();
  const id = newId();
  const version = (prev?.v ?? 0) + 1;
  const at = nowIso();
  try {
    await db.batch([
      db
        .prepare("INSERT INTO mapping_templates (id, source_id, product, name, version, mapping, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, input.sourceId, source.product, name, version, JSON.stringify(mapping), at, actor.email),
      auditStatement(db, { actor: actor.email, action: "mapping_template.saved", targetType: "mapping_template", targetId: id, ip: actor.ip, detail: { version } }, at),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, status: 409, error: "Someone saved this template at the same moment. Try again." };
    throw e;
  }
  const row = await db
    .prepare("SELECT t.*, s.name AS source_name FROM mapping_templates t LEFT JOIN data_sources s ON s.id = t.source_id WHERE t.id = ?")
    .bind(id)
    .first<TemplateRow>();
  return { ok: true, template: fromRow(row!) };
}

/** One template version and every version saved under the same source and name (newest first). */
export async function templateWithHistory(db: Db, id: string): Promise<{ template: MappingTemplate; versions: MappingTemplate[] } | null> {
  const row = await db.prepare("SELECT t.*, s.name AS source_name FROM mapping_templates t LEFT JOIN data_sources s ON s.id = t.source_id WHERE t.id = ?").bind(id).first<TemplateRow>();
  if (!row) return null;
  const { results } = await db
    .prepare("SELECT t.*, s.name AS source_name FROM mapping_templates t LEFT JOIN data_sources s ON s.id = t.source_id WHERE t.name = ? AND t.source_id IS ? ORDER BY t.version DESC")
    .bind(row.name, row.source_id)
    .all<TemplateRow>();
  return { template: fromRow(row), versions: results.map(fromRow) };
}
