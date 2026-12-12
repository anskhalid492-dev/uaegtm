# Search architecture

Status: principles **Confirmed** (C-07) · design **Proposed** · engine choice **Open** (O-07) until benchmarked.

## Principles
1. **Service layer.** The app talks to a `SearchService` interface (per product: people, companies, local, creators). Implementations: `D1SearchService` first; Postgres-via-Hyperdrive or a dedicated engine later. No UI or API code depends on SQL details.
2. **Query model** (engine-agnostic): filters (multi-select, include/exclude, ranges, exists/missing), full-text, sort, cursor pagination, requested facets.
3. **Correct counts.** A count shown for a filter combination must be correct for that combination. Allowed strategies:
   - exact live count;
   - a precomputed count **only** when it exactly matches the active filter set (e.g. no filters, or a single filter);
   - an approximate count, **visibly labelled** "≈" with its method documented.
   Never display a precomputed single-filter count as if it applied to a combined query.
4. **Cost-aware.** D1 bills rows read (scanned), not rows returned; unindexed filters scan more rows. Every query must use indexes; heavy facet counting is the main risk.
5. **Benchmark first.** Engine decisions use measured latency and rows-read on the real dataset in staging (p50/p95, concurrent users).

## Known D1 constraints (checked 2026-12-12, developers.cloudflare.com/d1/platform/limits)
- 10 GB max per database (Workers Paid); per-account storage 1 TB.
- Each database is single-threaded: throughput depends on query duration.
- 30 s max query duration; 100 bound parameters per query; 50 MB max result size from 2026-11-04.
- FTS5 full-text search is supported.

## Benchmark plan (Phase 1.10)
Load real samples into staging → run a fixed query suite (single filter, 3-filter combos, include/exclude, text search, facet counts, deep pagination) → record latency and rows read → decide on the engine via an ADR.
