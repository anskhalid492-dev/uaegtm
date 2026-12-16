# Phase 3.4 proposal: reveals and exports, built behind the launch gates, plus B2B data integrity

Status: **Approved with requirements** (founder, 2026-12-16; C-56). §2B is replaced by §9 (no stored export files). §9 settlement policy awaits founder approval (P-17).

## 1. Why this milestone
Phase 3.3 delivered search, profiles and lists, but customers can't yet get a contact value or a file. Those two features are the product's core value and its riskiest code (money, personal data, redistribution). Building and testing them now on synthetic data means that once L3 and pricing are decided, launch is a reviewed switch, not a new project. Every piece stays **disabled for real data and in production** until those approvals.

Also needed before any real B2B data can be published: the B2B side of the nightly integrity checks (reconciliation, privacy sweep, withdraw), which today exist for local businesses only.

## 2. Scope
**A. Reveals (masked preview → quote → confirm → value)**
- Masked previews on profiles: `j•••@example.com`, `+971 4 ••• ••12`, LinkedIn "on file". Masked values are computed on the server, so the full value never reaches the browser before a reveal.
- Reveal one field or several from a profile, and bulk reveal from a list or a selection. Every reveal uses the existing credit flow: quote → confirm → charge. A stale quote fails as `quote_changed`. A field that becomes suppressed before the charge commits is never charged (`privacy_guard`).
- A reveal unlocks the contact point for the whole workspace permanently: the same email is never charged twice in that workspace, across products. It never unlocks anything in another workspace.
- Revealed values show the source's email status as a claim, plus our own verification status (unverified until Phase 4 adds a provider).
- Every reveal is logged with user, time, record and field ids. Never the value itself.

**B. Exports (CSV first, Excel second)**
- Choose a list or selection → choose fields → quote (only fields not already unlocked cost credits) → confirm → background job → file in private R2 (EU) → download through an authenticated app route, never a public link.
- Limits and expiry follow the earlier founder decisions (C-47):
  - up to 10,000 rows per export, configurable;
  - limits per member, per workspace and per day;
  - files deleted after 7 days (a setting).
- Suppression is checked four times: on request, at start, on completion and on download.
- Redistribution detection without fake records (founder, 2026-12-14):
  - an export id and a server-side manifest of what went into each file;
  - a file fingerprint, row order set per export, and download history;
  - an activity monitor in the admin.
- Admin: an exports page with filters, a manifest view and download history.

**C. B2B data integrity (needed before real B2B publishing)**
- Reconciliation for B2B: drafts or published rows without identity rows and the reverse, dangling contact links, company people counts.
- Privacy sweep for B2B: a newly registered suppression hides published people at once (search, profiles, lists, exports).
- Withdraw or unpublish a B2B batch.
- Retention of staged copies after publish, as for local businesses.
- These replace the "B2B reconciliation: not built yet" readiness check.

**D. Kept off, and how that is enforced on the server**
- Reveals and exports refuse to run, both in the API and in the credit service, when any of these holds:
  - the record comes from a real source and L3 isn't recorded as reviewed (`REAL_DATA_PROCESSING_APPROVED`);
  - prices are still the disabled test values (O-03);
  - the environment is production and the founder hasn't switched them on in Launch controls (default: off).
- On staging, synthetic preview data can be revealed and exported with test credits, so the full flow can be checked end to end.

## 3. Not in this milestone
- Real email verification (a paid third-party provider: a separate decision in Phase 4).
- Payments and billing (Phase 4, after O-03).
- Precomputed counts and technology filters (post-launch list).
- Fake or "canary" records in files: these were in the original plan, but you excluded them on 2026-12-14.

## 4. Dependencies
| Needed for | Dependency | Status |
|---|---|---|
| Building and testing everything here | Nothing new | Ready |
| Real data reveals/exports | L3 legal review (O-10) | **Open: launch blocker** |
| Charging real credits | Prices (O-03), then the payment provider (Phase 4) | Open |
| Production | Your approval for the Phase 3 production rollout (identity database, Durable Object rate limiter, search placement) | Not requested yet |
| Excel files | A small Excel writer that runs in the Worker (size-checked; no paid service) | Chosen during the build |

