# Phase 3.2 benchmark plan

- Status: **Approved with conditions** (C-50, 2026-12-14). 1M lean search load and 20k full-pipeline sample; 5M/10M need separate approval.
- Builds on: [phase-3-architecture.md §8](phase-3-architecture.md) (approved shape), ADR-0009, C-49

## 1. Questions the benchmark answers
1. Is D1 fast enough for Local Business search: first page, 20 combined-filter queries, live filter counts, deep pagination?
2. How many records fit in one database (product and identity) before sharding, and what does sharding cost in complexity?
3. Normalise throughput and the cost of the identity design: rows written per record, time per 100k, the privacy sweep and reconciliation at scale.
4. Monthly cost at 1k / 10k / 100k searches per day, from **measured** rows read and written.
5. Whether contact-value encryption (P3-D3) has a meaningful cost.

## 2. Data
- **Synthetic only** (C-49): `scripts/synthetic/fitness-structure.mjs --rows N --seed S`, extended with a size mode that keeps the same structural mix (all seven emirates, chains, duplicates, shared numbers, damaged values, hours, socials). No real value is copied or multiplied.
- Sizes: 100k, 500k, 1M; then 5M and 10M only if approved (§5).
- Generated inside the benchmark Workflow in chunks, so no multi-GB file is created or uploaded.

## 3. Where
- New, empty staging-only databases in the EU: `uaegtm-staging-bench-local-db` and `uaegtm-staging-bench-identity-db` (and shards if tested), bound only to a benchmark Workflow. They never touch staging data, and are deleted after the report. Creating them is a dashboard step for the founder.
- Numbers come from real D1 on Cloudflare, not a laptop. Local SQLite numbers are only used to size the work.

## 4. What is measured
| Area | Measures |
|---|---|
| Load | Normalise throughput (records/s), time per 100k, rows written per record (by table), storage per record (product + identity), index sizes |
| Search | p50/p95 first page for 20 filter combinations (emirate, place, category, contact presence, status, socials, name text), cursor pagination at depth 1/10/100, live counts per filter group, rows read per query |
| Concurrency | 10 / 50 / 100 parallel searches (D1 runs one query at a time per database) |
| Identity | Match-candidate generation per 100k, dedup lookups, privacy sweep per 100k contact points (decrypt + batched check), reconciliation per 100k |
| Encryption | Normalise and sweep with and without AES-GCM (P3-D3 cost) |
| Exports | Generation time for 10k and 50k rows (reads only) |

Every number is reported with the dataset size, the query and the D1 rows read/written it caused.

## 5. Cost (measured on the real D1 engine, 2026-12-14)
Measured with `meta.rows_written` (what D1 bills, index writes included) on the 240-business synthetic dataset, local workerd D1:

| Step | Billable rows written per business | Storage per business |
|---|---|---|
| Import (staged copy) | ≈ 6 | most of the ≈ 14 KB local total (raw fields kept as JSON) |
| Normalise, Local Business DB | ≈ 83 | (in the local total) |
| Normalise, identity DB | ≈ 26 | ≈ 3.6 KB |
| Publish (search rows) | ≈ 6 | |
| **Full pipeline** | **≈ 122** | **≈ 18 KB** |
| **Lean search-shaped load** (locations + categories + search rows only) | **≈ 14** | **≈ 1.2 KB** |

Included on Workers Paid each month: 50M rows written, 25B rows read, 5 GB D1 storage across the account ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)); Workflows 500,000 steps and 1 GB-month state ([Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/)), checked 2026-12-14.

Consequences:
- 1M businesses through the full pipeline ≈ 122M writes and ≈ 18 GB: over the write allowance, over the account storage allowance and over the 10 GB per-database cap. **Not possible within the allowance.**
- 1M businesses as a lean load ≈ 14M writes and ≈ 1.2 GB: within the allowance with a wide margin.

