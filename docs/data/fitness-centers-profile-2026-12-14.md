# UAE Fitness Centers: audit, profile and field mapping (2026-12-14)

Status: **factual record** (audit + profile) and **Proposed** (mapping). Produced read-only with code over the original file. Aggregate statistics only: no names, emails, phones, owner names or other values are reproduced. Nothing was modified, moved, enriched or sent to any third party.

## 1. Audit: where the database is
| Item | Finding |
|---|---|
| Original filename | `UAE_fitness_centers.csv` (uploaded to the Import Center as `UAE fitness centers.csv`) |
| Copies | (1) the original attachment in this workspace, unchanged (read-only; profiled here); (2) staging R2 `uaegtm-staging-files` at `imports/<job>/<file>/original.csv`, stored unchanged by the Import Center; (3) staged rows in staging `uaegtm-staging-local-db` → `staged_records`, if the import run finished |
| Import job | Staging job id starting `c2bbcd33` (from its error report). Date: the error report was downloaded on 2026-12-12; the job's own timestamps are in staging and I couldn't read them (staging admin is behind Cloudflare Access and the browser link to your computer was offline). Please open staging Admin → Import center → that job and tell me its status, dates and row counts, or I'll read them when the browser link is back |
| Size | 405,429 bytes, UTF-8 without BOM, 4,108 lines, **34 data rows** (the other 4,073 lines are empty rows left by Excel) |
| Columns | 83 |
| Tables involved | core: `data_sources`, `import_jobs`, `import_files`, `import_job_events`, `mapping_templates`; local: `staged_records`, `import_checkpoints`, `job_value_counts`, `job_keys` |
| Import validation errors | 30, all **warnings** (nothing rejected): "Number damaged by Excel (scientific notation)" in *International Phone* |
| Field mapping used | The Import Center's automatic mapping (38 catalogue fields: name, categories, description, status, claimed, rating, reviews, hours, Place ID, CID, KGMID, listing URL, phones, emails, website, domain, 7 social links, address parts, coordinates). The other 45 columns were kept unchanged as "extra" fields on each staged row |
| Normalised? | Partly. Staged rows hold cleaned values (trimmed, E.164 phones, lower-case emails, parsed numbers), keyed by Place ID (`place:<id>`). Not deduplicated across sources, not linked to an emirate/area, not published |
| Duplicates | None by Place ID, name or address. Shared values that indicate branches of one business: 1 website shared by 3 rows; 2 domains shared by 5 rows; 1 phone shared by 2 rows |
| Suppression checks | Yes: the import checked phones/emails against the suppression list of the time (old `suppressions` table). Expected 0 matches, because that list had no entries; the job's report says how many |
| Published / customer-visible | **No.** Staged records can't be searched or exported |

## 2. Processing scope (L3)
This file is a list of **businesses**. Most columns are business data: names, categories, addresses, coordinates, websites, business social pages, listing data. Some columns **can contain personal data**:
- *Owner Name*: 31 of 34 values contain business words (gym, fitness, club…); 3 may be a person's name.
- *Phone*: 29 of 34 are mobile numbers. A mobile number on a gym's listing may belong to its owner or a trainer.
- *Email 1/2, All Emails*: 1 of 10 is a free-mail address (could be personal).
- *WhatsApp*: 7 links that carry phone numbers.
- *Owner ID*: a Google account identifier.

For these fields I computed **counts only** (present / format-valid / type). That matches what the Import Center already did on staging. I didn't read, list or analyse values beyond that, and they're flagged for the legal review (O-10/L3). Whether even aggregate profiling of these fields is permitted is a legal question I can't settle. **Please confirm with counsel before I do anything more with them.**

**Source-licence flag (C-09, still open):** Place ID, CID, KGMID, listing URLs, Google photo URLs, ratings, reviews, hours and Google category IDs show the data was extracted from Google Maps / Business Profiles. Google's terms restrict storing and redistributing that content (place IDs excepted). Publishing depends on resolving this, separately from L3.

## 3. Profile (34 records)
**Unique businesses:** 34 listings, all different by Place ID. At least 2 brands have several branches (shared website/domain), so 34 locations probably belong to about 31 organisations (to confirm in review). **Unique individual contacts:** none; the file has no person-level contact columns (owner names aside).

**Geography:** emirate (from *State*) = Dubai for all 34. Country AE 34/34. *City* and *Zip* empty in all 34 rows. *Municipality* isn't a municipality: it holds landmark text ("opposite … Hotel - Dubai") or just "United Arab Emirates" (13/34). Neighbourhood is filled 34/34 with 10 distinct values, one written in Arabic:

