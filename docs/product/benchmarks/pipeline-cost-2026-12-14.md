# Pipeline cost per business: before and after the Phase 3.2 optimisation

- Status: **Measured** (2026-12-14), real D1 engine (local workerd), 240 synthetic businesses (`e2e/fixtures/synthetic-fitness.csv`)
- Method: `src/lib/normalize/cost.d1.test.ts` sums D1's own `meta.rows_written` / `meta.rows_read` per query (what D1 bills; index writes included). Run: `UAEGTM_COST_OUT=out.json npm run test:d1`.
- These are **measured** on 240 records. Per-business figures at 100k–1M are expected to be similar for writes; reads for matching grow with data size and are measured in the remote benchmark.

| Step | Database | Rows written before | Rows written after | Rows read before | Rows read after |
|---|---|---|---|---|---|
| Import (staged copy) | local | 6.2 | **6.2** | 8.5 | 8.5 |
| Import (staged copy) | core | 0.4 | **0.4** | 0.5 | 0.5 |
| Normalise | local | 83.3 | **13.7** | 63.3 | 22.3 |
| Normalise | identity | 26.1 | **16.8** | 26 | 26 |
| Normalise | core | 0 | **0** | 1.2 | 1.2 |
| Normalise again, nothing changed | local | 105.2 | **0** | 129.6 | 12.1 |
| Normalise again, nothing changed | identity | 2.6 | **0** | 28.3 | 0 |
| Normalise again, nothing changed | core | 0 | **0** | 1.2 | 1.2 |
| Publish (search rows) | local | 6 | **6** | 11.6 | 10.4 |
| Publish (search rows) | identity | 0 | **0** | 7.8 | 7.8 |

| | Before | After |
|---|---|---|
| **Billable rows written per business, full pipeline** (import + normalise + publish) | 122 | **43.1** |
| Re-normalising unchanged records | 107.8 | **0.03** (progress checkpoints only) |
| Database size after 240 businesses: local / identity (KB, includes fixed overhead of empty tables) | 3296 / 836 | 2768 / 716 |

## What changed (local 0005, identity 0004–0005, ADR-0009 §9)
1. Field history: one row per business per source (was one per field); earlier versions archived to private R2.
2. Opening hours and social profiles stored on the business row.
3. Categories, external ids, contact links, match candidates and entity links without hidden rowids; redundant UNIQUE indexes removed.
4. Unused indexes dropped after EXPLAIN QUERY PLAN review; indexes added for matching by name and domain (stops full scans per chunk).
5. Content fingerprints (keyed HMAC): unchanged records are skipped with no write in either database.
6. Staged copies removed after publishing, a clean reconciliation and the retention period (original file stays in R2; history keeps file and row).

Nothing was given up: provenance per field (column, value fingerprint, licence, privacy, verification), suppression checks, identity resolution, corrections, review and recovery all work as before (all tests pass; upgrades tested with data on real D1).
