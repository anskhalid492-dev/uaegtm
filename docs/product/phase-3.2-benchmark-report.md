# Phase 3.2 benchmark report: search, capacity, storage and cost

Status: **Final draft** (2026-12-16), for the founder's acceptance. Synthetic data only; production unchanged.
Every figure is labelled **Measured** (with where and how) or **Projection** (with its assumptions).

## 1. Summary

- **Search is ready for the initial launch** (founder, C-51). On the 1M-business synthetic index on staging, every customer search operation is bounded: browse, category, emirate and area searches read **104 rows**, whole-word keyword searches **107–149 rows** (was 27k–46k). Server time per search **71–175 ms p95** once the Worker ran next to its data (was ~500–1,200 ms).
- **Concurrency (measured, staging, from a browser in California):** 100 simultaneous users with 1–3 s reading time ran **with 0 errors and 0 busy responses** (1,290 searches, 43/s). Before the redesign, 50 users already overloaded the database.
- **Overload (measured):** with 60 users firing only the heaviest operations back-to-back, the database first asked for back-off at **98 searches/s after 10.7 s**; protections opened and searches recovered in **1.75 s** without intervention. This test ran before the keyword fix; it has not been repeated, so no higher capacity is claimed.
- **Storage (measured, real schema, 20k synthetic businesses):** **16.3 → 2.85 KB per local business**; billable writes **48.7 → 43.4 per business**.
- **Infrastructure cost so far: $0** beyond the $5 Workers Paid plan.
- **One cost risk found and resolved:** daily uncompressed backups kept 30 days were projected at 60–90 GB of R2 at 600k records (10 GB included). Backups are now **monthly** (founder, C-52), projected ≈ 4–6 GB (§8).
- **Verified on staging today (§9):** the strict shared rate limit blocked exactly **20 of 60** simultaneous searches from one user (limit 40); the two-word search fell from **45,006 to 17,006 rows**; the privacy check fell to **8–77 ms**; 100 users ran with **0 errors**.

## 2. Search: before and after

### 2.1 Single user, server time p95 (Measured, staging 1M index, 10 warm runs each)
| Operation | First run (2026-12-15, live counts) | After bounded design, Worker in US | After placement next to data (2026-12-16) | Rows read now |
|---|---|---|---|---|
| Browse | overloaded / ~1.2 s | 1.18 s | **104 ms** | 104 |
| Category | — | 745 ms | **111 ms** | 104 |
| Emirate | — | 780 ms | **130 ms** | 104 |
| Emirate + area | — | — | **80 ms** | 104 |
| Combined filters | — | — | **175 ms** | 904 |
| Whole-word keyword | — | — | **106 ms** (after index fix) | 107 |
| Category word ("restaurant") | — | — | **89 ms** | 149 |
| Arabic keyword | — | — | **84 ms** | 107 |
| Partial word | — | — | **123 ms** | 4,105 (capped) |
| Profile | — | — | **118 ms** → 78 ms | 2 |
| Counts (precomputed scopes) | 4.1 s, overload | 201–269 ms | **70–116 ms** | 0–428 |
| Combined-filter counts (live, bounded) | overload | — | 662 ms | ≤ 46,500 |
| Keyword counts (live, bounded) | overload | — | 865 ms | ≤ 41,700 |

Targets (founder): page/filters < 200 ms, combined < 400 ms, keyword < 500 ms, profile < 200 ms: **met for every results and profile operation, server side.** The two live counts are slower (deferred to post-launch, C-51; results never wait for counts, and counts stay bounded, labelled and rate limited). Browser-measured times add the round trip from the tester's location (California → Frankfurt ≈ 150–200 ms); for UAE customers the trip to Frankfurt is shorter (Projection: ~100 ms).

### 2.2 What changed
1. **Bounded queries** (one ordered index scan per page, explicit windows; counts separate, precomputed for frequent scopes, otherwise bounded with exact / estimate / at-least labels).
2. **Worker placed next to D1** (EEUR; region hint `aws:eu-central-1` on staging; free).
3. **Privacy check in one round trip** (journal head and registry read together; then started alongside the search query). Same protections; fails closed.
4. **Keyword index in name order** (`search_local_words`): a keyword page reads about as many rows as it shows. Multi-word searches drive by the rarest word (counted from the index, capped at 1,000) with a smaller scan window.

