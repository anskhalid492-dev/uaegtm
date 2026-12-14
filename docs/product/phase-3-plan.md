# Phase 3: Intelligence MVP, technical plan

- Status: **Proposed** 2026-12-14. Not approved. Nothing in this document is implemented.
- Depends on: Phase 2.4 credits (done), 2.6 privacy (2.6a built on staging), decision O-10 / L3 (legal basis, **launch blocker**).
- Rule reminders: schemas are finalised only after profiling real files (CLAUDE.md §7); no assumed performance numbers (§9); synthetic data until L3 is reviewed.

## 1. What Phase 3 delivers
A customer can search UAE companies and people (B2B) and local businesses, see masked previews, reveal contact fields for credits, save records to lists, run bulk actions and export CSV/Excel, all with suppression, provenance and audit applied on the server. Admins can import, merge, publish and fix records.

## 2. Guiding decisions
1. **Raw → staging → normalized → deduplicated → published** stays the pipeline (already built up to staging). Only *published* records are searchable; publishing requires the source's usage permission (L3), so in production nothing publishes until the legal review is done.
2. **Separate databases by product** (`B2B_DB`, `LOCAL_DB`), each under D1's 10 GB limit. Customer data (lists, unlocks, exports) stays in the core DB, keyed by workspace.
3. **Search is a service** (`SearchService`) so D1 can be swapped later without changing screens.
4. **Every read path goes through privacy** (`checkSubjects` / `unlockPrivacy`) and every charge through the credit service.
5. **Benchmarks on the real dataset decide** search engine, index set and sharding (gate after 3.2).

## 3. Data model (draft, finalised in ADR-0009 after profiling)
B2B database:

| Table | Purpose |
|---|---|
| `companies` | One row per real company: names (en/ar/normalized), domain, emirate, jurisdiction, free zone, licence + authority, industry, size band, founded year, status, quality score, `published_at` |
| `people` | One row per real person: names (en/ar/normalized), title, seniority, department, current company, `published_at` |
| `contact_points` | Emails, phones, LinkedIn URLs per person/company: normalized value, type, status (valid / risky / invalid / unknown), last verified. Value only leaves the database for an entitled reveal |
| `source_records` | Every incoming row we kept, linked to its source and import job (exact provenance; enables suppression by source record) |
| `field_provenance` | For each published field: which source record supplied it, when it was seen and verified. Lets us explain any value and replace it on refresh |
| `entity_links` | Which source records were merged into which company/person, with the rule or admin that did it. Merge/unmerge edits links only; nothing is lost |
| `search_people`, `search_companies` | Denormalized, filter-ready rows (one per published entity) + FTS5 index. Rebuilt from the tables above; never edited directly |
| `facet_counts` | Precomputed counts for the **unfiltered** state only (allowed by §9: they exactly match "no filters") |

Local business database: the same pattern with `establishments` (category, area, emirate, opening hours, ratings where licensed) and **Opportunity Finder** inputs later.

Core database additions: `lists`, `list_items` (workspace, entity reference, added by/at), `saved_searches`, `exports` (file, filters, row count, quote, status, expiry), `export_items` / `export_recipients` (which records went to which workspace, used for privacy notices L7), `reveal_log` (who revealed what, when; the unlock already records it, the log adds the context).

