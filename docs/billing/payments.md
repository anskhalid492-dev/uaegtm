# Billing & payments

Status: architecture principles **Confirmed** (C-12) · providers **Confirmed**: Stripe + Dodo Payments (C-17) · **Stripe built and verified on staging, test mode** (C-61–C-63, [verification](../product/phase-4.1-stripe-verification.md)) · **Dodo deferred, architecture only** (C-64, [adapter spec](dodo-adapter-spec.md)). The sections below are the original principles; where they differ from what was built (e.g. no raw webhook payloads are stored, B7), the decision register wins.

## Provider status (checked 2026-12-12)
| Provider | Model | Status |
|---|---|---|
| Stripe | Payment processor (merchant = UAEGTM: tax, invoices and refunds are ours) | Active |
| Dodo Payments | Merchant of Record (MoR handles tax/invoicing) | Not integrated (C-64); see [adapter spec](dodo-adapter-spec.md) |
| Lemon Squeezy | MoR (owned by Stripe) | **Excluded.** CEO JR Farr's announcement (2026-11-16): new store sign-ups closed, payments stop 2027-03-31. Sellers are pointed to Stripe Managed Payments |

**Recommendation (P-02):** build the billing core first, then one adapter at a time (Dodo Payments first: as an MoR it handles tax), then Stripe. Each adapter is verified against official docs at the time it is built.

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
