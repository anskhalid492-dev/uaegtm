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

## 2. Tables (B2B database, migration b2b/0002)
### `companies`
`id`, `name`, `name_normalized` (suffixes stripped for matching only), `legal_name` (the "Company Name for Emails" when it differs), `domain` (normalised, unique when present), `linkedin_slug` (from `/company/…`, unique when present), `website`, `industry_code` (taxonomy node), `employees` (integer as given) + `size_band`, `annual_revenue` (integer, currency unknown → shown as "as reported"), `hq_country`, `hq_emirate`, `hq_place_id` (only for UAE HQs), `hq_address`, `socials` (compact), `keywords` and `technologies` (compact text lists, see B), `organization_id` (null unless linked), origin source key + record key, `record_hash` (128-bit), `publish_status`, `version`, timestamps.
Indexes: unique `domain`, unique `linkedin_slug`, `(name_normalized)` for matching.

### `contacts`
`id`, `first_name`, `last_name`, `name_normalized`, `linkedin_slug` (from `/in/…`, unique when present), `company_id` (current), `title` (as given), `title_normalized`, `seniority`, `function`, `department` (each a code **plus how it was derived**: `source` or `rule`, so inferred values are never presented as facts), `country`, `emirate`, `place_id` (person location when given), `email_status_source` (e.g. "Verified" as the source reported it; never our verification), origin source key + record key, `record_hash`, `publish_status`, `version`, timestamps.
Indexes: unique `(origin source, record key)`, unique `linkedin_slug`, `(company_id)` for "contacts at this company".

### `employment_history`
Rows only when a later source export shows a **different** company or title for the same person: `contact_id`, `company_id`, `title`, `valid_from` / `valid_to` (export dates: "seen from / until", not hire dates), source. Empty at first import (the files have one current role).

### Provenance, corrections, search
- `contact_provenance` / `company_provenance`: one compact row per record and source; per-field detail in private R2 (as for local businesses).
- `corrections`: admin corrections per entity and field (win over sources, survive re-imports).
- Search: `search_contacts`, `search_companies` and one name-ordered keyword table each, same bounded design and counts as Local Business search. Filters: seniority, function, department, industry, company size, emirate/country, has email/phone/LinkedIn.

### Contact points (identity database, existing tables)
Work email → `contact_points` (kind email) linked to the contact. Company phone → contact point linked to the **company** (not to every employee). Email status from the source is kept as a source claim on the contact; our own verification (Phase 3, provider) is separate.

**Decision for approval (B):** keywords (~8 per company) and technologies (~26 per company) are stored as compact lists on the company row and shown on the profile, but **not filterable in v1**. A technology filter later adds a small table of ≈ 0.5 KB per company.

## 3. Matching rules (never merge on a name alone)
- Company: domain → company LinkedIn slug → (normalised name **and** same country) as a *review* candidate only.
- Contact: same source + record key (re-import) → LinkedIn slug → work email; anything weaker is a review group, never an automatic merge.
- A re-export with more columns updates the same records (unchanged ones skipped by fingerprint).

## 4. Storage estimate (Projection; to be measured on synthetic data shaped like the profile)
Built from measured sizes of the equivalent local-business tables (ADR-0009 §10).
| Part | Per contact | Per company |
|---|---|---|
| Row + its indexes | ≈ 450 B | ≈ 700 B (incl. keywords/technologies ≈ 350 B) |
| Contact points (email; company phone) | ≈ 430 B | ≈ 300 B |
| Provenance (D1 part) | ≈ 260 B | ≈ 260 B |
| Search row + keywords + filter indexes | ≈ 600 B | ≈ 450 B |
| **Total** | **≈ 1.7–2.0 KB** | **≈ 1.6–1.9 KB** |

The sample has ≈ 1 company per contact (large multinationals with one UAE contact each), so **≈ 3.3–3.9 KB per B2B row** while companies don't repeat; less as contacts per company grow. For the current 200k B2B rows: **≈ 0.65–0.8 GB**. Together with 400k local businesses (≈ 1.14 GB): **≈ 1.8–1.9 GB** for 600k records (within 3 GB). Measured numbers replace these before the B2B pipeline is accepted.

## 5. What this deliberately leaves out
No identity `people` rows (A), no technology filter table (B), no per-employee copy of company phones, no separate seniority/function tables (codes are fixed lists in code and reference data).

## 6. Approved requirements reflected in the design (C-54)
- **Kinds of contact information** (identity `contact_links.role`, owner types `contact` and `company` added): `work_email` (an individual's work address), `generic_email` (role addresses such as info@/sales@, linked to the **company**, never shown as the person's), `direct_phone` (a person's own number, when a source gives one), `switchboard` (company main number, linked to the company), `shared` (one value used by several businesses: a review signal). A company number is never presented as someone's direct phone.
- **Recycled work emails:** an address that later appears on a different person is not merged: the old link gets `valid_to` (the export date it stopped being seen) and both people form a review group.
- **Shared domains, branches, subsidiaries:** a domain can be shared (group domains, hosting); company matching uses domain *and* company LinkedIn slug, and a disagreement makes a review item, never a merge. Branch/subsidiary relations use the existing reviewed `org_relationships`.
- **Value layers:** original value as given (`title`, names, provenance detail in R2), normalised value (`*_normalized`, slugs, domains), derived value with method (`seniority`/`function`/`department` + `*_method` = `source` or `rule`), source-reported verification (`email_status_source`), UAEGTM verification (identity `contact_points.verification_status`).
- **Filters:** contact name, title (keyword index), seniority, function, department, emirate, city (`place_id`), email available, email verification status (source claim or UAEGTM result, labelled), phone available, LinkedIn available; company name, industry, sub-industry (taxonomy child when a source provides it), employee count (range) and size band, annual revenue (range, "as reported"), HQ country/emirate/city, domain, founded year, company type, LinkedIn available. Columns for sub-industry, founded year and company type exist but stay empty for sources that don't provide them; filters appear only for data present. Flags and codes are filtered from the search row (no extra indexes beyond the search design).
- **Keywords and technologies:** a `tags` dictionary (id, kind keyword/technology, normalised name, label) and an integer id list on the company row (`tag_ids`). Structured and normalised; a later filter only needs one `INSERT … SELECT` from the id lists into an index table, no reshaping.
- **Source registration:** ownership "internal team", collection method as declared, `usage_permission` stays pending until approved; publication separately gated.
