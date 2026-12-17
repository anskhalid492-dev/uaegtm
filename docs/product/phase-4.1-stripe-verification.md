# Phase 4.1: Stripe backend verification

**Status:** Confirmed (staging, 2026-12-17, commit after `cdf46df`). Scope: the founder's 10-point list. Basis: code review, automated tests and the live staging tests in [phase-4.1b-report.md](phase-4.1b-report.md).

Backend only. Customer and admin billing screens are not built (they wait for W0).

## Result

| # | Point | Verdict | Evidence |
|---|---|---|---|
| 1 | Hosted checkout and payment verification | ✅ | Order first, Stripe Checkout with `client_reference_id` = our order. Credits come only after the server re-reads the session from Stripe (`verifyPaid`). Two staging purchases credited only after verification |
| 2 | Webhook signature verification | ✅ | Stripe `v1` HMAC over `t.body`, 5-minute tolerance, secret rotation (current + previous). Tested against Stripe's official library; forged and unsigned requests got 400 on staging |
| 3 | Amount, currency, mode, order, workspace | ✅ | `verifyPaid` checks paid status, payment id, order id, test mode, environment, amount and currency. Credits go to the order's own workspace. A mismatch opens a review and grants nothing (tests for each check) |
| 4 | Duplicate webhook and payment protection | ✅ | Events unique on (provider, event id); grant key `billing:<provider>:<payment id>`; payment unique on (provider, payment id). 20 concurrent notifications → one grant on real D1; staging resends → no second credit |
| 5 | Atomic payment record and credit grant | ✅ | One D1 batch; a forced failure of either side leaves neither (real-D1 test) |
| 6 | Refund and dispute review workflows | ✅ | No automatic deduction; cumulative proportional proposals rounded down; approve, reduce or dismiss with reason; append-only decisions; concurrent decisions → exactly one. Staging: refund review −50, lost dispute review −100 |
| 7 | Spending blocks and manual unblocking | ✅ **defect fixed** | A dispute blocks spending at once. A lost dispute keeps the block until an admin lifts it (audit-logged). See defect D-1 below |
| 8 | Scheduled reconciliation and failure handling | ✅ **defect fixed** | 15-minute cron: stuck/failed events (≤5 attempts), open orders after 10 minutes, Stripe refunds/disputes from the last 72 hours, our open refunds/disputes. The first staging purchase was credited this way. See D-1 |
| 9 | Admin audit logging and reason validation | ✅ | Every billing action and control change is audit-logged with ids and amounts only. Reasons for controls and decisions need ≥10 characters (staging: a 5-character reason refused). Audit display fixed in `40edecd` |
| 10 | Configured return URLs | ✅ | Stripe return links use `PUBLIC_APP_URL` (`40edecd`), not the request host |

## Defects found and fixed

**D-1. Switching off new purchases also stopped handling existing payments.**
- **Problem:** the billing switch gated everything. With billing off (or Stripe switched off), incoming events were marked failed and given up after 5 attempts, reconciliation skipped, and admins couldn't refund. A dispute on an existing payment would not have blocked spending.
- **Fix:** two gates. New purchases still need environment + billing switch + provider switch. Money already in motion (webhook events, reconciliation, admin refunds) needs only the environment lock, so production stays locked.
- **Test:** billing off → new checkout refused; dispute still blocks spending; missed refund still found; admin refund still works; production does nothing.
- **Ledger rules:** unchanged.

**D-2 (Dodo readiness). Dodo could be switched on in billing settings although no adapter exists.**
- **Fix:** Dodo is marked "not connected". Settings refuse to enable it or make it the default, a stored value naming it falls back to billing off, and the admin status shows `dodo: not_connected`.

## Gaps (not defects; recorded for later)

- **Alerting:** after 5 failed attempts an event waits for an admin retry. The admin status shows the count, but nobody is notified. Add an admin notification when the billing screens are built.
- **Customer messages:** no purchase confirmation email yet. Stripe may send its own receipt.
- **Live-mode settlement:** a US Stripe account converts AED to USD; out of scope while test-only (P-19).

## Tests run for this verification

See the commit report for exact counts: full unit suite, real-D1 suite, end-to-end suite and the Worker build.
