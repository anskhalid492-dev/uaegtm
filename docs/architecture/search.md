# Search architecture

Status: principles **Confirmed** (C-07) · bounded D1 design **Implemented on staging** (Phase 3.2, 2026-12-15) · engine choice **Open** (O-07) until the staging rerun is reported.

## Principles
1. **Service layer.** The app talks to a `SearchService` interface (per product). `LocalSearchService` (`src/lib/search/types.ts`) has a D1 implementation (`d1-local.ts`). No UI or API code depends on SQL.
2. **Query model** (engine-agnostic): multi-select include/exclude filters, yes/no facts (flags), keywords, name order, cursor pagination; facet counts as a separate call.
3. **Correct counts.** A count shown for a filter combination must be correct for that combination: exact live, exact precomputed (only when it exactly matches the active filters), or approximate and **visibly labelled** with a documented method. Never a precomputed count for a different filter set.
4. **Bounded cost.** No search may read an unbounded number of rows (founder, 2026-12-15). A LIMIT on the result doesn't bound what SQLite scans: every query is designed so the rows it reads are bounded, and that is verified with D1's own `rows_read`.
5. **Results never wait for counts** (founder, 2026-12-15): separate calls; counts are optional.
6. **Benchmark first.** Engine decisions use measured latency and rows read on staging.

## D1 facts this design relies on
- One D1 database runs one query at a time; a database that receives too many concurrent requests queues them and returns "overloaded" when the queue is full. Remedy per Cloudflare: cheaper queries, spread load, or shard (developers.cloudflare.com/d1/platform/limits, d1/observability/debug-d1, checked 2026-12-15).
- **Measured on the D1 engine (local, 2026-12-15):** every index entry and table row visited counts as a row read; every scan of a materialised temporary table counts again; every element of a per-row `json_each` counts; `instr()` on a row's own text costs nothing extra; a compound SELECT may have at most 5 terms.
- D1 export (the nightly backup) fails on databases with virtual tables, so no FTS5: keywords are a plain table.

## Design (`src/lib/search/d1-local.ts`)
- **Index** (migrations local/0006–0008): `search_local` (one row per business: name, sort key, emirate, area, primary category, flags bitmask, status, keyword and category lists as JSON text), with partial indexes on (sort), (emirate, sort), (area, sort); `search_local_categories (node_id, sort_key, doc)`; `search_local_words (term, sort_key, doc)` (keywords in name order, 0008; replaced `search_local_terms`); `search_local_counts`; `search_local_state` (version / counts_version).
- **One driver per query.** The scan follows one index through an explicit LIMIT window: a single area, single category, single emirate (each already in name order), the whole index in name order, or, for keywords, one merged stream in name order (exact word + up to three category streams, merged lazily by SQLite's `MERGE (UNION)`; longer words starting with the keyword and more than three categories are bounded windows of 2,000, sorted). The LIMIT must sit on the compound itself: wrapped in another SELECT, SQLite forgets the order and sorts everything (measured on D1, 2026-12-15: 45k rows read instead of ~120). Filters with several values are checked per row while a wider index drives. Every other filter is a plain comparison on the row (instr() for category and keyword lists).
- **Results** stream in name order and stop when the page is full. If the window (15,000 driver rows) ends first, the page holds every match up to that point, is marked `partial`, and the cursor continues there. Keywords stream the same way (partial pages possible); when a bounded window (longer words, many categories) held more than 2,000 entries, the page is labelled a sample (`exhaustive: false`). Measured on the D1 engine at 200k: whole word 107 rows read, category word + emirates 174, Arabic word 107, partial word ≤ 4,105 (was 9–13k, 46k worst case).
- **Counts** (separate call): exact precomputed counts for no filter, one emirate, one area, one category, emirate × category, emirate × area; otherwise one bounded pass per target (≤ 50,000 rows read per call) returning **exact** (window covered everything), **estimate** (sample rate × exact precomputed size of the driver, shown as "about N"), or **at least** N. Precomputed counts are used only while `counts_version = version`; every index write bumps the version in the same batch.
- **Privacy.** Every page and profile is re-checked against the suppression registry in one batched call (fails closed).

## Protection (`protect.ts`, `pressure.ts`)
Per-user and per-workspace rate limits (Workers Rate Limiting binding; approximate, per location), circuit breaker on repeated overload, at most 4 concurrent counts per isolate (else "busy"), identical concurrent requests share one call, bounded counts cached 30 s by index version, ≤ 2 retries with backoff and jitter for results/profiles (counts never retry), friendly errors only. Background imports and normalisation pause while search signals pressure (KV flag, 2 min TTL).

## Measured
Local D1 engine (not Cloudflare), 200k synthetic businesses: heaviest operation 46.4k rows read; landing page, category, emirate, area pages ~104 rows; profile 2 rows. Staging results at 1M: `docs/product/phase-3.2-benchmark-report.md`.

## B2B: People and Companies (Phase 3.3, 2026-12-16)
Status: **Confirmed design, built on staging** (synthetic preview only).
- Index: migration b2b/0003 (`search_people`, `search_companies`, name-ordered keyword tables, `search_b2b_state`). Written by Publish only (`src/lib/normalize/b2b-publish.ts`, bulk statements, unchanged docs write nothing). No contact values: presence flags (`email`, `direct_phone`, `linkedin`, `company_phone`, `email_reported_verified`; companies `website`, `linkedin`, `phone`, `generic_email`, socials).
- Engine: `src/lib/search/d1-b2b.ts` behind `PeopleSearchService` / `CompanySearchService`. Same rules as Local Business: one driver index read through a LIMIT window in name order (keyword, an indexed single-value filter, or the name order), every other filter checked on the row with comparisons and instr(); partial pages continue with the cursor.
- Counts: separate call, budget in rows read (≈ 3 reads per counted row; half for the total, half shared by the facets). Exact when the window held everything, otherwise labelled "at least". Measured on the D1 engine at 5k: ≤ 32k rows read per counts call, ≤ 1.4k per results page. **Known limit:** at 100k+ records most facet counts will show "N+" until precomputed counts exist for B2B (same follow-up as Local Business, post-launch list).
- People results are privacy-checked after the query (source record + `b2b:contact:<id>`), suppressed people are also never written at publish. Companies carry no personal data.
- API: `POST /api/app/b2b-search` (same origin, session, launch controls, workspace membership, shared rate limits and cache; cache keys include the product). Pages: `/app/people`, `/app/companies`.
- **Staging preview:** a synthetic batch can be published on staging/development only (`previewEnvironment`, raw `APP_ENV`), recorded on the batch (`preview = 1`) and in the audit log. Real batches need permission + L3 + B2B reconciliation (not built yet), so they stay blocked.