## 5. Testing plan
- **Unit:** masking (no full value in any masked output), quote and confirm, the export manifest and row order, limits, and the four suppression checks.
- **Integrity on the real D1 engine** (`test:d1`):
  - a double click or two tabs charge only once (idempotency);
  - a suppression registered between the quote and the confirm means no charge and no unlock;
  - two workspaces revealing the same contact are each charged once, and neither unlocks the other;
  - export limits hold under concurrent requests;
  - B2B reconcile and sweep run with data present.
- **Browser (`e2e`), synthetic data:**
  - reveal from a profile and bulk reveal from a list;
  - an export of a list, then download through the app route;
  - a direct R2 or object URL is refused;
  - a suppressed person disappears from search, profile, list and a new export.
- **Security review of the download path** (named in the Phase 3 plan):
  - authorization on every request;
  - no guessable file keys;
  - links expire;
  - responses carry `Cache-Control: no-store` and `Content-Disposition`;
  - Server-Timing carries no values.
- **Cost test:** rows written and read per reveal and per 1,000 exported rows, with regression guards.
- **Staging check by you:** a short step-by-step script, one step at a time.

## 6. Cloudflare costs (Workers Paid; checked against current allowances)
| Item | Expected use | Included in Workers Paid | Extra cost |
|---|---|---|---|
| D1 writes | Reveal ≈ 6–10 rows; export ≈ 2 rows per exported record (manifest) plus a few per file | 50M/month | $0 at foreseeable volumes |
| D1 reads | Export ≈ 5–10 per row (records, privacy, unlocks) | 25B/month | $0 |
| R2 storage | 10,000-row CSV ≈ 2–4 MB, deleted after 7 days | 10 GB-month | $0 (≈ 0.1 GB even at 100 exports/week) |
| R2 operations | ~3 Class A + a few Class B per export | 1M A / 10M B per month | $0 |
| Workflows / Queues | 1 workflow per export, ~1 step per 1,000 rows | Included in Workers Paid | $0 |
| Durable Object (rate limiter) | Reveal and export calls count like searches | 1M requests/month | $0 |
| Workers CPU | Excel writing is the heaviest step (≈ 1–3 s CPU per 10,000 rows, estimate to be measured) | 30M CPU-ms/month | $0 |

**No new paid services. Expected additional Cloudflare cost: $0.** The usage guard (C-50) already watches these metrics. The cost test adds per-reveal and per-export numbers before you approve the production rollout.

## 7. Size and order
1. B2B integrity (C) — ~1 day
2. Reveals with masking (A) — ~1.5–2 days
3. Exports (B) — ~2–2.5 days
4. Tests, security review, docs, staging check — ~1 day

**Total ≈ 5.5–6.5 working days.**

## 8. Decisions for you
1. **Approve this scope?** The alternative is to start Phase 4 billing first. My recommendation is this milestone first: billing has nothing to sell until reveals and exports exist, and its prices (O-03) are still open.
2. **Excel at launch, or CSV only first?** I recommend CSV first, with Excel added in the same milestone if the Worker writer passes its size and CPU checks.
3. **Export file expiry: 7 days?** That is the current setting; you can change it later in the admin.

## 9. Final design: on-demand streamed exports and credit settlement (C-56)

**Rule:** UAEGTM never stores a generated export file: not in R2, D1, KV, logs, temporary storage or any outside service. There is no retention period because there is nothing to retain. CSV rows are created in memory, batch by batch, written into the HTTP response and dropped.

### 9.1 Can Cloudflare stream 10,000 records? (checked 2026-12-16, [Workers limits](https://developers.cloudflare.com/workers/platform/limits/))
- **Duration:** Workers Paid has no hard duration limit while the client stays connected.
- **CPU:** 30 s per request by default, raisable to 5 min. Projected for 10,000 records: decrypting ~20,000 values plus CSV formatting ≈ 0.3–1 s CPU. This is measured before acceptance (§9.7); waiting on the database costs no CPU.
- **Memory:** 128 MB per isolate. A batch of 250 records is ≈ 100 KB, and a `ReadableStream` with `pull()` only fetches the next batch when the browser has taken the previous one (backpressure). Memory stays flat whatever the export size.
- **Disconnect:** when the browser disconnects the stream is cancelled; no further batches are read or written.

**Conclusion:** 10,000 records fit within the current plan without storage. If the measurement in §9.7 shows otherwise, I stop and report before changing anything.

### 9.2 Flow
1. **Preview** (`POST /api/app/actions` → `export.preview`), for a list or a selection plus chosen fields. The response shows:
   - records;
   - suppressed or unavailable records (left out);
   - fields already unlocked (free);
   - new fields with their cost per field;
   - the total, the balance, and the balance afterwards;
   - a quote token.