| Neighbourhood (as written) | Records |
|---|---|
| Al Souq Al Kabeer - Al Fahidi | 11 |
| Mankhool | 5 |
| Al Raffa | 4 |
| Al Karama | 4 |
| Bur Dubai | 2 |
| Oud Metha | 2 |
| Al Hamriya | 2 |
| Umm Hurair First - Umm Hurair 1 | 2 |
| Al Souq Al Kabeer | 1 |
| بر دبي (Bur Dubai, in Arabic) | 1 |

Coordinates: 34/34 valid and inside the UAE. They span about 2.5 km × 3 km in Bur Dubai/Karama, so the file covers **one small area of one emirate**. There is no data for Abu Dhabi, Sharjah, Ajman, RAK, Fujairah or UAQ.

**Categories:** primary = Gym 26, Fitness center 6, Medical Center 1, Education center 1 (the last two look mis-categorised; review). Second category filled 13/34. *All Categories* is a "|"-separated list with 15 distinct combinations, covering sub-types such as Boxing gym, Yoga studio, Personal trainer, Swimming pool and Weight loss service.

**Business information:** claimed 34/34, status OPERATIONAL 34/34, rating 4.0–5.0 (median 4.8), reviews 1–10,159 (median 160). Hours: all 34 have them; 7 are open 24 hours. Times use a narrow no-break space (U+202F) before AM/PM.

**Contact availability (presence and format only; nothing is "verified"):**

| Field | Present | Format check |
|---|---|---|
| Phone | 34 (100%) | 29 UAE mobile, 4 UAE landline, 1 toll-free/600, all well-formed (`+971 …`) |
| International Phone | 34 | **30 damaged** (Excel scientific notation; digits lost for good), 4 fine. Use *Phone* instead |
| Phone URI | 34 | same 34 numbers as *Phone*, intact |
| Phones found on website (1/2) | 12 / 12 | 12 damaged by Excel; the rest are mixed formats that need parsing |
| Website / Clean URL / Domain | 21 (62%) | all valid URLs |
| Email 1 | 10 (29%) | 10/10 well-formed; 4 on the business's own domain, 1 free-mail |
| Email 2 | 4 | well-formed |
| All Emails | 10 | 4 cells hold two addresses; the separator varies, so split it before validating |
| WhatsApp | 7 | 7 links in 4 different formats (wa.me, api.whatsapp.com, some without a number) |
| Facebook / Instagram / LinkedIn / X / YouTube / TikTok / Pinterest / Snapchat | 7 / 10 / 4 / 4 / 3 / 5 / 1 / 1 | all valid URLs on the right domain; all 4 LinkedIn links are company pages |
| Telegram, Skype, Facebook Pixel | 0 | empty columns |
| GTM container | 8 | tracking-tag signal |

A well-formed email or phone means only that it **looks** right. None of these values has been verified by UAEGTM, so none may be labelled "verified".

**Naming:** 8 names are all upper-case; 2 contain a legal suffix; 6 contain branch-style separators (" - ", "|"); none is in Arabic.

**Identifiers:** Place ID 34/34, in valid format and unique. CID and Owner ID are damaged by Excel in all 34 rows (unrecoverable from this file). KGMID and Feature ID are intact.

**Storage:** the raw file averages 1.8 KB per row. As an estimate (to be replaced by the 3.2 measurement), a normalised record with its contacts, categories, provenance and search row takes about 3–4 KB, so 1 million locations ≈ 3–4 GB in one D1 database (limit 10 GB).

## 4. Data quality summary
| Area | Completeness | Issues |
|---|---|---|
| Overall | 83 columns; 52 are 100% filled, 5 are empty (City, Zip, Telegram, Skype, Facebook Pixel ID) | 3 columns damaged by Excel (CID, Owner ID, International Phone) |
| Business info | Name, category, status, rating, hours 100% | 2 likely wrong categories; upper-case names |
| Contact info | Phone 100%, website 62%, email 29% | 30/34 international numbers lost; website phones damaged; mixed WhatsApp formats |
| Geography | Emirate, neighbourhood, coordinates 100%; city and postcode 0% | "Municipality" holds landmark text; one Arabic area name; 10 spellings for 9 areas |
| Social | Instagram 29%, Facebook 21%, TikTok 15% | none broken |
| Duplicates | 0 exact duplicates | 3 shared website/domain/phone groups = probable branches; need a brand/organisation link, not merging |
| Manual review | 2 category outliers; 3 owner names that may be people; the 3 branch groups | — |
| Suppression checks | Needed before publishing: the 29 mobile numbers and 10 emails | — |

