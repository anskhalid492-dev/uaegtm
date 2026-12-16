// What the admin sees about the Normalise step of a dataset's latest completed import.
import type { Db } from "@/lib/db/types";
import { deterministicId } from "@/lib/identity/ids";
import type { B2BCounts } from "./b2b-batch";
import { lastRuns } from "@/lib/identity/operations";
import type { BatchCounts, BatchRow } from "./batch";
import { sourceKey } from "@/lib/sources/key";
import { RULESET_VERSION } from "./rules";

export type NormalizeStatus = {
  product: "local";
  jobId: string | null;
  staged: number;
  batch: (Omit<BatchRow, "counts"> & { counts: BatchCounts }) | null;
  drafts: number;
  candidates: { kind: string; n: number }[];
  ruleVersion: number;
};

export async function normalizeStatus(core: Db, local: Db, identity: Db | null, sourceId: string): Promise<NormalizeStatus> {
  const job = await core.prepare("SELECT id FROM import_jobs WHERE source_id = ? AND status = 'completed' ORDER BY created_at DESC LIMIT 1").bind(sourceId).first<{ id: string }>();
  if (!job) return { product: "local" as const, jobId: null, staged: 0, batch: null, drafts: 0, candidates: [], ruleVersion: RULESET_VERSION };
  const batchId = await deterministicId("nb", job.id, String(RULESET_VERSION));
  const [staged, row, drafts] = await Promise.all([
    local.prepare("SELECT COUNT(*) AS n FROM staged_records WHERE job_id = ?").bind(job.id).first<{ n: number }>(),
    local.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>(),
    local.prepare("SELECT COUNT(*) AS n FROM locations WHERE origin_source_id = ? AND publish_status = 'draft'").bind(sourceKey(sourceId)).first<{ n: number }>(),
  ]);
  let candidates: NormalizeStatus["candidates"] = [];
  if (identity) {
    const { results: locs } = await local.prepare("SELECT 'local:' || id AS ref FROM locations WHERE origin_source_id = ?").bind(sourceKey(sourceId)).all<{ ref: string }>();
    if (locs.length) {
      const refs = JSON.stringify(locs.map((l) => l.ref));
      const { results } = await identity
        .prepare("SELECT kind, COUNT(*) AS n FROM match_candidates WHERE status = 'open' AND (a_ref IN (SELECT value FROM json_each(?)) OR b_ref IN (SELECT value FROM json_each(?))) GROUP BY kind")
        .bind(refs, refs)
        .all<{ kind: string; n: number }>();
      candidates = results;
    }
  }
  return {
    product: "local",
    jobId: job.id,
    staged: staged?.n ?? 0,
    batch: row ? { ...row, counts: JSON.parse(row.counts) as BatchCounts } : null,
    drafts: drafts?.n ?? 0,
    candidates,
    ruleVersion: RULESET_VERSION,
  };
}

export type B2BNormalizeStatus = {
  product: "b2b";
  jobId: string | null;
  staged: number;
  batch: (Omit<BatchRow, "counts"> & { counts: B2BCounts; preview?: number }) | null;
  contacts: number;
  published: number;
  companies: number;
  groups: number;
  ruleVersion: number;
  /** Latest B2B consistency checks (counts only). */
  checks: { kind: string; status: string; startedAt: string; summary: Record<string, unknown> }[];
};

/** The same, for a B2B dataset: draft contacts and companies, and review groups. Counts only. */
export async function b2bNormalizeStatus(core: Db, b2b: Db, identity: Db | null, sourceId: string): Promise<B2BNormalizeStatus> {
  const empty = { product: "b2b" as const, jobId: null, staged: 0, batch: null, contacts: 0, published: 0, companies: 0, groups: 0, ruleVersion: RULESET_VERSION, checks: [] as B2BNormalizeStatus["checks"] };
  const job = await core.prepare("SELECT id FROM import_jobs WHERE source_id = ? AND status = 'completed' ORDER BY created_at DESC LIMIT 1").bind(sourceId).first<{ id: string }>();
  if (!job) return empty;
  const batchId = await deterministicId("nb", job.id, String(RULESET_VERSION));
  const sk = sourceKey(sourceId);
  const [staged, row, contacts, published, companies] = await Promise.all([
    b2b.prepare("SELECT COUNT(*) AS n FROM staged_records WHERE job_id = ?").bind(job.id).first<{ n: number }>(),
    b2b.prepare("SELECT * FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>(),
    b2b.prepare("SELECT COUNT(*) AS n FROM contacts WHERE origin_source_id = ? AND publish_status = 'draft'").bind(sk).first<{ n: number }>(),
    b2b.prepare("SELECT COUNT(*) AS n FROM contacts WHERE origin_source_id = ? AND publish_status = 'published'").bind(sk).first<{ n: number }>(),
    b2b.prepare("SELECT COUNT(DISTINCT entity_id) AS n FROM b2b_provenance WHERE entity_type = 'company' AND source_id = ?").bind(sk).first<{ n: number }>(),
  ]);
  const groups = identity ? await identity.prepare("SELECT COUNT(*) AS n FROM match_groups WHERE entity_type IN ('contact','company') AND status = 'open'").first<{ n: number }>() : null;
  const runs = await lastRuns(b2b).catch(() => []);
  return { ...empty, checks: runs.map((r) => ({ kind: r.kind, status: r.status, startedAt: r.started_at, summary: r.summary })), jobId: job.id, staged: staged?.n ?? 0, batch: row ? { ...row, counts: JSON.parse(row.counts) as B2BCounts } : null, contacts: contacts?.n ?? 0, published: published?.n ?? 0, companies: companies?.n ?? 0, groups: groups?.n ?? 0 };
}
