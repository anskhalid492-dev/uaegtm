# Phase 4: security and launch readiness (billing)

**Status:** Review (2026-12-17). Nothing in this document has been done to production. Every step marked "founder" needs the founder's explicit approval when it happens.

## 1. Secret rotation (before public launch)

| Secret | Why | How (when approved) | Where it's documented |
|---|---|---|---|
| `CF_API_TOKEN` (`uaegtm-backup`, D1 Edit only) | Value pasted in chat on 2026-12-13; can change or delete every UAEGTM database | 1. Cloudflare → My Profile → API Tokens → `uaegtm-backup` → **Roll**. 2. Paste the new value as a Secret on `uaegtm` **and** `uaegtm-staging`. 3. Run Admin → Backups → restore drill on staging and confirm success. 4. The old value stops working on Roll | [secrets-and-bindings](../operations/secrets-and-bindings.md), [review O2](review-2026-12-13.md) |
| `TURNSTILE_SECRET_KEY` (production widget) | Production value pasted in chat on 2026-12-11 | 1. Cloudflare → Turnstile → widget `uaegtm` → **Rotate secret key**. 2. Set the new value on `uaegtm`. 3. Check admin login and customer sign-in on production (needs a production deploy window only if the secret change redeploys) | [secrets-and-bindings](../operations/secrets-and-bindings.md) |
| Stripe sandbox key and webhook secret | Not exposed (entered directly in Cloudflare) | Rotate only on suspicion. A new live account gets new keys under the live approval process | This doc |

Billing adds no other secrets. Dodo has none (not integrated).

## 2. Admin identity in audit logs

**What happens now:**
- **Staging:** Cloudflare Access signs the admin in with the Cloudflare account login (`support@munchreach.com`). Our code then checks that email against `ADMIN_EMAILS` (currently only `support@munchreach.com`). So staging admin actions, billing decisions included, are recorded under that address.
- **Production:** password + authenticator code, for the single address in `ADMIN_EMAILS`, which is also `support@munchreach.com`. Production audit entries would carry the same address.

**Options to record a UAEGTM identity (founder decision):**

| Option | Staging | Production | Effort |
|---|---|---|---|
| A. Use a UAEGTM address, e.g. `admin@uaegtm.com` (mailbox on the existing Hostinger domain) | Add it as a member of the Cloudflare account (or an Access login method for that address), sign in to staging with it, then set `ADMIN_EMAILS` | Set `ADMIN_EMAILS` to it, then re-run `/admin/setup` for a new password + authenticator | Small; config change + one admin setup. Production part needs approval and a deploy |
| B. Keep `support@munchreach.com` | — | — | None; audit logs show a non-UAEGTM address |

**Recommendation:** A, before launch. Past audit rows keep the address they were written with (append-only), which is correct history.

## 3. Staging Access exception (scope review)

| Item | State |
|---|---|
| Application | `UAEGTM staging billing webhooks (bypass)`: `uaegtm-staging.uaegtm.workers.dev/api/billing/webhooks/*`, Bypass – Everyone |
| What it opens | Only paths under `/api/billing/webhooks/`. Our app serves `stripe` (live) and `dodo` (route not built → 404). A test fails the build if another route appears there |
| Still protected | Every other staging path, `/api/billing/webhooks` itself, all preview URLs, production (checked 2026-12-17, C-63) |
| Known edge | Letter case: Access matched upper-case paths to the bypass, and our app answers them 404. Encoded slashes also reach the app and get a 404 |
| Second layer | Admin and customer routes check access in our own code too, so a bypassed request can't use them |
| Logging | Access doesn't log bypassed requests; our code logs rejected webhooks by reason only |
| Rollback | Delete that one application |

**Production:** no Access exception is needed for billing until production billing is approved, and none exists.

## 4. Production billing stays off (verified in code)

- `environmentGate`: billing code runs only when `APP_ENV` is `staging` or `development`. Production returns `production_locked` for purchases, events, reconciliation and refunds.
- `BILLING_LIVE_APPROVED = false`: live keys are refused everywhere.
- Database: prices and orders accept test mode only (CHECK constraints in migration 0021).
- Production main (`5bd9086`) contains **no billing code** at all. Phase 4 runs on staging only.
- No production Stripe or Dodo secrets, webhook route, rate-limit bindings or Access exception.

## 5. Decisions still required before production launch

| # | Decision | Owner |
|---|---|---|
| L1, L3, C-09 | Existing legal launch items (incl. L3 legal basis for real data) | Founder |
| O-03 | Final packs and AED prices | Founder |
| P-19 | Adaptive Pricing or AED only | Founder |
| P-19 | Stripe **live** account owned by the UAEGTM business; name shown on Checkout | Founder |
| D-B4 | VAT treatment, registration, receipts and invoices | Founder + advisor |
| D-B6 | Terms and refund policy shown before payment | Founder + advisor |
| D-B1 | Who can buy: owners only, or admins too | Founder |
| D-B5 | Purchase confirmation email | Founder |
| W0 | Approve the frontend foundation (then 4.1d billing screens) | Founder |
| ID | Admin identity: UAEGTM address (§2) | Founder |
| Secrets | Roll `CF_API_TOKEN` and rotate the Turnstile secret (§1) | Founder |
| Go-live | Production deploy of Phase 3/4, production billing switch, live keys, production webhook route and its Access treatment | Founder, each separately |
| Dodo | Whether and when to integrate (architecture ready, C-64) | Founder |
