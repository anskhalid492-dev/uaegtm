# Production-readiness audit (B1)

Status: **Draft for founder review**, 2026-12-18, code at staging `8fd6d26`, production at `5bd9086`.

Method: read the code, migrations, tests and earlier reviews ([review-2026-12-13](review-2026-12-13.md), [phase-4-launch-readiness](phase-4-launch-readiness.md)); ran `check` (541 unit tests), `test:d1` (34) and the full e2e suite (68). **Passing tests is not readiness.** Where something can only be confirmed in the Cloudflare dashboard or with real data, this says so instead of assuming it.

Legend: ✅ in place (verified in code/tests) · ⚠️ partly · ❌ missing · 🔎 not verifiable from the code.

## Critical before production

| # | Area | Finding | Evidence | Fix |
|---|---|---|---|---|
| C1 | Legal | **L3 legal basis for commercial distribution of B2B contact data** is open (O-10). Code refuses real data for Normalise, reveals and exports | `REAL_DATA_PROCESSING_APPROVED`, export refusals | Qualified UAE legal review. Nothing technical unblocks this |
| C2 | Legal | L1 (jurisdiction → applicable regime) and C-09 (retention of Google-derived fields) open | Register O-09, C-47 | Founder + counsel |
| C3 | Secrets | `CF_API_TOKEN` (can modify every UAEGTM database) and the production Turnstile secret were pasted in chat | phase-4-launch-readiness §1 | Roll both; then run a staging restore drill |
| C4 | Release | Production is far behind staging: 30 migration files and ~1,700 lines of SQL never applied to production, and the identity database doesn't exist there yet. Phase 3/4, W2–W4 and Habibi would arrive as one large upgrade | `git diff 5bd9086..HEAD -- migrations` | A rehearsed release: copy production (it holds no customer data yet) to a scratch database, apply every migration in order **with data**, run the smoke suite, write the rollback point (Time Travel bookmark is logged by the build). Then deploy in stages, not all at once |
| C5 | Recovery | Backups are **monthly** SQL exports (C-52) plus D1 Time Travel (30-day point-in-time restore on Workers Paid). Restore drills exist in code; whether one has succeeded since the token was set is 🔎 | `drill.ts`, C-52 | Confirm a successful drill in Admin → Backups after C3. Decide the backup frequency once real data and paying customers exist (Time Travel covers 30 days; monthly files cover longer) |
| C6 | Privacy | Data-subject requests and retention: suppression is ✅, but access/deletion request handling, retention periods (L6) and notifying workspaces that exported removed data (L7) are open (O-11, 2.6b–f) | Register O-11 | Build 2.6b–f after L1/L6 answers; PDPL needs a working request flow at launch |

## Important before public launch

| # | Area | Finding | Fix |
|---|---|---|---|
| I1 | Monitoring | Workers observability (logs) is on, and backup failures alert. There's **no alert** on error spikes, failed crons (credit sweep, suppression replay), queue dead-letters or D1 errors | A daily "health digest" from the existing System health checks (cron + Resend, both already in use) to the contact email, plus whatever error notifications the Cloudflare account offers (to check in the dashboard; no new paid service) |
| I2 | Search scale | D1 search is benchmarked only on synthetic data (Phase 3.2); never at the real ~1M-record size or with real value distributions (O-01 full files, O-07) | Run the planned 100k–10M benchmark with full-size files on staging (cost-guarded, C-50) before deciding D1 vs Postgres for launch |
| I3 | Imports | Import and Normalise are chunked, idempotent and retried (Workflows, queue `max_retries: 3`, DLQ). A **full-size real import** has never run end to end | Run one on staging after L3, measure time, writes and failures, rehearse a failed-batch retry |
| I4 | AI processor | Habibi sends customer messages to OpenAI or Google. Privacy notice/DPA must say so; Gemini must use a paid key | Policy text (L10) + provider terms checked by counsel |
| I5 | Admin identity | Audit logs show `support@munchreach.com` | Option A in phase-4-launch-readiness §2 |
| I6 | Sessions | Customer sessions last 30 days, refreshed daily; membership and launch controls are re-checked on every request ✅. There's no "sign out other devices" for customers | Add session list/revoke on the Account page; consider 14 days |
| I7 | Billing go-live | Stripe test mode only ✅; webhook signatures verified ✅; events stored once ✅; refunds/disputes go to admin review ✅. Live keys, VAT, terms, refund policy and the production webhook route are open decisions | phase-4-launch-readiness §5 |
| I8 | Rate limits | Search: strict per-workspace Durable Object limits (C-51) ✅. Sign-in: D1 limits + Turnstile ✅. Habibi: per-instance burst + KV daily counters, approximate under bursts ⚠️ | Acceptable for cost control; move Habibi counters to the existing limiter DO if abuse appears |
| I9 | Staging webhook bypass | One Access bypass for `/api/billing/webhooks/*`, reviewed, with a build test that fails if another route appears there ✅ | Keep the review when production gets its own route |

## Verified in place (no action now)

- **Authorization:** every admin page/API checks access itself (static test `admin-guards.test.ts`); customer APIs: same origin + session + launch controls + `authorize()` per workspace; e2e covers cross-workspace attempts ✅.
- **Credits:** append-only ledger; balances can't go negative (CHECK `balance >= 0`, `balance_after >= 0`); one atomic batch per operation; idempotency keys; quotes and `quote_changed`; member limits enforced by triggers; integrity tests on real D1 (`test:d1`, 34 passing) ✅.
- **Contact data:** values masked on the server; encrypted at rest (AES-GCM, `PRIVACY_ENC_KEY_n`); reveals recorded per contact point; suppression checked on read/reveal/export and journalled to R2 so restores can't undo it ✅.
- **Exports:** streamed, never stored, CSV formula injection neutralised, suppression re-checked per batch ✅.
- **Publishing:** only published records reach the search index; synthetic vs real is fixed per source ✅.
- **Logging:** ids only; Habibi logs codes and workspace ids, never messages or keys ✅.
- **Migrations:** additive by default; table rebuilds tested with data on real D1 (`upgrade.d1.test.ts`) ✅.
- **Secrets:** Worker secrets only; AI keys encrypted with a separate key family and never returned ✅.

## Future improvements

- Move Habibi daily counters to strongly consistent storage if they're ever used for billing.
- Per-workspace usage dashboard for admins (D1 reads, AI messages).
- Automated monthly restore drill with an alert on failure (today it's manual).
- Keyword/technology filters once an index is approved (C-54).

## What this audit could not check

🔎 Cloudflare dashboard state (Access policies, notification rules, Time Travel availability on each database), the last restore drill result, production secret values, and anything that needs real data (L3). Each needs a dashboard look or an approved real-data run.
