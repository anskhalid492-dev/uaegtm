# ADR-0009: Global identity database and cross-database consistency (Phase 3.1)

- Status: **Confirmed** (P3-D9, founder 2026-12-14). Implementation in progress on staging.
- Related: ADR-0007 (credits, unlocks), ADR-0008 (privacy, suppression), [phase-3-architecture.md](../product/phase-3-architecture.md) §13.

## 1. Decision
A separate D1 database, `uaegtm-identity-db` (binding `IDENTITY_DB`, EU, one per environment), holds the identities every product shares:
organisations, people, contact points (emails, phones, WhatsApp numbers), dated relationships, verification events and the identity-matching history. Product databases (`LOCAL_DB` now, `B2B_DB` in 3.7, creator later) hold product records (locations, companies, profiles) that point at global ids, plus their provenance and a **denormalised search table** so customer search never queries the identity database row by row.

## 2. Identity rules
- **Stable ids.** Every organisation, person and contact point gets a random global id (`org_…`, `per_…`, `cp_…`) that never changes. A merge never deletes or renumbers: the losing id points at the winner (`merged_into`), so old references still resolve.
- **Product record ids** stay product-local (`loc_…` in the local DB) and carry the global id they belong to.
- **Contact points are keyed by value**, not by owner: `dedup_key = HMAC(PRIVACY_DEDUP_KEY_n, kind:normalised value)`. This is a separate key from the suppression key (P3-D3). The same phone on a gym and on a B2B company is **one contact point with two links**; that is what makes unlocks and suppressions consistent across products.
- **A shared contact point never merges its owners.** Two businesses sharing a phone, domain or similar name stay separate entities; the shared value only creates a *match candidate* for review (founder amendment 4.3). Automatic links need an exact external identifier (e.g. the same Google place ID or trade licence number + authority) and are always reversible.
- Values are stored encrypted (`AES-GCM`, unique nonce, key versioned, `PRIVACY_ENC_KEY_n`); only the reveal path decrypts.

## 3. Consistency without cross-database transactions
D1 transactions (`batch()`) are atomic **within one database only**. Nothing assumes otherwise. The design:

| Concern | How it's handled |
|---|---|
| **Order of writes** | Identity first, product second, search last. Each step is idempotent and keyed by a deterministic id derived from (source, record key, step), so a retry finds and reuses what an earlier attempt wrote instead of creating a duplicate |
| **Duplicate identity creation** | Contact points: `UNIQUE (dedup_key)` in the identity DB; a concurrent insert loses and re-reads. Organisations created from a source record: `UNIQUE (origin_source_id, origin_record_key)`, so the same source record can't create two organisations, however often it's retried |
| **Failed writes / interrupted workflows** | The import runs as Workflow steps (already exactly-once per chunk). Each chunk records a checkpoint in the product DB **after** its identity writes succeeded; a failed chunk is retried from the start of that chunk and the idempotent keys make the repeat harmless |
| **Partial imports** | Normalised records are written as `status = 'draft'` and never searchable. Publishing is a separate, explicit step that flips a whole import batch to `published` (product DB, one batch per chunk) only after every chunk finished and the suppression check passed. A failed or cancelled import leaves drafts, never customer-visible records |
| **Concurrent updates** | Every mutable row has `version`; updates are compare-and-set (`WHERE version = ?`), the same pattern as data sources and workspaces |
| **Orphaned references** | A product record can briefly point at an identity id whose write was lost (e.g. identity DB restored to an earlier point). A **reconciliation job** (cron + on demand) lists product references whose global id doesn't exist or is merged, re-links merged ones and moves missing ones to the review queue; search rows of affected records are hidden until fixed |
| **Restores** | Each database has its own nightly backup and Time Travel. After restoring one database, the runbook runs reconciliation before reopening anything; suppression keeps its own R2 journal (ADR-0008) and is checked on every read, so a restore can't expose a removed person |
| **Data reconciliation** | Counts and checksums per import batch are stored in both databases; the Data overview shows any mismatch |
| **Idempotent retries** | Deterministic ids + `INSERT … ON CONFLICT DO NOTHING` + re-read, everywhere in the pipeline |