### 2.3 Rows read per operation under load (Measured, staging)
Mean rows read per search in the realistic mix: **6–10k before the keyword fix → 2.1–3.5k after** (5–50 users). Projection only: lower rows per search should raise the overload point roughly in proportion; not measured, not claimed.

## 3. Concurrency and overload (Measured, staging, 1M index)
| Users (1–3 s reading time) | Searches | p95 (browser) | Server p95 | Errors / busy |
|---|---|---|---|---|
| 5 | 67 | 460 ms | 157 ms | 0 / 0 |
| 10 | 111 | 468 ms | 264 ms | 0 / 0 |
| 25 | 264 | 906 ms | 291 ms | 0 / 0 |
| 50 | 512 | 957 ms | 600 ms | 0 / 0 |
| 100 | 1,290 (43/s) | 1.43 s | 961 ms | 0 / 0 |

Overload test (heavy operations only, no reading time): first database back-off at **60 users / 98 searches per second after 10.7 s**; recovery **1.75 s**; the 369 failed requests were the protections answering "busy" while open. Maximum stable concurrency measured: **100 users with realistic pacing** (the highest level tested).

## 4. Protection
Rate limits per user and per workspace (now strict across all Worker instances: one Durable Object per workspace, memory only, ADR-0010), a circuit breaker, bounded concurrent counts, de-duplication, short caching, bounded retries with jitter, friendly errors that keep the customer's filters, and background jobs that back off while search is under pressure. Staging verification of the strict limit: see §9.

## 5. Storage (Measured, real schema, 20,000 synthetic businesses, SQLite page bytes)
| Part, bytes per business | Before (2026-12-15) | After (2026-12-16) |
|---|---|---|
| Staged source copy | 4,269 | 0 (removed after a clean check) |
| Per-field provenance | 4,808 | 263 (detail in R2: 155 B compressed) |
| Duplicate-review pairs | 3,960 (grows with chain size²) | ~200 (groups + strong pairs) |
| Business row | 1,153 | 614 |
| Identity (organisations, links, contacts) | ~1,355 | ~520 |
| Search index | ~450 | ~520 (name-ordered keywords) |
| **Total (local + identity)** | **≈ 16.3 KB** | **≈ 2.85 KB** ("as generated" variant with heavily shared phones: 3.5 KB) |

The real Fitness file can't be used (C-49); real data may differ (fewer shared values → closer to the 2.85 KB variant). Benchmark database on Cloudflare (1M lean search rows, before these changes): 1.26 GB, 1,258 bytes per business (search tables only).

