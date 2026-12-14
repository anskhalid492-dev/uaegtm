# Phase 3 architecture, based on the UAE Fitness Centers data

- Status: **Approved in principle** 2026-12-14 with decisions P3-D1–D8 and amendments (C-47). **Phase 3.0 built on staging** (§12). §13 (Phase 3.1 schema) is **Proposed**.
- Reference dataset: [UAE Fitness Centers profile](../data/fitness-centers-profile-2026-12-14.md) (34 records, one area of Dubai). It shows the **shape** of our local data. It's far too small to size anything, so all performance numbers come from the benchmarks in §8.
- Blockers that this design doesn't remove: L1, L3 (legal basis), C-09 (Google-sourced content).

## 1. What the real data tells us
1. A row is a **location**, not a company. Brands have several branches (shared website/domain/phone), so the model needs organisation ↔ location.
2. Contact channels are **many per entity, of many kinds**: phones of three types, several emails per cell, WhatsApp links in four formats, eight social networks. They belong in rows (`contact_points`, `social_profiles`), not in 20 columns.
3. Geography is messy: emirate is reliable; "Municipality" holds landmark text; city and postcode are empty; one area is in Arabic; there are 10 spellings for 9 areas. Coordinates are complete. So geography needs a reference table of areas with aliases, plus coordinate checks.
4. Categories come from the source's own taxonomy ("Gym | Boxing gym | Yoga studio…") and include outliers. We need our own taxonomy plus a source-to-UAEGTM mapping table, not free text.
5. Excel damage is real and unrecoverable (CID, Owner ID, 30 of 34 international phones). Imports must read text, flag damage and never treat damaged values as data.
6. Much of the value is Google content. Licence status has to be a **per-field** property, so unlicensed fields can be stored as raw but never shown.