## 4. Unlocks across products (C-43 extended)
- Contact reveals unlock the **contact point**: the `unlocks` table gets the product value `identity` with `record_type = 'contact_point'`, `record_id = cp_…`, `field = 'value'`. The existing primary key `(workspace_id, product, record_type, record_id, field)` makes a second unlock of the same contact point in the same workspace impossible, from any product, even under concurrent reveals (the charge batch fails as a whole and is replayed as "already unlocked").
- Workspace isolation is unchanged: the key starts with `workspace_id`; nothing reads another workspace's unlocks.
- Suppressed contact points stay hidden even if unlocked (privacy guard + `entitledFields`, ADR-0008).
- **Changed values:** a contact point's value never changes in place. A new value is a new contact point, so an unlock covers exactly the value that was paid for. The record shows the new value as locked; the old one stays visible to workspaces that unlocked it until it's marked invalid. This is the default refresh policy (needs your confirmation, see §7).
- Every charge stays in the append-only credit ledger with its idempotency key.

## 5. Search without per-row identity lookups
The product DB keeps `search_locations`: one row per published location with everything search and results need (name, area, emirate, categories, presence flags, masked contact previews, an "any suppressed" flag). It's rebuilt from identity + product data in batches when records change. Suppression is enforced twice: rows of suppressed entities are flagged at write time, and every result page is still checked with one **batched** `checkSubjects` call (one query per page, not per row).