2. **Confirm** (`export.confirm`, with an idempotency key from the page). In one step, the server:
   - checks sign-in, membership, the `exports.create` permission, the feature switches, the limits and the synthetic-only rule;
   - re-checks suppression;
   - re-quotes, refusing with `quote_changed` if the price changed.
   It then commits **one atomic D1 batch**:
   - the credit charge for the new fields (existing ledger `spend`);
   - the workspace unlocks of those fields;
   - the privacy guard (a removal landing in between aborts everything: no charge);
   - the export audit row.
   A double click or a retry with the same key returns the same export, never a second charge.
3. **Download** (`GET /api/app/exports/<id>/download`). The server:
   - checks sign-in, that the export belongs to this workspace and was started by this user, and the per-user concurrency limit;
   - sends `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment`, `Cache-Control: no-store, private` and `X-Content-Type-Options: nosniff`;
   - streams the records in batches of 250, in the export's order. Before **each** batch it re-checks suppression and entitlement; a record suppressed meanwhile is left out and counted.
   Values are decrypted only for fields the workspace is entitled to. A failed attempt shows a generic error; nothing internal and no values are logged.
4. **Audit:** each download attempt records when it started, the rows written, when it ended and how: `completed` (the server wrote the last byte and closed the stream), `interrupted` (the browser disconnected), or `failed` (database or Worker error).

### 9.3 Settlement and retry policy (approved as C-57, 2026-12-16)
Over HTTP the server can't know that a browser saved the whole file. So the charge pays for the **permanent workspace unlock of the fields**, committed in step 2 before streaming, and **downloading again is free**:

| What happens | Credits |
|---|---|
| Fails before confirm commits (validation, limits, insufficient credits, suppression, database error) | Nothing charged (atomic) |
| Confirm committed, download never starts | Charged; the fields are unlocked for the workspace (visible on profiles); the export can be downloaded later at no cost |
| Download fails or the browser disconnects midway | Charged once; "Download again" streams the same export at no cost, as often as needed while the export is valid |
| Worker terminates unexpectedly | Same as a disconnect: the attempt is marked `interrupted` by the next attempt or the nightly cleanup; nothing is re-charged |
| Download completes | Charged once; the audit shows `completed` (server-side only: proof that we sent the file, not that it was saved) |

**Same export, downloaded again:**
- It uses the same record list, kept as identifiers only.
- It skips anyone suppressed since.
- It is available for 7 days, after which "Download again" makes a new export at no cost for fields already unlocked.

This 7-day window applies only to the list of record identifiers, never to a file.

**Safeguards required by the founder (C-57), and how they are built:**
1. **Minimum identifiers, owning workspace only, deleted after 7 days.** `exports.record_ids` holds only record ids (`ct_…`/`co_…`). Downloads require a session, membership of the export's workspace (`exports.create`), and that the export was started by the same user. The 15-minute cron sets `record_ids` to NULL and the status to `expired` once `valid_until` has passed; a download of an expired export is refused (410) even before the cron runs.
2. **Suppression before every batch and every re-download.** Each batch of 250 asks the suppression service (with the privacy-guard reconcile) first; suppressed or no-longer-published records are left out and counted in `rows_suppressed`.
3. **Fixed records and fields.** A re-download reads the stored id list and field names; the request carries no records or fields, so nothing can be added or changed. Contact values are only written for fields the workspace has unlocked.
4. **Interrupted stays interrupted.** An attempt is `completed` only when the server wrote the last row and closed the stream; a cancelled stream is `interrupted`, an error `failed`, and a lease that runs out without either (Worker stopped) is marked `interrupted` by the cron. The export keeps its charge; retries charge nothing.
5. **New export after expiry.** Fields already unlocked are free (they are workspace unlocks, and `platform.csv_export` costs 0), so a new export of the same records only charges fields never unlocked.
6. **Nothing of the file is kept.** No CSV, values, contents or fingerprints in R2, D1, KV, caches or logs; tests check every D1 table and KV key after an export.

**Why not hold the credits and settle only when the download completes?** A completion signal can't be trusted, so that approach would either charge for undelivered data or let a customer stream every value and disconnect before the last byte to avoid paying. Committing the unlocks first avoids both. Refunds remain the existing admin refund tool, logged.