## 2. Entity model (industry-agnostic)
Nothing here is fitness-specific: the industry is data (taxonomy rows), and industry-specific facts go in typed attributes.

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ LOCATIONS : "operates"
  ORGANIZATIONS ||--o{ ORG_RELATIONSHIPS : "parent / franchise of (dated)"
  ORGANIZATIONS ||--o{ PERSON_ROLES : "employs / owned by (dated)"
  PEOPLE ||--o{ PERSON_ROLES : "holds"
  LOCATIONS ||--o{ PERSON_ROLES : "at (optional)"
  LOCATIONS ||--o{ LOCATION_CATEGORIES : "is a"
  CATEGORIES ||--o{ LOCATION_CATEGORIES : ""
  CATEGORIES ||--o{ CATEGORY_MAPPINGS : "source terms"
  ORGANIZATIONS }o--o| INDUSTRIES : "in"
  LOCATIONS }o--|| AREAS : "in"
  AREAS }o--|| EMIRATES : "in"
  AREAS ||--o{ AREA_ALIASES : "also written"
  LOCATIONS ||--o{ OPENING_HOURS : ""
  ENTITY ||--o{ CONTACT_POINTS : "reached at"
  ENTITY ||--o{ SOCIAL_PROFILES : ""
  ENTITY ||--o{ EXTERNAL_IDS : "known as"
  ENTITY ||--o{ ATTRIBUTES : "custom facts"
  ENTITY ||--o{ SIGNALS : "e.g. no website, has GTM"
  SOURCE_RECORDS ||--o{ FIELD_PROVENANCE : "supplied"
  SOURCE_RECORDS ||--o{ ENTITY_LINKS : "merged into"
  CONTACT_POINTS ||--o{ VERIFICATION_EVENTS : "checked"
```
`ENTITY` means organisation, location or person (`entity_type` + `entity_id`).

| Table | Key columns | Covers |
|---|---|---|
| `organizations` | name, name_normalized, domain, website, type (independent / chain / franchise / unknown), industry_id, licence fields (when a source has them), status | Brand or legal entity. A fitness chain = one row |
| `locations` | organization_id (nullable until linked), name as listed, area_id, emirate, address, street, lat/lng, status, description, rating/reviews (licence-flagged) | One branch or premises. Independent gyms = one org + one location |
| `org_relationships` | parent_id, child_id, kind (subsidiary / franchise / brand_of), valid_from/to | Chains, franchises, ownership changes (dated, never overwritten) |
| `people`, `person_roles` | person; role (owner / manager / staff / contact), title, org/location, valid_from/to | Multiple contacts per company, ownership changes. Empty for this dataset |
| `contact_points` | entity, kind (phone / email / whatsapp), value, value_normalized, line_type, label (main / branch / website-found), is_shared, format_status, verification_status, verified_at | Many emails and phones, shared numbers, reveal unit |
| `social_profiles` | entity, network, url, handle, page_kind (company / person) | 8 networks today, more later |
| `categories`, `category_mappings`, `location_categories` | our taxonomy (tree, industry-agnostic); source term → category; primary flag | Gym/Yoga/Boxing today; restaurants, clinics… later |
| `industries` | B2B industry taxonomy | Companies |
| `areas`, `area_aliases`, `cities` | area → city → emirate; aliases incl. Arabic and source spellings | Geography normalisation |
| `opening_hours` | location, weekday, opens, closes, is_24h | Structured hours |
| `external_ids` | entity, system (google_place_id, google_cid, licence_no…), value | Place ID as a key, never as content |
| `attributes` | entity, key, typed value, source | Industry-specific facts ("has pool") without schema changes |
| `signals` | entity, kind (no_website, has_gtm, …), observed_at, source | Opportunity Finder inputs |
| `source_records` | source_id, job_id, row_number, raw JSON (all columns as written; personal columns encrypted, P3-D3), content_hash, retain_until | Original data kept for the configured retention period (not forever, amendment 4.1), so normalisation is repeatable |
| `field_provenance` | entity, field, source_record_id, observed_at, licence_status (ok / restricted / unknown) | Where each value came from and whether it can be shown |
| `entity_links` | source_record → entity, method (place_id / domain / phone / fuzzy / admin), confidence, by, at; unlinked_at | Reversible merges |

**Where it lives:** organisations, locations and their contacts for local businesses go in the **local** database. B2B companies and people go in the **b2b** database, using the same table design. Cross-product links (a gym chain that is also a B2B company) are matched by domain and stored as an `external_ids` entry, not as a cross-database join (D1 can't join across databases). Search rows are denormalised, so no query ever needs two databases.

**How the edge cases are handled:** chains/franchises (org + many locations + relationships); several contacts per company (person_roles); many emails/phones (contact_points); shared numbers (`is_shared`, never used alone to merge); same name, different business (no merge on name alone; needs place ID / domain / phone + area); ownership change (dated relationships and roles, old rows kept).

## 3. Import, normalisation and deduplication
Pipeline (extends the existing Import Center):
**raw file (R2) → staged rows (exists) → normalise → match → review → publish**.
1. **Normalise:** apply the per-column rules in the field mapping. Every rule is versioned code with tests; `source_records` keeps the original, so re-running with a better rule needs no re-upload.
2. **Match:** in order, (a) same external ID (Place ID) = same location; (b) same domain, or same phone plus nearby coordinates = same organisation, different branch (link, don't merge); (c) normalised name + area + within ~100 m = probable duplicate → review queue. Never merge on name alone.
3. **Review queue** (admin): category outliers, possibly-personal fields, probable duplicates, unknown area spellings.
4. **Publish:** only records whose source has an approved licence (C-09) and legal basis (L3); only licensed fields; suppression re-checked at publish time.

Throughput: imports already run in chunks inside Workflows. Each record writes about 8–15 rows (entity, contacts, categories, provenance, index entries). 1M records ≈ 10–15M rows written, inside the 50M included per month. This is an estimate to be confirmed in §8.

## 4. Search
- A `SearchService` interface; the first implementation is on D1, with a denormalised `search_locations` table: one row per published location, with filter columns, a "flags" bitmask (has website/email/phone/WhatsApp/social…) and an FTS5 index on name, description and categories.
- Cursor pagination on (sort key, id). No OFFSET.
- **Counts:** exact for the active filters, computed live within a time budget. If the budget runs out, the UI shows "10,000+ (approximate)". The unfiltered state may use precomputed counts (they match exactly).
- **D1 constraint (checked 2026-12-14):** each database runs one query at a time; a 100 ms query means about 10 queries per second, and the database size limit is 10 GB ([limits](https://developers.cloudflare.com/d1/platform/limits/)). Live counts on millions of rows are therefore the main risk, which is why §8 tests them first.

## 5. Filters from the actual data
**Available immediately** (genuine fields in the file):

| Filter | Source | Note |
|---|---|---|
| Business name (text) | Name | full-text |
| Emirate | State | today all Dubai; filter still applies to every emirate |
| Area / neighbourhood | Neighborhood → areas | after alias mapping |
| Category (multi, include/exclude) | Category, All Categories → taxonomy | |
| Has website / has email / has phone / has WhatsApp | presence | |
| Phone type (mobile / landline) | Phone | |
| Social presence (Instagram, Facebook, TikTok, LinkedIn, X, YouTube) | social columns | |
| Business status | Business Status | |
| Open 24 hours | Hours | |
| Tracking tags present (GTM) | GTM Container ID | Opportunity Finder signal |
| Rating range, review count range, listing claimed | Google data | **only if C-09 allows**; otherwise hidden |

**Planned (no genuine data yet):** city (empty in source), company size, job title, verification status (nothing verified yet), last verified date, licence/jurisdiction/free zone, map radius (coordinates exist; needs UI), Opportunity Finder scores.

## 6. Customer search interface (proposal)
```
┌ Local businesses ─────────────────────────────────────────────────────────────┐
│ [ Search businesses…                    ]   Emirate ▾  Area ▾  Category ▾     │
├───────────────┬───────────────────────────────────────────────────────────────┤
│ Filters       │ 1,284 businesses · sorted by Name ▾        [Save list] [Export]│
│ Category      │ ☐ │ Name            │ Category     │ Area      │ Web │ ☎    │ ✉ │
│  ☑ Gym  (812) │ ☐ │ Example Fitness │ Gym, Boxing  │ Al Karama │ ✓  │ +971 5• │ • │
│  ☐ Yoga (96)  │ ☐ │ …               │              │           │    │ Reveal  │   │
│ Contact       │                                                                │
│  ☐ Has email  │  (dense table, sticky header, keyboard navigation)             │
│  ☐ Has phone  │                                                     Next ›     │
│ Online        ├───────────────────────────────────────────────────────────────┤
│  ☐ Website    │ Record panel (opens on row): address, map pin, categories,     │
│  ☐ Instagram  │ website, socials, hours; masked phone/email with status and    │
│ Status        │ "Reveal (N credits)"; branches of the same brand               │
└───────────────┴───────────────────────────────────────────────────────────────┘
```
Counts next to filter values are live for the current filters. The same layout serves B2B people and companies, with different filter groups, and stays the same for any industry.

## 7. Credits, privacy, exports
- **Credits:** reveals use the existing `local.contact_reveal` (per field) through quote → confirm. Exports: unlocked fields are free; locked fields are charged as reveals (existing rule D10). Bulk operations always show a quote first. Prices remain disabled test values.
- **Privacy:** every read goes through `unlockPrivacy`/`checkSubjects` (2.6a), with each location's contact points as identifiers, so a removed mobile number disappears from every record and workspace. Publishing re-checks suppression; exports check it when the file is generated.
- **Export protection (no fake records):** each export gets an export ID and a server-side **manifest** (workspace, user, filters, record IDs, row hash list, time). The file gets a SHA-256 **fingerprint**, the export ID in its file name, and, for .xlsx, the ID in the document properties (invisible, harmless). **Row order** is a per-export seeded order: genuine rows, unchanged values, but the order identifies the export if the file leaks. Download history and expiring authenticated links (no public URLs), configurable limits per member/workspace/day, and an alert on unusual export activity. No email, phone or name is ever altered. *(Replaces "canary records" in CLAUDE.md §11, per your instruction.)*

## 8. Performance and cost testing
**Datasets:** synthetic records generated from the field structure and **aggregate** distributions of the real file (fill rates, category mix, phone-type mix, areas spread across all seven emirates by proportions you approve). No real contact values are copied or multiplied. Sizes: 100k, 500k, 1M, 5M, 10M.

**Where:** a dedicated staging benchmark database (new, EU, empty: `uaegtm-staging-bench-db`) and a benchmark Workflow on staging, so numbers come from real D1, not a laptop.

**Measured:** first-page latency (p50/p95), 20 combined-filter queries, pagination depth, live counts, concurrency (10/50/100 parallel users), index sizes, import throughput, dedup time per 100k, storage per record, rows read per query (→ cost), export generation time for 10k/50k rows.

**Expected outcome to verify (not a result):** at ~3–4 KB per record, 5M records (≈15–20 GB) and 10M will **not fit in one D1 database** (10 GB cap). The 5M and 10M runs will therefore test sharding (e.g. by emirate or product) against the alternatives below.

**Alternatives, only if D1 fails the benchmark** (each needs your approval):

| Option | Monthly cost | Maintenance | Notes |
|---|---|---|---|
| D1 + sharding + precomputed common counts | within Workers Paid at MVP scale | low | Cloudflare-only; counts across shards add complexity |
| PostgreSQL via Hyperdrive (e.g. Neon) for search only | roughly tens of dollars per month at MVP size (to price at decision time) | medium | strong counts and filters; non-Cloudflare |
| Hosted search engine (Typesense/Meilisearch Cloud) | similar range | medium | fast facets; another system to sync |

**Cost model (D1, Workers Paid, checked 2026-12-14):** included each month: 25 billion rows read, 50 million rows written, 5 GB storage. Beyond that: $0.001 per million rows read, $1 per million rows written, $0.75 per GB-month ([pricing](https://developers.cloudflare.com/d1/platform/pricing/)). Every scanned row counts as read, so the benchmark records rows read per query and converts it into a monthly cost for 1k / 10k / 100k searches per day. Expected order of magnitude at MVP: the $5 plan plus a few dollars of storage; the benchmark replaces this guess.

## 9. Admin → Data management → Data profiling (proposal)
One page per uploaded dataset, reusing `PageHeader`, `DataTable`, `StatusBadge` and `EmptyState`, built from the profile data the Import Center already computes (`job_value_counts`, checkpoints) plus a stored aggregate profile. No record values are shown, except samples of non-personal fields.
```
Data profiling › UAE fitness centers.csv           [Ready for review ▾]
 Records 34 · Columns 83 · Rows rejected 0 · Warnings 30 · Imported 2026-12-12
 Tabs: Overview | Columns & mapping | Completeness | Duplicates | Geography |
       Validation | Privacy & suppression | Readiness
 Columns & mapping: table of all columns → field, type, % filled, format-valid %, flags (⚠G ⚠P)
 Readiness: checklist (licence C-09, legal L3, damaged fields, unmapped areas, review queue) → Not ready / Ready
```
Admin-only (L9 role: Data Operations; read-only for Auditor). Effort: about 2–3 days, because the numbers already exist.

## 10. The six P-14 decisions
| # | Decision | Recommendation | Why |
|---|---|---|---|
| P3-D1 | How to profile real data while L3 is open | **Aggregate-only, as done here**: business fields in full, possibly-personal fields as counts only, nothing leaves our systems. Counsel confirms whether that's acceptable | It's the least processing that still lets us design |
| P3-D2 | Search engine | **D1 first; decide after the §8 benchmark** | Cheapest; the abstraction lets us switch |
| P3-D3 | App-level encryption of email/phone values | **Yes** for contact_points values (AES-GCM, key in Worker secrets); search uses presence flags, not values | Small cost; protects leaked backups |
| P3-D4 | Export limits, retention, formats | **10,000 rows per export, 7-day file retention, CSV + XLSX**, all as settings | Matches usage; limits extraction |
| P3-D5 | Previews before reveal | **Masked phone/email** (`+971 5• ••• ••67`, `•••@domain.ae`) plus type and format status; everything else visible (subject to C-09) | Customers see what they'd pay for |
| P3-D6 | Order | **Local Business first** (our real reference dataset is local), then B2B on the same model | Design follows real data |

New decisions raised by the data:
- **P3-D7** Google-sourced fields (C-09): store raw but hide until licensed (recommended), or drop them at import.
- **P3-D8** Synthetic benchmark distribution across emirates: proportional to UAE business counts (needs a public source), or equal per emirate.

## 11. Milestones (each on staging, tested, then shown to you)
| # | Delivers | Acceptance |
|---|---|---|
| 3.0 | Geography reference (areas, aliases incl. Arabic), taxonomy + mapping, field-mapping template for this source, Data profiling page | All 34 records map to an area and category or land in review |
| 3.1 | Normalised local schema (migration), normalise/match/review/publish pipeline with reversible links | Re-running import is idempotent; branches linked, not merged; tests incl. real D1 |
| 3.2 | Benchmark database + generator + harness; report at 100k–10M | Report with p50/p95, rows read, cost; P3-D2 decided |
| 3.3 | SearchService + customer search UI (local) + record panel | Filters and counts correct against test fixtures; accessibility checks |
| 3.4 | Reveals wired to credits and privacy | Race and refusal tests (2.6a patterns) |
| 3.5 | Lists and bulk actions | Dedupe, suppression shown as removed |
| 3.6 | Exports with manifests/fingerprints, limits, expiring links | No altered values; suppression applied at generation |
| 3.7 | B2B on the same model; admin record management | Merge/unmerge, provenance view |
| Launch | Publication of real data | L1, L3, C-09 resolved; your approval |

## 11a. Phase 2.6 remaining sub-phases (practical scope)
| Sub-phase | Scope | Not included |
|---|---|---|
| 2.6b Requests | A request becomes "completed" only when its suppression is acknowledged (durable in the database **and** the R2 journal); `not_durable` keeps it open for retry. Request types (access, removal, correction, objection, restriction, withdraw consent); email code verification, plus manual verification by an admin on risk; statuses; per-regime deadlines (30 days provisional) with reminders before and escalation at overdue; extensions only with a documented reason and only where the regime allows; decision with legal basis; completion applies suppression | SMS, ID documents by default |
| 2.6c Public Privacy Center | Public pages and forms (no account), Turnstile, contact address from settings (hello@uaegtm.com), request tracking link, DRAFT policy pages not linked as final | Arabic pages until professionally translated |
| 2.6d Admin Privacy & Compliance | Request queue and timeline, suppression list (apply/lift with re-authentication), L9 roles (Super Admin, Privacy & Compliance, Support, Data Ops, Auditor) enforced server-side, audit views | Two-person approval (until a second admin exists) |
| 2.6e Notifications & retention | Privacy emails (from send.uaegtm.com, Reply-To contact address) with delivery status; retention settings (provisional periods), legal holds, nightly cleanup with deletion logs; downstream notices to workspace owners that exported a removed record (record reference only, history and delivery status kept) | Any claim that downloaded files are deleted |
| 2.6f Hardening | Security review, integrity tests on real D1, accessibility, e2e of the full request flow, readiness checks | — |


## 12. Phase 3.0 results (staging, 2026-12-14)
**Built**
- **Reference data (core DB, migration `0013_reference_data.sql`):** `reference_sources`, `geo_places` (city / district / area / neighbourhood / free zone, inside one of the 7 emirates, optional parent, English + Arabic names, official code, coordinates only from a source), `geo_aliases`, `taxonomy_nodes` (industries → categories to any depth; merged nodes kept), `category_mappings` (source term → category or ignored), `source_field_classes` (privacy and licence class per source column), `review_items`, `dataset_checks`.
- **Seeded:** the 15 industries the founder listed, 8 Fitness and wellness categories and 24 source-term mappings, all built from terms that actually occur in the Fitness Centers file. Terms outside fitness (Medical Center, Education center, Business center, Medical certificate service, Children's camp) are deliberately **not** mapped. **No places are seeded**: only the 7 emirates exist until a licensed list is imported (see limitations).
- **Admin → Data management:** Data overview, Data profiling (list + per dataset), Review queue, Industries & categories, Geographic management (places, aliases, CSV import of official lists with source and licence). Field mapping (renamed from Column mapping) gains template detail pages with normalisation rules, required-field rules and version history.
- **Dataset checks (`src/lib/datamgmt/review.ts`):** every staged record is matched to a place (whole value, then each part of compound values like "Al Souq Al Kabeer - Al Fahidi", within its emirate, English/Arabic/aliases) and to a category, or put in the review queue. Dataset-level items: damaged columns, invalid formats, possibly personal columns, licence-uncertain columns. Branch/duplicate candidates are signals only (shared domain, shared phone, same name in same area), never merged; the shared value is never stored or hashed.
- **Privacy hardening found on the way:** staged-record views, the staged-record CSV export, the validation preview and the import error report showed raw phones and emails. They now show masked values (`•••• ••67`, `•••@•••.ae`) while L3 is open.

**Results on the real UAE Fitness Centers file** (the same pipeline run locally, read-only, aggregates only):

| Check | Result |
|---|---|
| Records | 34 (from 4,107 lines) |
| Emirate | 34/34 Dubai |
| Places | 0/34 matched, 34 in review: no licensed place list imported yet. 10 distinct area values (one in Arabic); 4 are compound values that match on a part once places exist |
| Categories | 32/34 mapped; 2 in review (primary "Medical Center", "Education center") |
| Unmapped source terms | 5 (Business center, Children's camp, Education center, Medical Center, Medical certificate service) |
| Damaged columns | International Phone 30, Phone (Website 1) 8, Phone (Website 2) 4, CID 34, Owner ID 34 |
| Branch candidates | 3 groups (2 by shared website domain: 3 and 2 records; 1 by shared phone: 2 records) |
| Duplicate candidates | 0 |
| Possibly personal columns | 11 (Phone, International Phone, Phone URI, Email 1, Email 2, All Emails, the 2 website phone columns, WhatsApp, Owner Name, Owner ID) |
| Licence | 25 Google-sourced columns flagged for C-09, plus 1 item covering the other 53 filled columns (source usage permission not approved yet) |

On staging, open Admin → Data overview → Run checks on "UAE Fitness Centers & Gyms Database" to produce the same queue there.

**Known limitations**
- Places: needs an official list. Recommended first: Dubai Municipality communities from Dubai Pulse (open data; the publisher requires the source to be cited). The founder downloads the CSV and imports it on Geographic management (no network access from our build tools). Other emirates need their own sources (P3-D10).
- Category taxonomy outside fitness is industry-level only until real data from those industries arrives.
- Normalisation rules are shown per field type but not yet editable; mapping templates are still saved from an import's mapping step.
- Review queue lists up to 500 items per filter; checks run in one request (fine for tens of thousands of staged records; Phase 3.1 moves large datasets to the Workflow).
- The privacy/licence column classes are suggestions until confirmed on Data profiling.

**Infrastructure cost change:** none. No new services or databases; a few small tables in the core DB.

## 13. Phase 3.1 schema (approved, P3-D9; built as migrations identity/0001 and local/0002; details and consistency rules in ADR-0009)
**Global identity (amendment 4.2).** One new D1 database, `uaegtm-identity-db` (EU), holds what must be the same across products:

| Table | Holds |
|---|---|
| `organizations` | Global organisation id, name/name_ar/name_normalized, domain, type (independent / chain / franchise / unknown), licence fields when a source has them |
| `people` | Global person id, names (en/ar/normalized) |
| `contact_points` | Global id; kind (email / phone / whatsapp); `dedup_key` = HMAC with a **separate** dedup key (not the suppression key); `value_enc` = AES-GCM ciphertext (unique nonce, key version, P3-D3); line type; format status; **verification status + verified_at from real checks only** |
| `contact_links` | contact point ↔ organisation / location / person, role (main, branch, website-found), source record, valid_from/to |
| `org_relationships`, `person_roles` | Branch / franchise / parent and roles, dated (ownership changes never overwrite) |
| `entity_links`, `match_candidates` | Reversible merges; candidate pairs with signals and confidence; uncertain ones go to the review queue (amendment 4.3) |

The **local** database keeps product records that point at global ids: `locations` (organization_id, area_id, address, coordinates, status), `location_categories`, `opening_hours`, `social_profiles`, `attributes`, `external_ids`, `source_records` (raw row; personal columns encrypted; `retain_until`), `field_provenance` (field → source record, licence class), and `search_locations` (denormalised, no contact values). B2B (3.7) does the same with companies/people.

**Why this keeps products consistent**
- **Unlocks across products:** contact reveals unlock the *contact point*, using the existing `unlocks` table with `product = 'global'`, `record_type = 'contact_point'`. A number revealed in Local Business is already unlocked when the same number appears on a B2B company: no double charge, one unlock history.
- **Suppression across products:** the suppression service already works on identifiers (email/phone/LinkedIn HMAC) and record references; references become global ids, so one removal applies everywhere.
- **Corrections and verification:** stored once on the global contact point / organisation, visible in every product.
- **Cross-product duplicates:** matching runs against the identity database, so the same gym chain isn't created twice by two products.

**Retention (amendment 4.1):** `retention_policies` (category → period, action delete / anonymise, legal hold flag) for original files, staged records, raw source JSON, normalised records, rejected rows, import logs, export manifests, export files, backups; a nightly job applies them and writes deletion logs (shared with 2.6e).

**Decisions for 3.1**
- **P3-D9** Separate identity database (recommended) vs. global tables in the core DB (simpler, but the core DB grows with millions of contacts).
- **P3-D10** First official place lists: Dubai Municipality communities (Dubai Pulse) now; sources for the other emirates as you find them (I can research candidates).
- **P3-D11** Confirm the 8 seeded fitness categories and the 5 terms left for review.
