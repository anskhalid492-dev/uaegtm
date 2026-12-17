# Phase 4.1b report: Stripe on staging (test mode)

**Status:** Confirmed results (staging, 2026-12-17). Decisions: C-61, C-62, C-63. Open items: P-19.
Production is unchanged: no billing code, no keys, no live payments.

Progress is reported in four tracks (C-61 §7):

| Track | State |
|---|---|
| Backend | Stripe engine built and proven on staging (this report). Dodo (4.1c) and live approval not started |
| Customer app frontend | No billing screens (4.1d waits for W0) |
| Admin frontend | No billing screens (admin API only, used for staging tests) |
| Marketing frontend | Not affected |

## 1. What was set up

- **Stripe sandbox:** the founder's existing sandbox (formerly MunchReach, project closed). Restricted test key (Checkout Sessions write, Refunds write, Disputes read) and webhook signing secret are stored only in `uaegtm-staging` Worker secrets. Staging now accepts only `sk_test_` / `rk_test_` keys.
- **Webhook destination:** `https://uaegtm-staging.uaegtm.workers.dev/api/billing/webhooks/stripe`, 10 events. The old MunchReach webhook in the same sandbox was disabled by the founder, so UAEGTM events go only to UAEGTM.
- **Access:** one new self-hosted app, `UAEGTM staging billing webhooks (bypass)`, for `uaegtm-staging.uaegtm.workers.dev/api/billing/webhooks/*`, Bypass – Everyone. The existing staging and production Access apps are unchanged. Rollback: delete that one app.
- **Billing switch:** on for staging, with Stripe as default. Production stays locked in code (`production_locked`) and in the database (test-only CHECKs).

## 2. Staging results (actual)

| Test | Result |
|---|---|
| Purchase AED 10.00 (100 credits) on Stripe Checkout | Paid. Credited **+100** at 11:30 UTC by reconciliation after re-checking Stripe (webhooks were still blocked by Access then) |
| AED support | **Confirmed**: the grant requires Stripe to report exactly AED 10.00 for our order |
| Webhook resends (after Access rule) | Stripe → our code **200** twice; one processing job; balance unchanged (no double credit) |
| Second purchase | Credited within seconds by webhook |
| Partial refund AED 5.00 | Issued via admin API; take-back review proposed **50** credits; nothing moved until approved; approval → −50; a second decision refused (409) |
| Dispute (Stripe test card) | Spending **blocked** at once, no credits taken; dispute lost → review proposed **100**; approval → −100. The block is not lifted automatically (lifted manually by the founder, audit-logged) |
| Access checks 1–4, 6–11 | Passed (details in C-63). Check 5 (replay of a captured request) is covered by unit tests, because raw requests are never stored |
| Production | Unchanged: no billing route (404), production Access app untouched |

Final staging ledger for the test workspace: every change is an append-only entry with its order or review id, and every admin action is in the audit log.

## 3. Hardening in this step

1. **Audit log display:** nested details now show what changed (e.g. `enabled: false → true; providers.stripe.enabled: false → true`) instead of `[object Object]`.
2. **Reasons:** blocking or allowing spending, the review flag, and billing review decisions now need at least **10 characters** (was 3). The database floor of 3 for decisions stays as a backstop.
3. **Return links:** Stripe's success and cancel links use the configured `PUBLIC_APP_URL`, not the request's host.
4. **Admin API:** lists open reviews (ids, type, amounts; no personal data) so decisions can be made before the admin screens exist.

## 4. Security review notes

- **Personal data:** we send Stripe no email, name or customer record. Stripe Checkout collects the buyer's email and name itself, and these stay in Stripe; we never read or store them. Stored rows hold ids, amounts, statuses and times only.
- **Logging:** rejected webhooks log status and reason only; reconciliation logs counts. No bodies, headers, signatures or keys.
- **Bypass:** Access no longer logs the webhook path. Letter-case and encoded-slash variants get past Access but reach our app as 404. Every admin and customer route checks access in our own code too.
- **Staging admin identity:** decisions on staging were made as `support@munchreach.com` (the founder's Cloudflare sign-in). Consider a UAEGTM address for admin access before launch.
- **Unchanged pre-launch items:** rotate `CF_API_TOKEN` and the Turnstile secret; L1, L3, C-09.

## 5. Not done (needed before real payments)

- **4.1c Dodo:** check AED in the test account and report first.
- **Customer experience:** billing screens (after W0), purchase confirmation email, receipts/invoices, VAT handling.
- **Decisions (P-19, O-03):**
  - Adaptive Pricing or AED only (recommendation: AED only at launch);
  - a Stripe account owned by the UAEGTM business, and the name shown on Checkout;
  - prices, terms and refund policy.
- **Production:** not approved. Needs production rate-limit bindings, live keys under the live approval process, and the founder's go-live decision.
