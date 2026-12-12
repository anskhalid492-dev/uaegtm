# ADR-0003: Import processing (profiling, validation, import)

Status: **Confirmed** (founder, 2026-12-12) · Decision C-32

## Context
Files of up to ~1M rows must be validated, profiled and imported without timeouts, double imports or silently lost data. Final People / Companies / Local schemas must wait for profiling of full real files (CLAUDE.md §7). Records may not be published automatically.

## Decision
- **Engine:** a Cloudflare Workflow (`ImportWorkflow`) per run. Each 1 MiB chunk of the stored CSV is a durable step (5 retries with exponential backoff). Runs resume from the last finished chunk. Workers Paid is required: D1 free accounts allow 100,000 rows written per day and Workflows free steps get 10 ms CPU.
- **Two runs:** *validate* is a dry run: it cleans and checks every row, counts duplicates exactly, and builds the profile, a preview (first 20 cleaned and rejected rows, private R2) and an error report. *Import* writes records with the same rules, only after the admin approves the validation.
- **Exactly-once:** a chunk's writes and its checkpoint are one D1 batch (transaction). The checkpoint only advances from the chunk count the attempt started from; a stale attempt fails a NOT NULL constraint, so D1 rolls back the whole batch.
- **Chunk boundaries:** cut at the last line break, then only complete rows (outside quotes) are used. The next chunk starts at the byte after the last complete row.
- **Where records go:** `staged_records` in a per-product D1 database, keyed by a source-scoped identity (B2B: email → LinkedIn → name + company; Local: Google place ID → CID → phone + name → domain + name → address + name). Re-imports update changed records and skip unchanged ones (content hash). Records are `staged` only.
- **Cleaning:** phones to E.164 with libphonenumber (UAE default; `(212) 555-0100` style read as North American), emails, websites to URL + domain, LinkedIn URLs, emirates (EN/AR/variants → ISO codes), numbers, lists, dates (day first), coordinates. A value that can't be cleaned is left out and listed in the error report; the row is kept. Excel-damaged numbers (scientific notation) are refused, never guessed. Rows are rejected only without an identity.
- **Suppression:** core `suppressions` holds SHA-256 hashes of normalised email / phone / LinkedIn. Matching rows are counted, not imported.

## Viewing imported records
Admin → import → **Records**: every stored column (mapped fields, then extra fields under their original headers), 50 per page, and a CSV download of all records. Admin-only; each download is written to the audit log. CSV cells starting with `=`, `+`, `-` or `@` get a leading apostrophe so spreadsheets never run them as formulas.

## Consequences
- Profile distributions and duplicate counts are exact (scratch tables), at the cost of extra D1 writes during validation.
- Cancelling during or after an import keeps the raw files and the records already staged (they're unpublished). Removing staged records of a cancelled job is a later admin tool.
- Workflows in feature-branch Previews are unverified; staging and production are configured and verified locally.

## Verified (2026-12-12, local Worker with Workflows + Chrome)
Founder's local CSV: 34 records staged; the 30 Excel-damaged phone values were left out and listed. The same file again: 0 new, 34 unchanged, import blocked with a clear message. Founder's B2B workbook: 70 records staged; 3 unusable phone values listed. Unit tests cover chunk boundaries (quotes, CRLF, BOM, Arabic), retries, resume and re-import updates.