### 9.4 What is stored (and what never is)
- **`exports` row:**
  - id, workspace, user, created time, format (`csv`), and field names;
  - the source (list id or "selection");
  - records requested, records included at confirm, and suppressed or unavailable counts;
  - the credit ledger entry id;
  - status, and the ordering seed;
  - **record identifiers as one JSON list** (e.g. `ct_…`). These are needed for "Download again" and abuse monitoring, and are never contact values.
- **`export_downloads` rows:** export id, user, started/ended, rows written, records left out for suppression, and outcome.
- **Never stored:** CSV content, contact values, file copies, file hashes or fingerprints of content.
- **Proof:**
  - a test reads every D1 table and KV key after a test export and confirms no value from the file appears;
  - the R2 bucket listing is unchanged;
  - code search shows no `put` or `write` of export content;
  - log lines carry ids and counts only.

### 9.5 Order of records and abuse monitoring
- **Order:** rows are ordered by name (predictable for customers), but records whose names are equal at a sort key are ordered by a per-export seed. This varies tie order without fake records. A full per-export shuffle is possible but would make exports less predictable, so it is not recommended.
- **Abuse monitoring:** an admin view of exports per workspace and user by period, repeated exports of the same records, unusual frequency, and download attempts per export.
- **Limitation:** without retaining files or inserting markers, a leaked file can't be proven to come from a specific export. At best, the record set can be matched against `exports.record_ids` when a suspicious file is found. That is the trade-off of the no-storage and no-fake-records rules.

### 9.6 Limits and switches (admin settings, enforced on the server, audit-logged)
- Reveals on/off.
- Exports on/off.
- Per-field prices (existing price admin).
- Bulk reveal maximum (existing policy).
- Records per export: 10,000.
- Exports per user per day.
- Exports per workspace per day.
- Concurrent downloads per user and per workspace (counted in D1 with a lease that expires).
- Export requests per minute (the existing rate limiter).

**Defaults:** off in production. On staging, on for synthetic data only, and real-data records are refused in code.

### 9.7 Measurements (local D1 engine, 2026-12-16; staging measurement pending)
Synthetic people with emails, measured with D1's own `meta` by `src/lib/b2b/exports.d1.test.ts` (`UAEGTM_EXPORT_PERF=1`); raw figures in [phase-3.4-export-measurements.json](phase-3.4-export-measurements.json).

| Records | Preview: time / rows read | Confirm: time / rows read / rows written | Download: time / rows read / batches | CSV size |
|---|---|---|---|---|
| 100 | 0.2 s / 2.7k | 0.4 s / 4.3k / 319 | 0.2 s / 3.3k / 1 | 15 KB |
| 1,000 | 0.5 s / 27k | 0.9 s / 42k / 2.6k | 0.9 s / 33k / 4 | 154 KB |
| 5,000 | 1.8 s / 135k | 3.1 s / 203k / 11.7k | 4.2 s / 163k / 20 | 769 KB |
| 10,000 | 3.4 s / 276k | 5.3 s / 383k / 14.6k | 7.9 s / 326k / 40 | 1.5 MB |

- **CPU:** a Worker runs on one thread, so its CPU per request can't exceed the elapsed time above: at most ≈ 3.4 s (preview), 5.3 s (confirm) and 7.9 s spread over 40 pulls (download) at 10,000 records, against a 30 s limit. The test process reports more (it counts the harness and all threads), so these are upper bounds, not Worker measurements.
- **Memory:** the stream holds one batch of 250 records at a time; the export's id list is ≈ 0.3 MB at 10,000. The test process's heap stayed within ≈ 50 MB while reading 10,000 rows (harness included).
- **Interruption:** cancelled at the halfway point at every size: recorded as `interrupted`, the balance unchanged, the retry free.
- **Concurrency:** 20 simultaneous download starts against a limit of 2 got exactly 2 (real D1 engine).
- **Allowance use:** one 10,000-record export with new email unlocks ≈ 1M rows read and ≈ 15k written (25B reads and 50M writes are included per month).
- **Fixed on the way:** the first measurement read ≈ 236M rows for one 10,000-record export (unlock lookups scanned every unlock of the workspace per record; suppression lookups scanned every active removal) and spent ≈ 3.8 s matching links per owner. All three were fixed before release (indexed join order, two indexed suppression lookups, a per-owner map); the privacy and credit tests pass unchanged.
