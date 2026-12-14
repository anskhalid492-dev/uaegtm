# Phase 3.2 benchmark plan

- Status: **Proposed** (needs the founder's approval before any run above 1M records; see §5)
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

## 5. Cost of running it (from a local measurement, to be replaced by real figures)
Measured on 240 synthetic records with the current Normalise step: **≈ 32 rows inserted per business** (local ≈ 25, of which field history ≈ 12.6; identity ≈ 6.7), before index writes, which D1 also counts as rows written ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), checked 2026-12-14: 50M rows written included per month, then $1 per million).

| Load | Rows written (lower bound) | Above the 50M included | Approx. cost |
|---|---|---|---|
| 100k | ≈ 3.2M | none | $0 |
| 1M | ≈ 32M | none, if nothing else writes that month | $0 |
| 5M | ≈ 160M | ≈ 110M | ≈ $110+ |
| 10M | ≈ 320M | ≈ 270M | ≈ $270+ |

Storage: one D1 database holds at most 10 GB. Per-record storage is measured in the 100k run; if it is several KB, 5M+ records need sharding anyway.

**Recommendation:** run 100k, 500k and 1M (within the included allowance). Decide on 5M/10M after seeing the 1M results; the larger runs may be cheaper with the optimisation below.

## 6. Optimisation to test before the large runs
Field history is 40% of all rows written. Storing it as **one JSON row per business per source** instead of one row per field would cut rows written by roughly a third. It keeps the same information and is still queryable. It changes the schema, so it would be proposed with the 1M results, not done before.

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