**Priorities before any customer sees this data:**
1. Resolve C-09 (Google content licence) and L3 (legal basis). Both block publication.
2. Get the full-size export, read as text and never opened in Excel, so CID, Owner ID and international phones survive.
3. Map areas to the geography reference (areas plus aliases, including Arabic). Derive the emirate from coordinates or area when *State* is missing.
4. Link branches to a brand/organisation, using domain and phone as signals with admin review.
5. Fix category outliers through a source-category → UAEGTM-category mapping table.
6. Parse hours into structured opening times (handling U+202F) and split multi-value email cells.
7. Profile at least one full-size file from another industry, so the model is checked against more than one dataset.

## 5. Field mapping (all 83 columns)
Entity key: **Org** = organisation/brand, **Loc** = business location, **CP** = contact point (phone/email/WhatsApp), **Soc** = social profile, **Cat** = category link, **Ext** = external identifier, **Src** = source record only (kept raw, not modelled), **Sig** = derived signal. "Reveal" = masked until unlocked with credits. ⚠G = Google content (C-09). ⚠P = possibly personal (L3).

| Original column | Proposed field | Entity | Type | Filled | Normalisation | Search | Filter | Reveal |
|---|---|---|---|---|---|---|---|---|
| Name | `locations.name`, `name_normalized` | Loc (+Org name) | text | 100% | trim, collapse spaces, title-case if all caps (keep original), strip suffix for matching only | ✓ | — | — |
| Full Address | `locations.address_full` | Loc | text | 100% | keep as written; Arabic kept | ✓ | — | — |
| Street Address | `locations.street` | Loc | text | 100% | trim | — | — | — |
| Neighborhood | `locations.area_id` (+ raw) | Loc | ref | 100% | map to `areas` via alias table (incl. Arabic); unknown → review queue | — | ✓ | — |
| City | `locations.city_id` | Loc | ref | 0% | derive from area/coordinates; never invent | — | (later) | — |
| Zip | `locations.postal_code` | Loc | text | 0% | UAE mostly uses PO boxes; keep if present | — | — | — |
| Municipality | raw only | Src | text | 100% | contains landmarks, not a municipality; keep raw as landmark hint | — | — | — |
| State | `locations.emirate` | Loc | enum | 100% | map to 7-emirate enum; cross-check with coordinates | — | ✓ | — |
| Country | `locations.country` | Loc | ISO-2 | 100% | must be AE | — | — | — |
| Phone | `contact_points` (phone, E.164) | CP | phone | 100% | libphonenumber → E.164; type mobile/landline/toll-free; shared flag | — | has-phone ✓ | ✓ ⚠P (mobiles) |
| Phone Type | `contact_points.line_type` | CP | enum | 100% | recompute from number; keep source value | — | ✓ | — |
| Is Mobile | (derived) | CP | bool | 100% | from line type | — | — | — |
| Phone Country | (derived) | CP | ISO-2 | 100% | from number | — | — | — |
| International Phone | raw only | Src | text | 100% (30 damaged) | **ignore when sci-notation**; Phone is authoritative | — | — | — |
| Phone URI | raw only | Src | text | 100% | duplicate of Phone | — | — | — |
| Website | `locations.website` / `organizations.website` | Org/Loc | url | 62% | normalise scheme/host; keep path | ✓ | has-website ✓ | — |
| Clean Website URL | raw only | Src | url | 62% | duplicate | — | — | — |
| Domain | `organizations.domain` | Org | host | 62% | lower-case, strip www; branch-grouping signal | ✓ | — | — |
| Email 1 | `contact_points` (email) | CP | email | 29% | lower-case, format check (status "format-valid", never "verified") | — | has-email ✓ | ✓ ⚠P |
| Email 2 | `contact_points` (email) | CP | email | 12% | same | — | — | ✓ ⚠P |
| All Emails | `contact_points` (split) | CP | list | 29% | split on any separator, dedupe with Email 1/2 | — | — | ✓ ⚠P |
| Phone (Website 1) | `contact_points` (source: website) | CP | phone | 35% | parse; drop sci-notation values | — | — | ✓ |
| Phone (Website 2) | `contact_points` (source: website) | CP | phone | 35% | same | — | — | ✓ |
| About Page | `locations.links.about` | Loc | url | 32% | validate | — | — | — |
| Contact Page | `locations.links.contact` | Loc | url | 38% | validate | — | — | — |
| Team Page | `locations.links.team` | Loc | url | 12% | validate | — | — | — |
| Facebook | `social_profiles` (facebook) | Soc | url | 21% | canonical URL, handle extracted | — | has-social ✓ | — |
| Instagram | `social_profiles` (instagram) | Soc | url | 29% | same | — | ✓ | — |
| LinkedIn | `social_profiles` (linkedin, company) | Soc | url | 12% | same; company vs person page | — | ✓ | — |
| Twitter | `social_profiles` (x) | Soc | url | 12% | twitter.com → x.com | — | ✓ | — |
| YouTube | `social_profiles` (youtube) | Soc | url | 9% | same | — | ✓ | — |
| TikTok | `social_profiles` (tiktok) | Soc | url | 15% | same | — | ✓ | — |
| Pinterest | `social_profiles` (pinterest) | Soc | url | 3% | same | — | — | — |
| WhatsApp | `contact_points` (whatsapp) | CP | phone | 21% | extract number from wa.me/api links; links without a number → drop | — | has-WhatsApp ✓ | ✓ ⚠P |
| Telegram | `social_profiles` | Soc | url | 0% | — | — | — | — |
| Skype | (not modelled) | — | — | 0% | — | — | — | — |
| Snapchat | `social_profiles` | Soc | url | 3% | same | — | — | — |
| Meta Description | `locations.description` | Loc | text | 38% | trim; website-derived | ✓ | — | — |
| Meta Keywords | raw only | Src | text | 6% | — | — | — | — |
| Facebook Pixel ID | `signals` (pixel) | Sig | text | 0% | presence only | — | (Opportunity Finder) | — |
| GTM Container ID | `signals` (gtm) | Sig | text | 24% | presence only | — | (Opportunity Finder) | — |
| Has Email | (derived) | — | bool | 29% | recompute; source flag unreliable (empty ≠ No) | — | — | — |
| Category | `location_categories` (primary) | Cat | ref | 100% | via `category_mappings` (source term → UAEGTM category) | ✓ | ✓ | — |
| Second Category | `location_categories` | Cat | ref | 38% | same | — | ✓ | — |
| All Categories | `location_categories` | Cat | list | 100% | split on "\|", map each | ✓ | ✓ | — |
| Google Category IDs | `external_ids` / mapping key | Ext ⚠G | list | 100% | keep for mapping only | — | — | — |
| Claimed | `locations.listing_claimed` | Loc ⚠G | bool | 100% | — | — | ✓ (if licensed) | — |
| Average Rating | `locations.rating` | Loc ⚠G | decimal | 100% | 0–5 | — | range ✓ (if licensed) | — |
| Reviews Count | `locations.reviews_count` | Loc ⚠G | int | 100% | — | — | range ✓ (if licensed) | — |
| Review URL | raw only | Src ⚠G | url | 100% | — | — | — | — |
| Business Status | `locations.status` | Loc | enum | 100% | operational/temporarily/permanently closed | — | ✓ | — |
| Open Now | (not stored) | — | bool | 100% | point-in-time; meaningless later | — | — | — |
| Hours | `opening_hours` (7 rows) | Loc ⚠G | struct | 100% | parse per day, handle U+202F, 24h | — | open-24h ✓ | — |
| Monday–Sunday | `opening_hours` | Loc ⚠G | struct | 100% | same | — | — | — |
| Latitude, Longitude | `locations.lat`, `lng` | Loc | decimal | 100% | range check; inside UAE | — | (map/radius later) | — |
| Coordinates | raw only | Src | text | 100% | duplicate | — | — | — |
| Timezone | (constant) | — | — | 100% | always Asia/Dubai | — | — | — |
| Place ID | `external_ids` (google_place_id) | Ext | text | 100% | primary dedup key for this source | — | — | — |
| GMB URL | `external_ids` / raw | Ext ⚠G | url | 100% | — | — | — | — |
| CID | `external_ids` (google_cid) | Ext | text | 100% (all damaged) | **drop damaged values**; re-export as text | — | — | — |
| KGMID, Google Feature ID | `external_ids` | Ext | text | 100% | — | — | — | — |
| Google Knowledge URL | raw only | Src ⚠G | url | 100% | — | — | — | — |
| Logo URL, Main Photo URL, Photos Page URL | raw only | Src ⚠G | url | 100% | Google-hosted images: don't display without licence | — | — | — |
| Owner Name | raw only, flagged | Src ⚠P | text | 100% | not modelled until L3; 3 may be people | — | — | — |
| Owner ID | raw only | Src ⚠P | text | 100% (all damaged) | unusable | — | — | — |
| Favicon URL | `organizations.favicon_url` | Org | url | 62% | website-hosted | — | — | — |
| Result Type, Language, Locale | raw only | Src | text | 100% | constant values | — | — | — |
| Has Website / Has Phone / Has Hours / Has Reviews | (derived) | — | bool | 100% | recompute from data | — | — | — |

**Available now vs future:** every field above exists in this file. Fields the platform will need but this file doesn't have: legal name, trade licence and issuing authority, jurisdiction/free zone, employee size, founding year, people (names, titles), email/phone **verification** results, last-verified date, Arabic names.