Contact values at rest: D1 encrypts storage at rest. **Option** (decision P3-D3): also encrypt email/phone values with an app key so a leaked backup shows nothing usable; costs some search features (no substring search on emails, which we don't need).

## 4. Imports, normalisation and deduplication (3.1)
- Reuse the import workflow (chunked, exactly-once, resumable). New steps after staging: **normalize** (names, suffix stripping, emirate/free-zone mapping from reference data, E.164 phones, domains from emails/websites) → **match** → **publish**.
- **Matching**, in order of confidence: same licence number + authority; same domain (companies); same email or LinkedIn (people); then normalized name + company + emirate with fuzzy name scoring (transliteration variants). High-confidence matches merge automatically; medium ones go to an admin review queue; low ones stay separate.
- Every merge is reversible (entity_links). A refresh of a source updates only that source's fields and recomputes the winner per field (rules: verified > newer > source priority).
- Suppression is checked at import (built in 2.6a) and again at publish.
- Scale: 1M B2B rows ≈ a few million row writes including indexes and provenance; well inside the Workers Paid 50M writes/month, but measured during 3.1, not assumed. Large files run as many Workflow steps (30 s CPU each).

## 5. Search, filters and discovery (3.2–3.3)
- Filters: emirate, jurisdiction, free zone, industry, size band, founded year range, seniority, department, title keywords, has email/phone, verification status, last verified; include/exclude for every multi-select; full-text on names/titles.
- Sorting on indexed columns; cursor pagination (no deep OFFSET).
- **Counts:** exact counts for the active filter set, computed live with a time budget. If the budget runs out the UI shows "10,000+" labelled as approximate. The unfiltered page uses precomputed counts. No other shortcuts (§9).
- **Benchmark gate** (end of 3.2): load a synthetic dataset shaped like the real one (same size and distributions, from profiling), measure p50/p95 for 20 typical filter combinations plus counts. Outcomes: (a) D1 is fast enough → continue; (b) only counts are slow → precompute per common filter pair; (c) not fast enough → move search (not storage) to PostgreSQL via Hyperdrive or a search engine behind the same `SearchService`. Each needs your approval (P3-D2).
- Discovery: saved searches, "similar companies" by industry/size/zone (no AI until a concrete case is approved).

## 6. Previews and reveals (3.3–3.4)
- Results and record pages show everything that isn't a personal contact detail. Emails and phones are masked (`j•••@example.ae`, `+971 50 ••• ••67`) with status and last-verified date, so customers know what they'd pay for.
- Reveal = the existing quote → confirm flow (prices from the admin; still disabled test values). One reveal unlocks that field for the whole workspace permanently, unless the person is later suppressed.
- Bulk reveal from a list or selection uses the same quote with the total shown first; stale quotes fail with `quote_changed`; suppressed fields are never charged (2.6a guard).

## 7. Lists and bulk operations (3.5)
- Lists per workspace: create, rename, tag, add from search (selected rows or "all N results" up to a limit), remove, dedupe automatically (an entity appears once per list).
- Bulk actions: reveal selected fields, export, move/copy between lists. Large selections run as background jobs with progress.
- Suppressed entities stay visible in the list as "Removed at the individual's request" with no data, and are excluded from exports.

## 8. Exports (3.6)
- CSV first; Excel (.xlsx) generated in the Worker with a small streaming writer (library chosen and size-checked during 3.6).
- Flow: choose fields → quote (unrevealed fields cost credits) → confirm → background job writes the file to private R2 (EU) → download through an authenticated app route that streams the file (never a public URL) → file deleted after N days (setting).
- Limits per member/workspace/day (settings), audit log of every export, export_items for privacy notices, and **canary records** (synthetic entries unique per workspace) to detect resale or scraping.
- Suppression is applied when the file is generated; we never claim to delete files already downloaded.

## 9. Credits, provenance and privacy integration
- Credit actions already defined (11 actions). Phase 3 only calls `quoteUnlock` / `confirmUnlock` / `hold`+`settle` for exports. No new balance code.
- Provenance: every revealed or exported field can be traced to its source record and source licence; the admin record page shows it.
- Privacy: availability for every read via `unlockPrivacy(ctx, identify)`, where `identify` returns the record's contact points so identifier-level suppressions apply across all records and workspaces.

## 10. Customer experience
- `/app/search/people`, `/app/search/companies`, `/app/search/places` (local): filter sidebar, dense sortable table with sticky header, keyboard navigation, row preview panel, bulk bar.
- Clear credit cost before every charge; empty, loading and error states; works on a laptop first, readable on a phone.
- English only, RTL-ready components (L8).

## 11. Admin data management (3.7)
- Record browser (search the same service, including unpublished records), record page with provenance per field, merge/unmerge, manual correction (as a new admin "source" so it's traceable), publish/unpublish, review queue for medium-confidence matches, data quality dashboard (completeness, verification age, duplicates) per source. All audit-logged and gated by the L9 admin roles.

## 12. Sub-phases and gates
| Step | Delivers | Gate before the next |
|---|---|---|
| 3.0 | Profiling of the real sample files (counts, types, completeness only) → ADR-0009 final schemas | Your approval of the schemas; P3-D1 settled |
| 3.1 | Normalize, match, merge/unmerge, publish pipeline on synthetic data | Tests incl. real-D1; staging demo |
| 3.2 | SearchService on D1 + benchmark on a realistic synthetic dataset | **Benchmark report**; P3-D2 |
| 3.3 | Customer search UI + masked previews | Staging review |
| 3.4 | Reveals wired to credits + privacy | Integrity tests (race, suppression, quotes) |
| 3.5 | Lists + bulk actions | Staging review |
| 3.6 | CSV/Excel exports, limits, canaries | Security review of the download path |
| 3.7 | Admin data management | Staging review |
| Launch | Real data published | L3 legal review, O-03 pricing, billing (Phase 4), your explicit approval |

## 13. Decisions needed
| # | Decision | Recommendation |
|---|---|---|
| P3-D1 | How to profile real files while L3 is open | Run profiling on staging that stores **only statistics** (column types, fill rates, distinct counts, formats), never rows, and delete the raw files from staging afterwards; or you send headers + a few rows with contact details replaced by fakes. Your call; I lean to the statistics-only run |
| P3-D2 | Search engine | Decide after the 3.2 benchmark, not before |
| P3-D3 | App-level encryption of email/phone values | Yes, if the benchmark shows no meaningful cost (expected small) |
| P3-D4 | Export limits, file retention, formats | Defaults: 10,000 rows per export, 7-day file retention, CSV + XLSX; all settings |
| P3-D5 | What previews show before a reveal | Masked as in §6, plus status and last-verified date |
| P3-D6 | Order: B2B first, local business second, or both together | B2B first (most data, most demand); local business reuses the same pipeline right after |

## 14. Main risks
- **Legal (L3)** decides whether any of this can go live with real data. Everything is built so that turning publishing on is a separate, approved step.
- D1 performance for live counts on millions of rows is unproven; the benchmark gate exists for this.
- Data quality of the 50 local databases is unknown until profiled; the plan assumes nothing about their columns.
- Dedup mistakes merge different people; mitigated by conservative auto-merge, a review queue and reversible merges.
