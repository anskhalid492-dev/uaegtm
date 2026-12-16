# Phase 3.4 report: reveals, exports and B2B integrity

Status: **Confirmed. Phase 3.4 approved as complete by the founder on 2026-12-16 (C-58)**, after staging verification. Built under C-56 and C-57. Production unchanged: reveals and exports are locked there in code (`PRODUCTION_ACTIVATION_APPROVED = false`), and real-data records are refused until L3.

## 0. Staging verification (founder, 2026-12-16, build `2084c86`)
Reported by the founder on staging, with synthetic data and test prices:
- Switches: with reveals off, the server refused a reveal; after switching on, the controls appeared.
- Price: with the email reveal price disabled, the reveal was refused; after enabling a test price (1 credit), it went through.
- Reveal: bulk reveal from People search; the full email then showed on the person's profile.
- Export: a selection exported to CSV, the file downloaded and opened.
- Re-download: from the Exports page, the same export downloaded again.

Not separately reported: the admin "Recent exports" view, and an interrupted download on staging (both covered by automated tests). One fix came out of the check: after a bulk reveal in search, the message now says the full details are on each profile (`2084c86`).

## 1. What was built
- **B2B integrity:** nightly consistency checks (reconcile, privacy sweep, retention) and batch withdrawal with a reason (audit-logged).
- **Masking on the server:** profiles get a masked value (`s•••@domain`, `+971 4• ••• ••77`) until the workspace has unlocked that contact point; only then the full value.
- **Reveals:** single and bulk, with a preview (selected, on file, already unlocked, new, cost per field, total, balance, after). Charged through the credit service: atomic, idempotent, refused on a price change, suppression re-checked, never charged for unavailable records.
- **Exports:** CSV from a list or a selection, up to 10,000 records, streamed in batches of 250 and never stored. Settlement as approved in C-57 (§3).
- **Admin → Reveals & exports:** switches, limits, usage counts, recent exports (metadata only), settings history.
- **Customer → Exports:** each export with its contents, credits, last download outcome and a free "Download again" until the window ends.

## 2. Where each C-57 safeguard is enforced
| Safeguard | Enforcement | Test |
|---|---|---|
| Minimum ids, owning workspace only, deleted after 7 days | `exports.record_ids` (ids only); download requires the creator + membership (`exports.create`); 15-minute cron sets the list to NULL; downloads past `valid_until` refused (410) | `exports.test.ts`: isolation, expiry |
| Suppression before every batch and every re-download | `batchLines` → `evaluate` per batch of 250 (person, source record and contact value) | suppression between attempts (person and email removals) |
| Records and fields fixed | Download reads the stored list and field names; the request carries neither | repeated downloads are byte-identical |
| Partial download stays interrupted | `completed` only after the last row and close; cancel → `interrupted`; error → `failed`; expired lease → `interrupted` (cron) | interrupted download, stopped Worker |
| Free after 7 days for unlocked fields | Unlocks are permanent per workspace; `platform.csv_export` costs 0 | expiry test: new export charged 0 |
| Nothing of the file stored | No writes of content anywhere; logs carry ids and error text only | every table changed by an export checked for values and CSV lines |

## 3. Settlement
Confirming charges for, and permanently unlocks, the new fields together with the export row in one D1 batch (with the privacy guard). Anything failing before that commit charges nothing. Downloads never charge. A download marked `completed` means the server sent the last byte, not that the browser saved the file. Refunds use the existing admin tool.

## 4. Security review (self-review, 2026-12-16)
- **Access:** every action checks session, launch controls, membership and permission on the server; another workspace or another member gets "not found" (no enumeration of export ids). Private lists stay private.
- **Requests:** state changes are same-origin POSTs with idempotency keys; downloads from another site are refused (`Sec-Fetch-Site: cross-site` → 403).
- **Responses:** `text/csv; charset=utf-8`, `attachment`, `no-store, private`, `nosniff`, plus the global security headers.
- **CSV:** RFC 4180 quoting; cells that a spreadsheet could run as formulas are prefixed with `'` (incl. full-width variants); control characters removed. Exception: phone numbers that are only `+` and digits stay as they are (they can't hold a formula).
- **Switches:** off by default; turning a switch off stops reveals immediately and stops a running download at its next batch.
- **Not covered by this review:** an external penetration test.

## 5. Measurements
See [proposal §9.7](phase-3.4-proposal.md). At 10,000 records: about 1M rows read and 15k written per export, preview 3.4 s, confirm 5.3 s, download 7.9 s on the local D1 engine.

## 6. Known limits (honest list)
- **Daily and per-minute export limits** are checked just before the charge, not inside it: simultaneous confirmations can exceed a limit by the number sent at the same moment. Download concurrency, by contrast, is exact (database-enforced).
- **A download slot is a 60-second lease** renewed with every batch; a browser that stops reading for over a minute frees its slot while still connected.
- **Excel (.xlsx) is not built.** The CSV opens directly in Excel (UTF-8 with a byte-order mark, so Arabic names display). A streamed .xlsx needs a streaming zip writer; it can be proposed separately.
- **Staging at 10,000 records is not measured yet.** Staging has 10,000 synthetic people, but building a 10,000-record list through the interface means adding them page by page.
- **Leaked files can't be traced** to an export without stored files or markers (by decision); only the record set can be compared with `exports.record_ids` within its 7 days.
