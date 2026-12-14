// Admin → Data management → Overview: every dataset with real counts from the databases.
// No estimates: a number is shown only when it was counted.

import type { Db } from "@/lib/db/types";
import type { Product } from "@/lib/data-sources/model";
import type { CheckSummary, ReviewKind } from "./review";

export type DatasetRow = {
  sourceId: string;
  name: string;
  product: Product;
  usagePermission: string;
  publishAllowed: boolean;
  job: { id: string; status: string; createdAt: string; processed: number | null; rejected: number | null; duplicate: number | null } | null;
  staged: number;
  checkedAt: string | null;
  summary: CheckSummary | null;
  open: Partial<Record<ReviewKind, number>>;
  openTotal: number;
  readiness: string[];
};

export async function listDatasets(core: Db, intakeFor: (p: Product) => Db): Promise<DatasetRow[]> {
  const { results: sources } = await core
    .prepare("SELECT id, name, product, usage_permission, publish_allowed FROM data_sources WHERE status = 'active' ORDER BY name COLLATE NOCASE")
    .all<{ id: string; name: string; product: Product; usage_permission: string; publish_allowed: number }>();
  const { results: open } = await core.prepare("SELECT source_id, kind, COUNT(*) AS n FROM review_items WHERE status = 'open' GROUP BY source_id, kind").all<{ source_id: string; kind: ReviewKind; n: number }>();
  const rows: DatasetRow[] = [];
  for (const s of sources) {
    const job = await core
      .prepare("SELECT id, status, created_at, rows_processed, rows_rejected, rows_duplicate FROM import_jobs WHERE source_id = ? ORDER BY created_at DESC LIMIT 1")
      .bind(s.id)
      .first<{ id: string; status: string; created_at: string; rows_processed: number | null; rows_rejected: number | null; rows_duplicate: number | null }>();
    const staged = s.product === "creator" ? 0 : ((await intakeFor(s.product).prepare("SELECT COUNT(*) AS n FROM staged_records WHERE source_id = ?").bind(s.id).first<{ n: number }>())?.n ?? 0);
    const check = await core.prepare("SELECT checked_at, summary FROM dataset_checks WHERE source_id = ?").bind(s.id).first<{ checked_at: string; summary: string }>();
    const mine = open.filter((o) => o.source_id === s.id);
    const openBy = Object.fromEntries(mine.map((o) => [o.kind, o.n])) as Partial<Record<ReviewKind, number>>;
    const openTotal = mine.reduce((a, o) => a + o.n, 0);
    const readiness: string[] = [];
    if (s.usage_permission !== "approved") readiness.push("Usage permission not approved");
    if (!s.publish_allowed) readiness.push("Publishing not switched on for this source");
    if (!check) readiness.push("Checks not run yet");
    if (openTotal) readiness.push(`${openTotal} open review item${openTotal === 1 ? "" : "s"}`);
    if (openBy.personal_field) readiness.push("Contains possibly personal data: legal basis not reviewed (L3)");
    if (openBy.restricted_field) readiness.push("Columns with uncertain or restricted licence (C-09 for Google-sourced content)");
    readiness.push("Normalised records and publishing arrive in Phase 3.1");
    rows.push({
      sourceId: s.id,
      name: s.name,
      product: s.product,
      usagePermission: s.usage_permission,
      publishAllowed: Boolean(s.publish_allowed),
      job: job ? { id: job.id, status: job.status, createdAt: job.created_at, processed: job.rows_processed, rejected: job.rows_rejected, duplicate: job.rows_duplicate } : null,
      staged,
      checkedAt: check?.checked_at ?? null,
      summary: check ? (JSON.parse(check.summary) as CheckSummary) : null,
      open: openBy,
      openTotal,
      readiness,
    });
  }
  return rows;
}