## 5a. Cost-free approach (proposed to the founder)
1. **Search benchmark on a lean load:** 10 batches of 100k into dedicated benchmark databases, generated inside a Workflow (no files, no R2), written in chunks; search measured at 100k, 500k, 1M. Search reads only these tables, so its numbers are real.
2. **Full pipeline on a 20k sample** (≈ 2.4M writes, ≈ 0.4 GB) to measure Normalise throughput and the identity design; large-scale figures for it are extrapolated and labelled as such.
3. **Meter and stop:** every write's `rows_written` is summed per batch; before each batch the Workflow checks account-wide month-to-date usage (GraphQL Analytics: D1 rows and storage, Workers requests and CPU, Workflows) and pauses if the batch would cross the allowance minus a safety margin (20% of writes and storage kept for normal platform use). It resumes after the next billing cycle.
4. **Benchmark databases are deleted** after the report (storage is billed per month).

## 6. The Normalise write cost must come down before real loads
≈ 122 writes and ≈ 18 KB per business would make the real data (~1M B2B records plus ~50 local databases) expensive to load and too large for one database. Candidates, measured on the 20k sample before and after: field history as **one JSON row per business per source** (it is the largest share); **skip unchanged records** on re-normalising (content hash) instead of deleting and re-inserting children; drop indexes the queries don't use; remove staged copies after a batch is published (the raw file stays in R2). Same information kept; schema change proposed with numbers.

## 7. Outcomes and next decisions
- D1 fast enough → continue on D1 (P3-D2).
- Only counts slow → precompute counts for common filter pairs, labelled as such where approximate (CLAUDE.md §9).
- Not fast enough → search (not storage) moves behind the same `SearchService` to PostgreSQL via Hyperdrive or a hosted search engine. Each is new paid infrastructure and needs approval.
- Identity database size → whether and when to split it by id hash (ADR-0009 §6).

## 8. Steps
1. Founder approves this plan (and the 5M/10M decision point).
2. Founder creates the two benchmark databases (one dashboard step each).
3. Build `SearchService` on D1 (the 3.2 feature itself) and the benchmark Workflow.
4. Run 100k → 500k → 1M; write the benchmark report with real numbers.
5. Decide 5M/10M and the field-history optimisation with the report in hand.

## 9. Progress (2026-12-14)
- Pipeline optimised first, as required: **122 → 43 billable writes per business**, unchanged re-runs ≈ 0 ([measurements](benchmarks/pipeline-cost-2026-12-14.md)).
- Usage metering and the pause guard are built (`src/lib/usage/`): every metric the founder listed, 20% margin, unreported and running work counted, fails closed when a metric can't be read, never resumes into a new cycle without approval. Two analytics fields (Workers CPU total, Workflow step count) are not documented as totals; they are confirmed when the token exists, and the guard pauses until they are.
- Next: founder creates the two benchmark databases and the read-only analytics token (dashboard steps), then the benchmark Workflow and the D1 SearchService are built and the 100k batch runs.

### 2026-12-15
- Founder set up the two benchmark databases, the analytics token (staging secret) and the billing day (12); all 10 usage metrics read on staging.
- **Search layer built** (`src/lib/search/`): `LocalSearchService` with a D1 implementation over migration local/0006–0007. Keyword index as a plain table (not FTS5: D1 can't export a database with a virtual table, which would break the nightly backups). Category words matched at query time from the taxonomy (no stale keywords after a rename, ~5 fewer writes per business). Exact live counts; exact precomputed counts for no filter / one emirate / one category, used only while current. Publish writes 11.7 rows per business; full pipeline 48.7 (guard ≤ 50).
- **Local rehearsal at 50k synthetic businesses** (real D1 engine, local; not Cloudflare): optimisations measured before any remote run: landing page 377k → 220 rows read per visit, popular category 67k → 540, 20 deep pages 477k → 5k. Remaining heavy shapes (multi-filter and exclusion counts read ~1.4–2.7× the index) are exactly what the remote suite at 1M must quantify.
- **Benchmark job built** (`src/lib/bench/`, `BenchmarkWorkflow`, Admin → System → Benchmark, staging only): the 20k full-pipeline run and the 1M search load in 100k batches with the suite at 100k/500k/1M. Before every batch and suite it reads the whole account's usage and pauses itself (20% margin, own recent work added, fails closed, new billing cycle needs a new Start). Nothing runs until the founder presses Start.