## 6. Capacity and future partitioning
- D1 is limited to 10 GB per database and runs one query at a time per database ([limits](https://developers.cloudflare.com/d1/platform/limits/), checked 2026-12-14). Estimate to be replaced by the 3.2 benchmark: an organisation ≈ 0.5 KB, a contact point ≈ 0.4 KB, a link ≈ 0.2 KB, which suggests roughly 5–8M organisations with their contacts per identity database.
- Partitioning, if needed: identity ids are prefixed and random, so the identity DB can be split by id hash (`IDENTITY_DB_0..n`) behind the same `identity` module without changing product DBs. The 3.2 benchmark measures when.

## 7. Open points for the founder
- Contact value refresh policy (§4, "changed values"): confirm the default.
- When to create the production identity database: only when Phase 3 goes to production.

## 8. Implementation (Phase 3.1, staging) and technical decisions under C-49 autonomy
Recorded here because they are reversible technical choices inside this ADR; none changes approved product behaviour.

| Area | What was built | Decision |
|---|---|---|
| Ids | `org_`/`loc_`/`cp_`/`cl_`/`el_`/`mc_`/`nb_`/`rel_` + 24 hex of SHA-256 over the inputs (`src/lib/identity/ids.ts`) | Deterministic from the source record (or the keyed fingerprint for contact points), so retries reuse rows. A contact point id derives from its HMAC fingerprint, never from the value |
| Contact values | `PRIVACY_DEDUP_KEY_n` (HMAC-SHA-256 of `kind:value`), `PRIVACY_ENC_KEY_n` (AES-256-GCM, random 12-byte IV, kind as associated data) | Separate from the suppression key. Lookups try every dedup key version; values decrypt with their stored key version |
| Normalise | `NormalizeWorkflow`, chunks of 50: suppression check → identity batch → local batch → match candidates → checkpoint | Checkpoint last, so a crash repeats a chunk harmlessly (tested) |
| Second source | Same exact external id (Google Place ID / KGMID) + names ≥ 50% alike → attach as extra source; values kept as alternatives (`selected = 0`) | Never "newest wins". Same id with different names → `conflicting_identity` for review |
| Matching | Shared contact point, shared domain, same normalised name (capped at 10 per record), distance, name similarity → `possible_duplicate` (names ≥ 85% alike and same place / ≤ 150 m), `possible_branch`, `conflicting_identity` (shared contact, names < 50% alike) | Signals never contain the shared value. Nothing merges automatically |
| Decisions | Duplicate → `locations.duplicate_of` (kept, never searched or published); branch → dated `org_relationships`; not related → closed. Undo reverses exactly that | Reversible by construction; audit log in core |
| Corrections | `location_corrections` + provenance row `source_id = 'admin'`, `admin_correction = 1` | Corrections win over sources and survive re-normalising |
| Suppression after the fact | Privacy sweep: decrypts each value in memory, one batched `checkSubjects` per 200, erases suppressed values (`value_enc = ''` + `contact_point_erasures`), withdraws suppressed source records and removes their links | A full sweep (not incremental) until the 3.2 benchmark shows it is too slow; fails closed |
| Retention | Drafts of failed/cancelled normalisations deleted after **30 days**; contact values nothing links to erased after 30 days | An erased value is stored again only if a later permitted import passes the suppression check |
| Reconciliation | Missing organisation → hidden from search; merged → re-pointed; dangling contact/entity links and per-batch count mismatches reported | Runs nightly (`maintenance-YYYY-MM-DD`) and on demand; results in `operation_runs` (counts and ids only) |
| Publishing | `publicationReadiness` (9 checks) + `publishBatch` (search rows with presence flags, batched suppression check per page, duplicates/withdrawn excluded) | Blocked for synthetic data and while L3 (`REAL_DATA_PROCESSING_APPROVED`) and C-09 (`GOOGLE_CONTENT_LICENCE_CLEARED`) are open; computed on the server only |
| Real data | `data_sources.data_kind`, fixed by trigger (core 0016) | C-49: Normalise refuses real sources until L3 |

## 9. Compact layout (Phase 3.2, C-50)
Measured on the real D1 engine: full pipeline **122 → 43 billable rows written per business**, unchanged re-runs **≈108 → 0.03** (progress checkpoints only) ([measurements](../product/benchmarks/pipeline-cost-2026-12-14.md)). Field history is one row per business per source (`location_provenance`, `fields` JSON per field: column, value fingerprint, licence, privacy, verification); one source supplies the shown values (partial unique index); earlier versions are archived to private R2 (`history/local/…`, NDJSON). Hours and socials live on `locations`. Content fingerprints are keyed HMACs (contact de-duplication key), so they can't be used to test guessed values. Indexes kept only where EXPLAIN QUERY PLAN shows a query using them. Staged copies are removed after publish + clean reconciliation (no 30-day wait since §10).

## 10. Storage plan and identity model changes (Phase 3.2, founder approvals C-51 and 2026-12-16)
Measured with 20,000 synthetic businesses on the real schema: **16.3 → 2.85 KB per business** (local + identity databases, "distinct" variant; 3.5 KB with the generator's heavily shared phones), and **48.7 → 43.4 billable rows written per business** on the D1 engine. Decisions:

1. **Staged copies** are removed as soon as a clean reconciliation has run after publishing (was: 30 days later). Originals stay in private R2; field history keeps file and row.
2. **Duplicate reviews are grouped** (identity 0006): businesses sharing a name, website domain or contact point form one `match_groups` row with one `match_group_members` row per member (group id derived from the shared value, never storing it). Reviewers decide a whole group ("branches of one business" with a chosen main business, or "not related"), can mark any two members as duplicates, and can undo. A new member reopens a decided group; deciding again covers only what's new. Pairs (`match_candidates`) remain only for strong signals: the same place with a near-identical name, or an identifier shared by differently named businesses (a contact point only while ≤ 5 businesses share it); at most 3 per new record. Closed "not related" pairs move to private R2 after 30 days; branch and duplicate decisions stay (undo). Nothing is merged automatically.
3. **Per-field provenance detail in private R2** (local 0009): compressed NDJSON per Normalise chunk, written before the D1 rows that point at it (`detail_part`). D1 keeps attribution (source, job, file, row, rule version, observed date, selected) and a count of fields whose licence isn't `permitted` (the C-09 publishing check). The record view loads the detail on demand and says so if it can't be read.
4. **Compact rows:** opening hours and social links in short formats (readers accept the old ones), 128-bit record fingerprints, no default reason text on link rows.
5. **Compact source keys** (core 0017, local 0010, identity 0007): product and identity rows store the first 8 characters of a source id instead of the 36-character UUID (unique across sources by a core index; `src/lib/sources/key.ts`). Chosen over sequential numbers because a migration can derive it in plain SQL, with no cross-database step; the extra saving of numbers would be ~6 bytes per place. **Location and organisation ids are still derived from the full source id, so customer-facing ids don't change.** Where rows meet the suppression registry, both forms of a `source:record` ref are checked (a removal registered either way always matches); admin views map either form to the source name.
6. **No organisation record for a standalone local business.** A business's own identity is its stable `loc_…` id with origin source and record on the row. An organisation is created on demand, idempotently (`identity/organizations.ts`, id derived from the location id): when the business becomes the main business of a branch decision (group or pair), or when it is linked to a B2B company (Phase 3.7). Re-normalising never clears an existing organisation link. Reconciliation treats a business without an organisation as valid.
7. **No link row repeating a business's own first source.** `entity_links` now records only additional sources joining an existing business (exact external identifier, reviewed links); the first source is the business's origin. Multiple-source attribution is unchanged (link rows + one provenance row per source).

Tests: `src/lib/normalize/identity-model.test.ts` (standalone → chain → undo with stable ids; organisation on demand, idempotent and completing an interrupted call; additional source with compact key and both attributions; removals registered with either source form; corrections surviving re-runs), plus the existing suites and the upgrade test with data on the D1 engine.