## 6. Writes and imports (Measured, real D1 engine, 240-row fixture)
| Step | Rows written per business |
|---|---|
| Import (validate + stage) | 6.6 |
| Normalise + identity | 25.1 |
| Publish (search index) | 11.7 |
| **Total** | **43.4** (was 122 on 2026-12-14, 48.7 before this phase's storage work) |
| Re-normalising unchanged records | 0 (checkpoints only) |

Target ~30 per contact (founder): **not yet reached**. The remaining writes are mostly index entries of the search and identity tables. No further speculative optimisation until the B2B pipeline is measured (C-51). Normalise throughput on staging was 10 records/s in the 20k pipeline run (before these changes); improving it is part of the next milestone.

## 7. Capacity and cost projections (Projection)
Assumptions: local businesses **2.85 KB** each (measured, synthetic); B2B people and companies **2–4 KB** each (no B2B pipeline yet: assumption, to be measured); mix 2:1 local:B2B as today; core database < 0.1 GB; usage this cycle so far ≈ 130M rows read, 17M written, 1.5 GB D1 (incl. the 1.3 GB benchmark databases to be deleted).

| Records | Local | B2B | D1 storage | Within 3 GB intelligence target? | Within 4 GB / 5 GB included? |
|---|---|---|---|---|---|
| **600k (today)** | 400k | 200k | **1.5–1.9 GB** | Yes | Yes |
| 750k | 500k | 250k | 1.9–2.4 GB | Yes | Yes |
| 1M | 667k | 333k | 2.6–3.2 GB | Borderline | Yes |
| 1.25M | 833k | 417k | 3.2–4.1 GB | No | Borderline at 4 GB |
| 1.5M | 1M | 500k | 3.9–4.9 GB | No | Over 4 GB; under the 5 GB included |

- **D1 storage charges** start above 5 GB ($0.75 per GB-month): not reached in this range, but the margin at 1.5M is thin. The B2B measurement decides whether more work is needed before ~1.25M.
- **Initial loads:** 43 writes per record means loading all 600k records costs ≈ 26M of the 50M monthly writes; with this cycle's other use it must be spread over two billing cycles (the usage guard pauses automatically). 1.5M would need ≈ 65M writes: at least two cycles.
- **Monthly refresh** of unchanged records: ≈ 6–7 writes each (re-staging), ≈ 4M per month at 600k: within allowance.
- **Reads:** 25 billion included; search reads 100–5,000 rows per operation; even 1M searches a month ≈ 0.1–5 billion rows. Not a constraint.
- **Workers requests and CPU, Queues, Workflows:** far below allowances at expected usage.
- **Durable Objects:** ≈ $0 up to ~300 active users; ≤ $0.35/month at 1,000 active users (ADR-0010).
- **R2:** originals ≈ 1.3 KB per business (0.8 GB at 600k), provenance detail 155 B (0.1 GB), history archives small. **Backups are the risk** (§8).

## 8. Backups (decision C-52)
**Before (Projection):** nightly uncompressed SQL exports kept 30 days. A SQL export is roughly 1–1.5× the database size, so at 600k records ≈ 2–3 GB per night × 30 ≈ 60–90 GB of R2 against 10 GB included (≈ $0.75–1.20 per month, growing with data): the first charge that would have appeared.
**Now:** monthly exports (1st of the month, 02:00 UAE), retention 62 days, the 2 newest always kept; D1 Time Travel keeps 30-day point-in-time recovery; the nightly maintenance still runs nightly. **Projection:** ≈ 2 × 2–3 GB ≈ 4–6 GB at 600k, plus originals and provenance detail ≈ 0.9 GB: **≈ 5–7 GB of R2, within the 8 GB target**. At 1.5M the same policy reaches ≈ 11–16 GB: compressing the export files (SQL typically 5–8× smaller) is the growth path before then.

## 9. Staging verification of the latest changes (Measured, 2026-12-16 03:17 PST, staging, 1M index)
| Check | Result |
|---|---|
| Strict shared rate limit (one user, 60 searches at once, limit 40 per 10 s) | **20 of 60 blocked** (before: 0 of 60 with per-instance counting) |
| Two common words | **17,006 rows** read (was 45,006) |
| Privacy check p95 | **8–77 ms** (was 48–146 ms) |
| Results, server p95 (one user) | 46–217 ms (two-word search 217 ms) |
| 5 / 10 / 25 / 50 / 100 users | 0 errors, 0 busy at every level; 100 users: 1,017 searches, 34/s, p95 1.07 s (browser), server p95 568 ms |
| Mean rows read per search under load | **900–1,200** (was 2,100–3,500; 6,000–10,000 before the keyword index) |
| New Worker instances | up to 188 at 100 users; the occasional 1–5 s server maximum coincides with them (cold starts, §10) |

The few "limited" answers in the one-user table are the strict limit working: that part of the test sends every operation as a single user in quick bursts (counts cost 2 units).

## 9b. Cleanup (Measured, Cloudflare dashboard, 2026-12-16 04:10 PST)
The two benchmark databases (1.33 GB with the 1M synthetic index, and the benchmark identity database) were deleted after their results were recorded here; the remote benchmark code was removed from the app (`1feacc5`). **All D1 databases of the account now total ≈ 3.6 MB** (14 databases: production, staging, development and the two restore-drill databases). The empty Workflow `uaegtm-staging-benchmark` may still be listed under Workers → Workflows; it is unused and can be deleted at any time. Local D1-engine benchmarks (`src/lib/bench/bench.d1.test.ts`) stay for regression checks.

## 10. Remaining limitations and post-launch work
- Live combined-filter and keyword counts ~0.7–0.9 s (bounded, labelled; post-launch).
- Cold starts: the first request of a new Worker instance can take 1–2 s; bundle 2.1 MB compressed, mostly Next.js; deferred until real usage shows a need.
- Writes per record 43 (target ~30) and Normalise throughput: next milestone, measured with the B2B pipeline.
- B2B storage per record unmeasured (no B2B pipeline yet).
- All measurements use synthetic data; real-data processing waits for L3.

## Sources
Raw data: `docs/product/benchmarks/phase-3.2-raw-2026-12-15.json`, `storage-20k-2026-12-15.json`; staging search tests 2026-12-15/16 (R2 `benchmarks/phase-3.2/`); storage and write tests `src/lib/normalize/storage.local.test.ts`, `cost.d1.test.ts`.
