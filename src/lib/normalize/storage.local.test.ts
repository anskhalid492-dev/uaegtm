// Phase 3.2 storage investigation (founder, 2026-12-15): bytes per business, per table and index,
// after the full pipeline (import → normalise + identity → publish), measured with SQLite's dbstat on
// the real schema. Synthetic data only. Local only (slow): set UAEGTM_STORAGE_ROWS=<n>, and
// UAEGTM_STORAGE_OUT=<file> for JSON.
//
// Two variants of the same synthetic file:
// - "as generated": the 240-row generator stretched to n rows repeats its small pool of fictional
//   phone numbers and names, so thousands of businesses share a phone: each shared value becomes a
//   duplicate candidate for review. This is what the 20k staging run measured.
// - "distinct": generateFitness({ distinct: true }): own invented names for the filler businesses, a
//   fictional phone number kept only on its first row, unique emails on reserved domains (no new
//   phone values are invented). Closer to real data, where most businesses have their own name and
//   number; chains and the designed duplicates stay.
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { generateFitness } from "@/lib/synthetic/fitness";
import { normalizeChunk, startNormalize } from "./batch";
import { memoryHistory } from "./history.testutil";
import { publishBatch } from "./publish";
import { reconcile, retention } from "@/lib/identity/operations";

const ROWS = Number(process.env.UAEGTM_STORAGE_ROWS ?? 0);

type TableSize = { name: string; bytes: number; perBusiness: number; rows?: number };
function sizes(raw: { prepare(sql: string): { all(): unknown[] } }, n: number): { total: number; perBusiness: number; tables: TableSize[] } {
  const rows = raw.prepare("SELECT name, SUM(pgsize) AS bytes FROM dbstat GROUP BY name ORDER BY bytes DESC").all() as { name: string; bytes: number }[];
  const total = rows.reduce((a, r) => a + r.bytes, 0);
  return { total, perBusiness: Math.round(total / n), tables: rows.filter((r) => r.bytes > 8192).map((r) => ({ name: r.name, bytes: r.bytes, perBusiness: Math.round(r.bytes / n) })) };
}

async function measure(csv: string) {
  const local = createTestDb("local");
  const identity = createTestDb("identity");
  const imp = await importCsvForTest(csv, { intake: local });
  const deps = { core: imp.core, local, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "storage" };
  const s = await startNormalize(deps, imp.jobId, "storage");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 100_000; i++) if ((await normalizeChunk(deps, s.batchId, 200)).done) break;
  await publishBatch({ core: imp.core, local, identity, privacy: deps.privacy }, s.batchId, "storage", { ok: true });
  // The nightly checks, as on staging: a clean reconciliation after publishing lets retention remove
  // the staged copies (storage plan A).
  await new Promise((r) => setTimeout(r, 5)); // the check runs after publishing, as it does nightly
  await reconcile({ local, identity }, "storage");
  await retention({ local, identity, archive: memoryHistory() }, "storage");
  const n = (local.raw.prepare("SELECT COUNT(*) AS n FROM locations").get() as { n: number }).n;
  const count = (db: typeof local, t: string) => (db.raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  // Staged copies are deleted 30 days after a verified publish (retention): measured separately.
  const staged = sizes(local.raw as never, n).tables.filter((t) => /staged|job_|import_check/.test(t.name)).reduce((a, t) => a + t.bytes, 0);
  return {
    businesses: n,
    rows: { contactPoints: count(identity, "contact_points"), contactLinks: count(identity, "contact_links"), matchCandidates: count(identity, "match_candidates"), matchGroups: count(identity, "match_groups"), groupMembers: count(identity, "match_group_members"), organizations: count(identity, "organizations"), provenance: count(local, "location_provenance"), staged: count(local, "staged_records") },
    local: sizes(local.raw as never, n),
    identity: sizes(identity.raw as never, n),
    stagedBytesPerBusiness: Math.round(staged / n),
  };
}

it.skipIf(!ROWS)("measures storage per business after the full pipeline", async () => {
  const asGenerated = await measure(generateFitness({ rows: ROWS, seed: 3202 }).csv);
  const distinct = await measure(generateFitness({ rows: ROWS, seed: 3202, distinct: true }).csv);
  expect(distinct.businesses).toBeGreaterThan(ROWS * 0.9);
  const out = { rows: ROWS, note: "SQLite dbstat page bytes on the real schema (node:sqlite). D1 adds its own small overhead per database.", asGenerated, distinct };
  if (process.env.UAEGTM_STORAGE_OUT) writeFileSync(process.env.UAEGTM_STORAGE_OUT, JSON.stringify(out, null, 1));
}, 3_600_000);
