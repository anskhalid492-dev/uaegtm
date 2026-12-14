// Data profiling for one dataset (Phase 3.0), built from what the Import Center already computed:
// the browser analysis of every column (aggregates only), the validation profile, the job mapping,
// the latest dataset checks and the review queue. No record values.

import type { Db } from "@/lib/db/types";
import type { Product } from "@/lib/data-sources/model";
import { findField } from "@/lib/imports/catalog";
import type { FileAnalysis } from "@/lib/imports/analyze";
import type { JobMapping } from "@/lib/imports/mapping";
import type { Profile } from "@/lib/imports/runs";
import { listFileRows } from "@/lib/imports/uploads";
import { analysableFiles, parseAnalysis } from "@/lib/imports/workflow";
import { storedClasses, suggestClass, type FieldClass } from "@/lib/reference/classify";
import type { CheckSummary, ReviewKind } from "./review";

export type ProfileColumn = {
  header: string;
  target: string | null;
  targetLabel: string | null;
  action: "map" | "extra" | "ignore" | "unmapped";
  inferred: string;
  filled: number;
  distinct: number;
  distinctCapped: boolean;
  scientific: number;
  otherIssues: number;
  cls: FieldClass;
};

export type DatasetProfile = {
  source: { id: string; name: string; product: Product; usagePermission: string; collectionMethod: string; owner: string };
  job: { id: string; createdAt: string; createdBy: string; processed: number | null; rejected: number | null; duplicate: number | null } | null;
  files: Array<{ name: string; rows: number; emptyRows: number; columns: number; parseErrors: number }>;
  dataRows: number;
  columns: ProfileColumn[];
  profile: Profile | null;
  checks: { at: string; by: string; summary: CheckSummary } | null;
  open: Partial<Record<ReviewKind, number>>;
};

export async function datasetProfile(core: Db, sourceId: string): Promise<DatasetProfile | null> {
  const s = await core.prepare("SELECT id, name, product, usage_permission, collection_method, owner FROM data_sources WHERE id = ?").bind(sourceId).first<{ id: string; name: string; product: Product; usage_permission: string; collection_method: string; owner: string }>();
  if (!s) return null;
  const job = await core
    .prepare("SELECT id, created_at, created_by, mapping, profile, rows_processed, rows_rejected, rows_duplicate FROM import_jobs WHERE source_id = ? AND status = 'completed' ORDER BY created_at DESC LIMIT 1")
    .bind(sourceId)
    .first<{ id: string; created_at: string; created_by: string; mapping: string | null; profile: string | null; rows_processed: number | null; rows_rejected: number | null; rows_duplicate: number | null }>();
  const files = job ? analysableFiles(await listFileRows(core, job.id)).map((f) => ({ name: f.original_name, analysis: parseAnalysis(f) })) : [];
  const mapping = job?.mapping ? (JSON.parse(job.mapping) as JobMapping) : null;
  const actions = new Map<string, { action: ProfileColumn["action"]; target: string | null }>();
  for (const f of Object.values(mapping?.files ?? {})) for (const c of f.columns) actions.set(c.header, { action: c.action, target: c.action === "map" ? c.target : null });
  const stored = await storedClasses(core, sourceId);
  const columns: ProfileColumn[] = [];
  for (const f of files)
    for (const c of (f.analysis as FileAnalysis | null)?.columns ?? []) {
      const a = actions.get(c.header) ?? { action: "unmapped" as const, target: null };
      columns.push({
        header: c.header,
        target: a.target,
        targetLabel: a.target ? (findField(s.product, a.target)?.label ?? a.target) : null,
        action: a.action,
        inferred: c.inferred,
        filled: c.filled,
        distinct: c.distinct,
        distinctCapped: c.distinctCapped,
        scientific: c.scientific,
        otherIssues: c.leadingApostrophe + c.mojibake + c.invalidChars,
        cls: stored.get(c.header) ?? suggestClass(c.header, a.target, s.usage_permission),
      });
    }
  const check = await core.prepare("SELECT checked_at, checked_by, summary FROM dataset_checks WHERE source_id = ?").bind(sourceId).first<{ checked_at: string; checked_by: string; summary: string }>();
  const { results: open } = await core.prepare("SELECT kind, COUNT(*) AS n FROM review_items WHERE source_id = ? AND status = 'open' GROUP BY kind").bind(sourceId).all<{ kind: ReviewKind; n: number }>();
  const fileStats = files.map((f) => ({ name: f.name, rows: f.analysis?.rowCount ?? 0, emptyRows: f.analysis?.emptyRows ?? 0, columns: f.analysis?.headers.length ?? 0, parseErrors: f.analysis?.parseErrors ?? 0 }));
  return {
    source: { id: s.id, name: s.name, product: s.product, usagePermission: s.usage_permission, collectionMethod: s.collection_method, owner: s.owner },
    job: job ? { id: job.id, createdAt: job.created_at, createdBy: job.created_by, processed: job.rows_processed, rejected: job.rows_rejected, duplicate: job.rows_duplicate } : null,
    files: fileStats,
    dataRows: fileStats.reduce((a, f) => a + f.rows - f.emptyRows, 0),
    columns,
    profile: job?.profile ? (JSON.parse(job.profile) as Profile) : null,
    checks: check ? { at: check.checked_at, by: check.checked_by, summary: JSON.parse(check.summary) as CheckSummary } : null,
    open: Object.fromEntries(open.map((o) => [o.kind, o.n])),
  };
}
