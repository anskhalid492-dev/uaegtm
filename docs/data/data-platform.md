# Data platform

Status: principles **Confirmed** · pipeline design **Draft** (finalized after sample review, O-01).

## Requirements (confirmed)
- Multiple sources per record; flexible column mapping; enrichment; duplicate management; continuous refreshes.
- Only records with appropriate usage permission are published (C-09).
- No fictional production records (C-06).

## Pipeline (draft)
1. **Register source** in [data-sources.md](data-sources.md): collection method, date, usage permission, refresh cadence.
2. **Upload raw** (Excel/CSV) to R2 unchanged: `raw/<source>/<import-id>/<file>`. Record its checksum.
3. **Map columns** (saved per source and reusable on refresh) → **validate** row by row (types, phones to E.164, emirate/free zone enums).
4. **Stage** rows with row-level errors and warnings visible in the Data Import Center.
5. **Normalize** names (Arabic/English, suffix stripping for matching), phones, domains, addresses.
6. **Match & merge** (entity resolution): companies by domain / licence number / name+emirate; local businesses by name+phone+location; people by email/LinkedIn/name+company. Merges are reversible and logged.
7. **Suppression check**, then **publish** to the product database.
8. **Refresh**: re-import a source → diff → update, keeping field-level provenance (`source`, `observed_at`).

Long imports run as Cloudflare Workflows in batches (Worker CPU limits apply), not in the browser.

## Quality
Per record: completeness score, verification status per channel (email/phone), `last_verified_at`. Shown to admins; customer-facing quality labels only when backed by real checks.

## First step (blocked on O-01)
Profile the founder's sample files: columns, inferred types, fill rates, value distributions, duplicate rates, cross-file overlap. Output: a data profile report → schema ADR.
