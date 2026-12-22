# B2B schema: professional contacts and companies (Phase 3.3)

Status: **Confirmed** (C-54, 2026-12-16) with the founder's requirements; §6 records them in the design.
Based on the measured sample profile ([b2b-sample-2026-12-16.md](../data/profiles/b2b-sample-2026-12-16.md)): one flat row per person with the company repeated; keys = person LinkedIn URL + work email, company domain + company LinkedIn URL; person location = country; company location = headquarters (often abroad); company switchboard phone only; no personal phones, no seniority, no job history.

## 1. Three entities, linked without duplication
| Entity | Lives in | Id | Notes |
|---|---|---|---|
| **Professional contact** | `B2B_DB.contacts` | `ct_…` (derived from source + record key; stable) | One row per person. Current company and title on the row. |
| **B2B company** | `B2B_DB.companies` | `co_…` (derived from the company's domain, or LinkedIn slug if no domain; stable) | One row per company, however many contacts: 100 employees = 1 company + 100 contacts. |
| **Local business** | `LOCAL_DB.locations` | `loc_…` (unchanged) | Unchanged. |
| Shared contact points (emails, company phones) | `IDENTITY_DB.contact_points` + `contact_links` | `cp_…` | As today: one value = one contact point, linked to every owner across products (unlocks charged once, suppression applies everywhere). |
| Organisation | `IDENTITY_DB.organizations` | `org_…` | **On demand only** (ADR-0009 §10): when a company is linked to a local business (e.g. a company and its UAE branch/outlet), both point at one organisation. |

**Decision for approval (A):** no `people` row in the identity database for a B2B contact. Professional contacts exist in one product only, so their own row *is* their identity; contact points still link to them (`owner_ref = 'b2b:ct_…'`). If a second product ever needs the same person (Creator), an identity person is created on demand, exactly like organisations. Saves ≈ 350 B and 3 writes per contact; same matching, suppression and audit.

## 2. Tables (B2B database, migration b2b/0002, as built)
### `companies`
`id`, `name` (as given), `name_normalized` (suffixes stripped, matching only), `alt_name` (another name the source gives, e.g. "Company Name for Emails", only when it really differs), `domain` and `linkedin_slug` (both **not unique**: group companies and subsidiaries share domains; a disagreement is a review group), `website`, `industry` (as given) + `industry_code` (taxonomy node when mapped), `sub_industry_code`, `employees` (as given) + `size_band` (derived), `annual_revenue` (as reported, currency not stated), `founded_year`, `company_type`, `hq_country` (ISO-2), `hq_emirate`, `hq_place_id`, `hq_city`, `hq_address`, `description`, `socials` (compact), `tag_ids` (keyword and technology ids, see B), `organization_id` (only when linked), `record_hash`, `publish_status`, `duplicate_of`, `version`, timestamps.
Indexes: `linkedin_slug`, `domain` (partial), `name_normalized` (matching only). No filter indexes yet: filters come with the search tables.

### `contacts`
`id`, `first_name`, `last_name`, `full_name`, `name_normalized`, `linkedin_slug`, `company_id` (current), `title` (as given) + `title_normalized`, `seniority`, `function`, `department`, each with `*_method` (`source` = the file said so, `rule` = derived; inferred values are never shown as facts), `country`, `emirate`, `place_id`, `city` (as given), `email_status_source` (the source's claim, never our verification), `role_seen_from`, `first_seen_at`, `last_seen_at` (**when our files showed it**, never hire or leave dates), origin source key + record key, `record_hash`, `publish_status`, `duplicate_of`, `version`, timestamps.
Indexes: unique `(origin source, record key)`, `linkedin_slug`, `company_id`, `batch_id`.

### `employment_history`
Written only when a newer file shows a different company or title: `contact_id`, `seen_from`, `seen_until` (dates our files showed the earlier role), `company_id`, `title`, source. An older file imported later never replaces newer values; it only moves `first_seen_at` back.

### `tags`
Keywords and technologies: `id` (small sequential number), `kind`, `name` (normalised), `label` (first spelling). Companies hold the ids; a filter later is one `INSERT … SELECT` from `tag_ids` into an index table. **People search (C-101):** each person's employer technologies are copied at publish into `search_people.tech` as `|id|id|` (b2b migration 0006) and matched exactly by tag name, without an index.

### Provenance and corrections
- `b2b_provenance`: one row per contact and source record, plus one per company from the record that created or filled it; `link_method` (`own`, `linkedin`, `email`); per-field detail (source column + keyed value hash) in private R2.
- `b2b_corrections`: admin corrections per entity and field; they win over every source and survive re-imports.
- Search tables come with the customer features (same bounded design as Local Business search).

### Contact points (identity database)
Migration identity/0008 adds owner types `contact` and `company`, the roles `work_email`, `generic_email`, `direct_phone`, `switchboard`, `shared`, and lets review groups cover contacts and companies (signal `shared_linkedin` added). Role mailboxes (info@, sales@ …) belong to the company; a person's phone equal to the company number is the switchboard, never a direct line; free-mail addresses are personal. A recycled work address ends the earlier holder's link (`valid_to`) and both people form a review group; a job change ends the earlier work address.

## 3. Matching rules (never merge on a name alone)
- Company: same LinkedIn slug + similar name (or same domain) → same company; same domain + no conflicting LinkedIn + similar name → same company; anything else is a new company, and shared domain, LinkedIn slug, name or switchboard become review groups.
- Contact: same source + record key (re-export) → same contact; another source: same LinkedIn profile + similar name, or same work email + similar name when the LinkedIn profiles don't conflict → joined (`link_method`); otherwise a new contact plus a review group.
- Unchanged rows are skipped at import (content hash) and at Normalise (keyed fingerprint): no writes.

## 4. Storage and cost (Measured, 2026-12-16, real D1 engine, 5,000 synthetic contacts shaped like the profile)
Measurements: [b2b-pipeline-5k-2026-12-16.json](../product/benchmarks/b2b-pipeline-5k-2026-12-16.json); test `src/lib/normalize/b2b-cost.d1.test.ts`.
| Part | Measured |
|---|---|
| Contact row + indexes | 754 B per contact |
| Company row + indexes | 804 B per company (1.3 contacts per company in this run) |
| Provenance (D1 part) | 463 B per contact |
| Contact points + links (identity) | 822 B per contact |
| **Total without search tables** | **≈ 2.66 KB per contact** (≈ 2.84 KB if every contact has its own company, as in the sample) |
| Search tables (not built yet) | ≈ 1.2 KB per contact, by analogy with Local Business search (Projection) |
| Staged copy (until publish + reconcile) | ≈ 2.2 KB per row, temporary |

Writes: **17.4 per contact** to normalise (11.6 B2B + 5.8 identity) + 5.2 per row to import; a re-export writes only for changed rows (409 changed rows → 3,489 writes). Projection with search: **≈ 3.9–4.4 KB per B2B contact**, including longer real descriptions. Full projections: [phase-3.3 report](../product/phase-3.3-b2b-pipeline-report.md).

## 5. What this deliberately leaves out
No identity `people` rows (A), no keyword/technology filter table yet (B), no per-employee copy of company phones, no separate seniority/function tables (codes are fixed lists in code: `src/lib/normalize/b2b.ts`, rules listed in Admin → Normalisation rules).

## 6. Approved requirements reflected in the design (C-54)
- **Kinds of contact information** (identity `contact_links.role`, owner types `contact` and `company` added): `work_email` (an individual's work address), `generic_email` (role addresses such as info@/sales@, linked to the **company**, never shown as the person's), `direct_phone` (a person's own number, when a source gives one), `switchboard` (company main number, linked to the company), `shared` (one value used by several businesses: a review signal). A company number is never presented as someone's direct phone.
- **Recycled work emails:** an address that later appears on a different person is not merged: the old link gets `valid_to` (the export date it stopped being seen) and both people form a review group.
- **Shared domains, branches, subsidiaries:** a domain can be shared (group domains, hosting); company matching uses domain *and* company LinkedIn slug, and a disagreement makes a review item, never a merge. Branch/subsidiary relations use the existing reviewed `org_relationships`.
- **Value layers:** original value as given (`title`, names, provenance detail in R2), normalised value (`*_normalized`, slugs, domains), derived value with method (`seniority`/`function`/`department` + `*_method` = `source` or `rule`), source-reported verification (`email_status_source`), UAEGTM verification (identity `contact_points.verification_status`).
- **Filters:** contact name, title (keyword index), seniority, function, department, emirate, city (`place_id`), email available, email verification status (source claim or UAEGTM result, labelled), phone available, LinkedIn available; company name, industry, sub-industry (taxonomy child when a source provides it), employee count (range) and size band, annual revenue (range, "as reported"), HQ country/emirate/city, domain, founded year, company type, LinkedIn available. Columns for sub-industry, founded year and company type exist but stay empty for sources that don't provide them; filters appear only for data present. Flags and codes are filtered from the search row (no extra indexes beyond the search design).
- **Keywords and technologies:** a `tags` dictionary (id, kind keyword/technology, normalised name, label) and an integer id list on the company row (`tag_ids`). Structured and normalised; a later filter only needs one `INSERT … SELECT` from the id lists into an index table, no reshaping.
- **Source registration:** ownership "internal team", collection method as declared, `usage_permission` stays pending until approved; publication separately gated.
