# Phase 3.1 completion report

- Status: **Draft for the founder's review** (2026-12-15)
- Environment: **staging only.** Production unchanged on `5bd9086`. L1, L3 and C-09 remain open launch blockers.
- Data: **synthetic only** for contact-level processing (C-49). The real Fitness Centers file was used only for in-memory aggregate profiling; none of its contact values were normalised or persisted.

## 1. What was built
| Requirement | Result |
|---|---|
| Global identity database (P3-D9) | `IDENTITY_DB` on staging and previews; organisations, contact points, links, entity links, match candidates, relationships, verification events, erasures. ADR-0009 §1–8 |
| Normalisation engine | Versioned rule set v1 (`src/lib/normalize/rules.ts`): names, emirates, places, categories, websites/domains, emails, UAE phones with line types, WhatsApp links, social profiles, opening hours (U+202F, split days, past midnight), status, coordinates, external ids, attributes. Problems are codes, never values |
| Encryption and de-duplication | AES-256-GCM values, HMAC fingerprints, separate keys, versioned for rotation (both set on staging) |
| Import Center steps | Upload → Profile → Map → Validate → Import (existing) → **Normalise** (workflow, chunks, progress, cancel, resume) → **Review** (duplicates & branches) → **Publish** (readiness checks; blocked) |
| Matching | Confidence-based candidates: possible duplicate, possible branch, conflicting identity; shared values never merge; reversible decisions |
| Provenance | Per field: dataset, job, staged record, original column, rule version, observation date, licence and privacy class, verification, admin correction, selected |
| Admin record management | Local businesses list and detail, contact types only, field history, corrections that survive re-normalising |
| Suppression integration | Checked before every write (Normalise), at publish (batched per page), and after the fact (privacy sweep erases suppressed values and withdraws suppressed records); fails closed |
| Reconciliation | Missing/merged organisations, dangling links, batch counts; nightly and on demand |
| Retention | Drafts of failed/cancelled runs and unlinked contact values after 30 days |
| Publication readiness | 9 server-side checks; synthetic data, L3 and C-09 block publishing |
| Real-data guard (C-49) | `data_kind` fixed per source; Normalise refuses real sources |
| Synthetic dataset | 240 rows × the real file's 83 headers; reserved domains and fictional numbers; manifest of planted structures |

## 2. Database architecture
```
core DB (uaegtm-staging-db)            local DB (…-local-db)                   identity DB (…-identity-db)
 data_sources (+data_kind, 0016)        staged_records  (import intake)          organizations  org_…
 import_jobs / files / mappings         locations  loc_… → organization_id ────► contact_points cp_… (value_enc, dedup_key)
 geo_places / aliases / sources         location_categories → taxonomy (core)    contact_links  cp ↔ owner_ref "local:loc_…"
 taxonomy_nodes / aliases / history     opening_hours / social_profiles          entity_links   source record → entity
 category_mappings / field classes      external_ids (system, value) unique      match_candidates (+decision, 0002)
 review_items / dataset_checks          location_attributes / signals            org_relationships (dated)
 suppression_registry (+R2 journal)     field_provenance (per field, selected)   verification_events (append-only)
 backup_runs (+identity, 0015)          location_corrections (0003)              contact_point_erasures (0003)
 admin_audit_log                        normalize_batches (checkpoints)          identity_batches (counts)
                                        search_locations (published only)
                                        operation_runs (0004)
```
Write order per chunk: suppression check → identity (one batch) → local (one batch) → candidates → checkpoint. No step assumes a cross-database transaction.

## 3. Results on synthetic data (240 businesses)
- 240 normalised drafts, all 7 emirates, nothing merged automatically.
- Every planted duplicate pair appeared as a possible duplicate; every chain as possible branches; both unrelated shared numbers as conflicting identities.
- Damaged values reported and never stored (240 CIDs, 207 international phones).
- Measured: ≈ 32 database rows per business (local ≈ 25, identity ≈ 6.7), ≈ 0.6 s for 240 records on local SQLite (sizing only; real figures come from the 3.2 benchmark).

## 4. Test results (2026-12-15)
| Suite | Result |
|---|---|
| Unit and integration (`npm run check`, Vitest on SQLite) | 325 passed, 2 skipped (local-only real-file profiling) |
| Real D1 engine (`npm run test:d1`) | 18 passed, incl. identity schema constraints and upgrading a database **with data** |
| Browser (`npm run e2e`, Playwright, synthetic data) | 23 passed, incl. the full Phase 3.1 flow and accessibility checks |
| Staging CI (Workers Builds, check, e2e) | green for every pushed commit |

Key cases covered: repeated chunk after a crash creates nothing twice; concurrent decisions (second one refused); suppressed values never written and erased after the fact; privacy outage stops the step and is recorded; real sources refused and can't be relabelled; publishing refused on the server even when called directly; contact values never appear in screens, summaries, provenance or logs.

## 5. Screenshots (synthetic data)
Normalise panel with readiness, Duplicates & branches, decided pair, Local businesses list, record detail with field history and correction, Identity checks. Generated by `E2E_SCREENSHOTS=1 npm run e2e` (sent separately).

## 6. Decisions still with the founder
- Business center and Children's camp categories (industry choice).
- Changed contact values count as new contact points that must be unlocked again (ADR-0009 §4).
- Phase 3.2 benchmark plan, including whether to run 5M/10M (cost).
- Content after section 9 of the Phase 3.1 brief, if any.
- Legal: L1, L3 (needed before any real data is normalised), C-09 (needed before Google-sourced values are published).
