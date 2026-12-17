# Dodo Payments: adapter specification (architecture only)

**Status:** Proposed (2026-12-17). **Dodo is not integrated** (founder decision C-64).
- No Dodo code, API calls, webhooks, credentials, SDK or account access exist.
- Dodo shows as **not connected** and can't be switched on (`PROVIDER_CONNECTED.dodo = false`).
- Dodo is never offered at checkout.

This document is what a future Dodo adapter must meet, so it can be added without restructuring the billing core.

External facts below come from Dodo's public developer docs (read 2026-12-17). **Re-verify every one against the official docs when the adapter is built** (CLAUDE.md §10). AED support was deliberately not checked.

## 1. How a provider plugs in today

The billing core (`src/lib/billing/core.ts`, `orders.ts`) talks to providers only through `BillingProvider` (`src/lib/billing/provider.ts`). Stripe is the only implementation.

| Contract method | What the core expects |
|---|---|
| `name` | `"dodo"` (already in `PROVIDERS`) |
| `signatureHeaders` | Headers that must be present before verification |
| `verify(raw, headers, secrets, now)` | Signature + timestamp check on the raw body; returns `{eventId, type, mode, objectId}` or a `VerifyError`. Must support two secrets (rotation) |
| `classify(type)` | Maps a provider event type to `checkout` / `refund` / `dispute` / `ignore` |
| `createCheckout(input)` | Hosted checkout for our order: amount, currency, label, return URLs, our order id as metadata. Returns `{sessionId, url}`. Idempotent per order |
| `getCheckout(id)` | Re-reads the payment from the provider API → `CheckoutFacts` (status, our order id, payment id, amount, currency, mode). Never trusts the webhook body |
| `getRefund(id)` / `getDispute(id)` | Re-read → `RefundFacts` / `DisputeFacts` |
| `createRefund({providerPaymentId, amountMinor, ourRef})` | Idempotent per our refund id |
| `listRefunds(since)` / `listDisputes(since)` | Bounded lists for reconciliation (missed webhooks) |

Everything else is shared and provider-independent:
- orders and packs, with per-provider versioned test prices;
- verified grants (`billing:<provider>:<payment id>`);
- the atomic payment + credit batch;
- refund and dispute reviews, take-back maths and the spending block;
- reconciliation, the audit log, and the admin API and gates.

## 2. Expected Dodo mapping (verify at build time)

| Topic | Dodo (public docs) | Adapter behaviour |
|---|---|---|
| Webhook signature | Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`; HMAC-SHA256; `whsec_` secret | `signatureHeaders` = those three. Verify with the same rules as `standardwebhooks` (already a dev dependency for test vectors only). `eventId` = `webhook-id` |
| Retries | Up to 8 attempts; manual retry in the dashboard; `webhook-id` for idempotency | Our `(provider, event_id)` uniqueness already makes repeats a no-op |
| Payment events | `payment.succeeded`, `payment.failed`, `payment.processing`, `payment.cancelled` | classify → `checkout`; `getCheckout` re-reads the payment |
| Refund events | `refund.succeeded`, `refund.failed` | classify → `refund` |
| Dispute events | `dispute.opened`, `.challenged`, `.accepted`, `.won`, `.lost`, `.expired`, `.cancelled` | classify → `dispute`. Map open/challenged → `open`, won → `won`, lost/accepted → `lost`. Decide `expired` and `cancelled` at build time; both are likely `won` (merchant keeps the money) |
| Subscriptions, licences, payouts | Many other event types | `ignore` (pay-as-you-go only) |
| Mode | Test and live environments | `mode` from the key/environment; live refused while `BILLING_LIVE_APPROVED = false` |

## 3. One core change the adapter will need

**Today:**
- the core finds our order by the provider's **checkout session id** (`provider_session_id`);
- Stripe's events carry the session id;
- Dodo's payment events carry a **payment id**.

**At build time, either:**
- (a) `getCheckout` returns the original checkout session id from Dodo's API, so nothing changes in the core; or
- (b) the core also matches by our **order id** returned by the provider API (`orderRef`), same provider only. `verifyPaid` already refuses any mismatch.

Option (b) is a small, tested change and is preferred if Dodo doesn't expose the session id on the payment. It's not made now, because it would change working money code without a confirmed need.

## 4. Configuration (when approved)

| Item | Where | Notes |
|---|---|---|
| `DODO_API_KEY` | Worker secret, staging only first | Test key; the live-key prefix check is extended for Dodo's real key format, confirmed from docs |
| `DODO_WEBHOOK_SECRET` (+ `_PREVIOUS` during rotation) | Worker secret | `whsec_…` |
| Webhook route | `/api/billing/webhooks/dodo` | Already covered by the staging Access bypass path; the guard test allows only `stripe` and `dodo` there |
| Test prices | New `billing_prices` rows for `provider = 'dodo'` | Versioned, append-only, `is_test = 1` |
| `PROVIDER_CONNECTED.dodo` | Code | Set to `true` only in the commit that ships a tested adapter |

## 5. Merchant of Record differences

Dodo is a Merchant of Record; Stripe is a processor (UAEGTM is the merchant).

| Topic | Stripe (today) | Dodo (later) |
|---|---|---|
| Tax/VAT | UAEGTM's responsibility (open decision) | Dodo calculates and remits; our price may be tax-inclusive or tax-exclusive. Must be decided |
| Invoices/receipts | We'd generate ours (not built) | Dodo issues them; we store only a reference |
| Refunds and disputes | Same review workflow | Same review workflow; credits never move without admin approval |
| Customer data | Stripe collects the email at checkout | Dodo also collects it; we still send none and store none |

## 6. Reconciliation requirements

The adapter must provide `listRefunds` and `listDisputes` (bounded, newest first, paged) so missed webhooks are caught. Until those exist, Dodo can't be switched on. Pending orders older than 10 minutes are re-read through `getCheckout`, as for Stripe.

## 7. Tests the adapter must ship with

- Signature tests against the official Standard Webhooks library (valid, forged, stale, rotated secret).
- Event mapping for every Dodo type above.
- The existing core suite re-run with a fake Dodo provider: grants once, mismatches go to review, refunds and disputes go to review, reconciliation.
- Real-D1 concurrency, and a staging round trip in Dodo test mode.
