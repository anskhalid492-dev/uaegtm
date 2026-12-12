# Billing & payments

Status: architecture principles **Confirmed** (C-12) · provider set **Proposed** (P-01, P-02, P-03).

## Provider status (checked 2026-12-12)
| Provider | Model | Status |
|---|---|---|
| Stripe | Payment processor (merchant = UAEGTM: tax, invoices and refunds are ours) | Active |
| Dodo Payments | Merchant of Record (MoR handles tax/invoicing) | Verify official API docs before implementation |
| Lemon Squeezy | MoR (owned by Stripe) | **Closed to new sign-ups 2026-11-16; stops processing 2027-03-31.** Stripe points sellers to Stripe Managed Payments. Source: lemonsqueezy.com announcement and press coverage, Nov 2026 |

**Recommendation (P-01, P-02):** don't build a Lemon Squeezy adapter. Build the billing core first, then a single adapter (Dodo or Stripe Managed Payments, both MoR, which matters while no company is registered), then Stripe direct. Each adapter is verified against official docs at the time it is built.

## Core model (provider-independent)
- `plans`, `prices` (monthly/annual/one-time/credit packs), with a per-provider product/price ID mapping.
- `customers` (workspace) ↔ `provider_customers` (per provider).
- `subscriptions` pinned to the provider that created them; migration is an explicit process.
- `payments`, `refunds`, `invoices/receipts` (MoR: the provider's invoice is referenced; processor: we generate our own).
- **Credits ledger**: append-only entries (grant, spend, refund, expire, adjust) with a unique `idempotency_key`; the balance is derived.
- `webhook_events`: stored raw, unique on (provider, event_id), processed once, with retries and errors visible in admin.

## Behaviours to support
Monthly/annual subscriptions, one-time payments, credit top-ups, upgrades/downgrades, cancellations, payment confirmation, refunds, failed payments (dunning), webhook processing, billing history.

## Admin: Payment Gateways
Enable/disable a provider, choose the default for **new** purchases, test/live mode per provider, webhook secret status, integration status + connectivity test, transactions, webhook events and errors, payment methods, provider product/price IDs.

**Secrets (P-03):** API keys and webhook secrets live in Worker secrets; the admin panel shows whether each is set and lets you test it, but never displays or stores the raw value in D1. (Alternative if in-panel entry is required: encrypt in D1 with a key held in a Worker secret. This needs a separate decision.)

## Safety
- Test mode only until explicit founder approval (C-12).
- Webhook signature verification on every event; reject unsigned or stale ones.
- Credits are granted only from verified payment events, never from client redirects.
