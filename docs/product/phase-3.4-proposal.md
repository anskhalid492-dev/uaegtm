# Phase 3.4 proposal: reveals and exports, built behind the launch gates, plus B2B data integrity

Status: **Proposed** (2026-12-16), for founder approval before any code (P-16).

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
