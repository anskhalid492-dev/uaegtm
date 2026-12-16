// What the admin sees about the Normalise step of a dataset's latest completed import.
import type { Db } from "@/lib/db/types";
import { deterministicId } from "@/lib/identity/ids";
import type { BatchCounts, BatchRow } from "./batch";
import { sourceKey } from "@/lib/sources/key";
import { RULESET_VERSION } from "./rules";

export type NormalizeStatus = {
  jobId: string | null;
  staged: number;
  batch: (Omit<BatchRow, "counts"> & { counts: BatchCounts }) | null;
  drafts: number;
  candidates: { kind: string; n: number }[];
  ruleVersion: number;
};

export async function normalizeStatus(core: Db, local: Db, identity: Db | null, sourceId: string): Promise<NormalizeStatus> {
  const job = await core.prepare("SELECT id FROM import_jobs WHERE source_id = ? AND status = 'completed' ORDER BY created_at DESC LIMIT 1").bind(sourceId).first<{ id: string }>();
  if (!job) return { jobId: null, staged: 0, batch: null, drafts: 0, candidates: [], ruleVersion: RULESET_VERSION };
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
    jobId: job.id,
    staged: staged?.n ?? 0,
    batch: row ? { ...row, counts: JSON.parse(row.counts) as BatchCounts } : null,
    drafts: drafts?.n ?? 0,
    candidates,
    ruleVersion: RULESET_VERSION,
  };
}
