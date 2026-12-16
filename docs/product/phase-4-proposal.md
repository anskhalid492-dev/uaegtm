# Phase 4.1 proposal: billing and payments (Stripe + Dodo Payments, test mode)

Status: **Revised (v2), awaiting founder approval** (2026-12-16). v1 was reviewed by the founder the same day; decisions B1–B10 and the additional requirements are recorded as C-59 and built into this version. No code until the founder approves. Production billing stays disabled; test mode only; no real customer payments.

**Scope:** billing and payments only.
- The **marketing website** and the **complete customer and admin frontends** are separate workstreams on the roadmap (W1–W3).
- The billing screens in this phase plug into the existing app and admin shells using the shared component library, so they move over to the final design system with the rest of the frontend (§6).

## 0. Founder decisions this version follows (C-59)
| # | Decision |
|---|---|
| B1 | Build order: billing core → Stripe → Dodo |
| B2 | **One-time credit purchases only.** The design stays ready for subscriptions, but monthly and annual subscriptions are deferred until credit pricing, expiry and rollover are final (O-03). No subscription features in the customer experience |
| B3 | Verified refunds and lost disputes create an **admin review action**. An admin must approve any credit deduction. Append-only ledger, shortfall handling and never-negative rules unchanged. Automation can be considered later |
| B4 | Proportional take-back for partial refunds, subject to admin approval (B3) |
| B5 | Spending is blocked when a dispute opens. Credits are deducted only after the dispute is lost **and** an admin approves |
| B6 | **No customer refund policy yet.** Refunds stay configurable until legal and commercial decisions are made |
| B7 | **No stored webhook payloads.** Minimise personal data: keep essential payment and event metadata only. Any extra retention is a separate proposal |
| B8 | Investigate a Cloudflare Access bypass limited to the two webhook endpoints on staging. **No Access change until its exact effect is explained (§9) and approved** |
| B9 | Provider credentials only in Worker secrets: never in the repository, the logs or the admin interface |
| B10 | Stripe in **AED**. Dodo's currency is decided after its AED support is checked in the test account |

Additional requirements:
- customer and admin billing screens are part of the plan (§6);
- the billing UI clearly separates available credits, purchased credits, consumed credits, pending payments, failed payments and refunds (§6.1);
- a payment is never shown as successful, and credits never shown as added, until verified (§6.1);
- no credit-ledger rule changes without approval (§5);
- production billing disabled, test mode only.

## 1. What I checked first
- **Phase 3.4 on today's code:** `npm run check` passes all 435 tests. The real-D1 suite (27) and browser suite (24) passed earlier today on the same code; only documentation changed since. Production `main` is `5bd9086` (Phase 2.6a).
- **The credit service billing will call** (`src/lib/credits/ledger.ts`, ADR-0007, C-43) already provides:
  - `grant()` with `source: "purchase"`, `billingRef` and an idempotency key;
  - the `billing` actor type;
  - the workspace flags `spending_blocked` and `review_status`;
  - `revokeLot(mode: "chargeback" | "reversal")`, admin-only, which takes back what's left, records any shortfall and never goes negative.
- **Permissions:** `billing.manage` exists; only workspace owners have it.
- **Staging access:** staging is entirely behind Cloudflare Access, and nothing in our code checks Access except the admin area (`src/lib/admin/access.ts`). §9 covers what that means for webhooks.

## 2. Providers
Checked against official sources on 2026-12-16; links in Sources.

| | **Stripe** | **Dodo Payments** |
|---|---|---|
| Role | Payment processor: **UAEGTM is the seller** (our VAT, invoices, refunds, disputes) | **Merchant of Record**: Dodo is the legal seller and handles tax and the chargeback process |
| Live fees (test mode is free) | UAE: 2.9% + AED 1.00 per domestic card payment; dispute fees apply | 4% + 40¢; +1.5% international; $1 per refund; $30 per dispute |
| UAE | Available in the UAE; minimum charge AED 2.00 | UAE is an eligible merchant country |
| Checkout | Hosted Checkout page; session expires after 24 h by default | Hosted checkout session (`POST /checkouts`); expires after 24 h by default |
| Webhook signature | `Stripe-Signature`, HMAC-SHA256 (`v1`), raw body, 5-minute tolerance | Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`), HMAC-SHA256, 5-minute tolerance |
| Retries | Live: up to 3 days. Sandbox: 3 tries over a few hours | Up to 8 attempts over about 28 hours |
| Order / duplicates | Not guaranteed / possible | Not guaranteed / possible |
| Test tools | Sandbox (new accounts start there), test cards, Stripe CLI (`stripe trigger`, `stripe listen`) | Test-mode keys, dashboard Testing tab (signed events), `dodo wh listen` |

**Checked in the Dodo test account during 4.1c, not assumed:**
- real AED pricing (B10);
- whether our metadata comes back in webhooks. The design doesn't depend on it (§3).

**Before any real payment, and not needed for test mode:**
- **L1** (company and jurisdiction).
- **VAT.** With Stripe, UAEGTM is the seller, and UAE VAT registration is mandatory above AED 375,000 of taxable supplies in 12 months (optional above AED 187,500). With Dodo, the tax work is Dodo's.
- **O-03** (prices).
- **Terms of sale.**
- **Your go-live approval.**

## 3. One-time credit purchase: from payment to credits
```
owner clicks "Buy" ─▶ POST /api/app/actions  billing.checkout
   server: billing.manage + launch controls + billing switch + rate limit
   creates OUR order ord_… (price version, AED amount, credits fixed; idempotency key)
   creates provider checkout with our order id ─▶ browser goes to provider's hosted page
customer pays at the provider ─▶ returns to /app/billing/orders/ord_…  (shows status only)

provider ─webhook─▶ POST /api/billing/webhooks/<stripe|dodo>
   1. raw body ≤ 256 KB; verify signature + timestamp (official method)
   2. refuse a live-mode event on staging (and test-mode in production, later)
   3. keep METADATA ONLY: provider, event id, type, object ids, received time  (B7)
      INSERT … UNIQUE(provider, event_id)  ← duplicate deliveries stop here
   4. queue {provider, event id}; reply 200
queue consumer (existing JOBS queue + DLQ)
   5. fetch the payment again from the provider API (source of truth)
   6. find OUR order → the workspace comes from OUR row, never from the browser or metadata alone
   7. check amount, currency, credits, mode against the order snapshot
   8. credit service grant(source "purchase", billingRef = our payment id,
                           idempotency key = billing:<provider>:<provider payment id>)
   9. order → paid, payment row → credit lot; only now does the customer see "Credits added"
reconciliation (existing 15-minute cron): open orders checked with the provider API,
   so a lost webhook still ends in a grant; anything odd → admin review
```
- **Never shown before it's verified:** the return page and the billing page say "Confirming your payment…" until step 9 has committed. A provider redirect, a success URL or a browser message never shows success or credits.
- **A leaked webhook secret alone can't create credits:** step 5 asks the provider whether the payment exists and is paid.
- **Mismatch** (amount, currency, product, mode or reference): nothing is granted; the order becomes "needs review" for an admin.
- **Ready for subscriptions, but none built (B2).** Products carry a `kind` (only `credit_pack` is enabled), and payments aren't tied only to one-off orders, so subscriptions can be added later without a redesign. No subscription tables, events, screens or provider products are built now. Subscription events that arrive are stored as metadata and marked "ignored".

## 4. Duplicates, failures, refunds and disputes
| Case | What happens |
|---|---|
| Same webhook delivered twice | Unique `(provider, event_id)` row; processing is idempotent too |
| Several events for one payment, or webhook + reconciliation at once | One grant: the idempotency key is the provider's payment id, and `(provider, provider_payment_id)` is unique in the database |
| Double-click on "Buy" | Same order, same provider session |
| Two genuine separate payments | Both grant (both were paid). The admin sees a "possible duplicate" flag (same workspace, pack and amount within 10 minutes) and decides |
| Payment fails, is cancelled or expires | Order shows "Payment failed" or "Expired"; no credits; the owner can try again |
| **Refund** (admin from our panel, or in the provider's dashboard) | After the provider confirms it: the order shows "Refunded" (or "Partially refunded"), and an **admin review action** proposes taking back the matching credits (B3, B4). **No credits move until an admin approves** |
| Refund fails at the provider | Order shows "Refund failed"; no review action; admin alerted |
| **Dispute opened** | Workspace spending is **blocked at once** (existing flag) and an admin review action is opened. No credits move (B5) |
| Dispute won | Review action proposes lifting the block; an admin confirms |
| **Dispute lost / accepted** | Review action proposes the chargeback deduction (existing rule: take back what's left of that purchase, record any shortfall). An admin approves; the block stays until the admin lifts it |
| Event for a payment we don't know | Stored as metadata, marked "unmatched", shown to admins; never granted |
| Live-mode event on staging | Refused |

## 5. Credit ledger: what changes and what needs your approval
**Unchanged:**
- append-only history;
- balances never negative;
- one atomic D1 batch per operation;
- idempotency keys with request hashes;
- database-enforced guards;
- shortfalls recorded, never negative;
- every admin action needs a reason and is audit-logged.

**Billing never deducts credits by itself** (B3).

What billing adds:
1. **Purchase grants.** These use the existing `grant()` with the existing `purchase` source, the `billing` actor and our payment id as `billingRef`. No rule change.
2. **Review actions, outside the ledger.** A new `billing_reviews` table holds proposals such as "take back 500 credits from purchase X" or "lift the spending block". When an admin approves one, the **existing admin credit operations** run, recording the admin, the reason and the review id. Nothing in the ledger changes until then.
3. **Partial take-back (approved in principle, B4).** A new admin credit operation takes N credits back from one purchase allocation instead of the whole allocation. It has the same guards as `revokeLot`: limited to what's left, the rest recorded as a shortfall, never negative, one atomic batch and audit-logged. This is the only new ledger operation, and I'll show you its exact behaviour in the review below.
4. **Spending block on dispute (B5).** When a verified dispute opens, the billing system sets the **existing** `spending_blocked` flag and `review_status` for the workspace. Lifting it stays an admin action.
5. **Idempotency key = provider payment id (needs your confirmation, decision P4-1).** ADR-0007 says billing grants use the provider **event** id. I propose the **payment** id instead, because one payment can arrive as several different events (webhook + reconciliation, or two event types), and the payment id still grants once. This changes a key, not a rule.

## 6. Billing screens (customer and admin)
Both build on the shared components (`src/components/ui`, the `DataTable`, `StatusBadge`, `EmptyState` admin components) and the design tokens of design system v1. They take on the final UAEGTM design system when workstreams W2 and W3 restyle the app.

The business logic lives in `src/lib/billing`, so the screens stay thin and can be redesigned without touching payment code.

### 6.1 Customer: `/app/billing` (owners; members don't see it)
- **Credits overview.** These are separate figures, never merged:

  | Label | Meaning (source) |
  |---|---|
  | **Available credits** | Can be spent now: balance minus reserved (existing credit summary) |
  | **Purchased credits** | Credits added by verified purchases, total and per purchase (`purchase` allocations) |
  | **Consumed credits** | Spent on reveals and exports (existing ledger) |

- **Buy credits:** test packs (for example 100 / 500 / 1,000 credits) with AED prices labelled **"Test price"**. The provider is chosen by the admin default.
- **Payments** list with clear statuses:

  | Status | When |
  |---|---|
  | Confirming | Paid at the provider, not yet verified by us. No credits shown as added |
  | Paid · N credits added | Only after the grant committed |
  | Payment failed / Expired / Cancelled | No credits |
  | Refunded / Partially refunded | Shows the amount and date. Any credit adjustment appears **only after** an admin approves it |
  | Under review | Our side is checking something (e.g. a mismatch); no promises made |

- **Order page** (where the provider sends the customer back): live status, as above. It never says "successful" before verification.
- **Receipts:** a link to the provider's receipt or invoice for paid orders.
- **Not shown:** subscriptions, plans, refund requests or refund terms (B2, B6).

### 6.2 Admin: new **Billing** section
- **Providers:**
  - enable or disable each provider;
  - the default provider for new purchases;
  - a "Test mode" badge (live is locked in code);
  - whether each secret is set, shown as "set / not set" and never the value (B9);
  - "Test connection" (an API call with the test key);
  - the webhook URL to copy;
  - the last event received.
- **Credit packs and prices:** versioned like credit prices; AED for Stripe (B10); mapped to provider price ids; every price marked as a test value.
- **Orders and payments:** filters by workspace, provider, status and date. The detail page shows the order snapshot, provider ids, event timeline (metadata only), credit lot and ledger entries, with a link to view it in the provider's dashboard.
- **Refunds:** issue a full or partial refund through the provider API. It needs a reason and a confirmation. Refunds are configurable but off for customers (B6): no customer-facing policy is shown.
- **Review queue** (B3–B5): proposed actions with the proposed credits, what's left in the allocation and the resulting shortfall. An admin can **approve**, **lower the amount** or **dismiss**, each with a reason. Approval runs the credit operation, and everything is audit-logged.
- **Webhook events:** type, status (processed, ignored, unmatched, failed), attempts and the last error, with no personal data. Failed events can be retried.
- **Reconciliation:** provider payments compared with our grants; mismatches listed.
- **System health:** the billing switch, the production lock, open reviews, failed events.

## 7. Security, isolation and personal data
- **Webhooks:**
  - only `POST /api/billing/webhooks/stripe` and `/dodo`;
  - raw body with a size cap;
  - the official signature method (Stripe `constructEventAsync` with Web Crypto; the Standard Webhooks verifier for Dodo);
  - constant-time comparison and a 5-minute tolerance;
  - two secrets accepted during rotation;
  - anything unsigned, stale or malformed is refused before any database write;
  - nothing is returned except a status.
- **Verification:**
  - every grant is confirmed with the provider API;
  - the mode is checked;
  - live keys (`sk_live_`, `rk_live_`, `dodo_live_`) are refused unless `APP_ENV=production` **and** the code constant `BILLING_LIVE_APPROVED` (false) has been changed in an approved commit.
- **No card data:** hosted pages only. No Stripe.js on our pages, so no CSP change.
- **Isolation:**
  - only owners (`billing.manage`) can buy or see billing;
  - the provider customer belongs to the workspace;
  - every billing row has `workspace_id`, and every read goes through `authorize()`.
- **Personal data (B7):**
  - **Stored in D1:** provider and event ids, event type, our order, payment, refund and dispute ids, amounts, currency, statuses and timestamps.
  - **Never stored:** payloads, cardholder names, emails, addresses or card details. The queue message carries only `{provider, event id}`. The consumer reads what it needs from the provider API and keeps only those metadata fields.
  - For receipts, the provider collects the buyer's email on its own page (decision P4-5).
  - Logs carry ids only.
  - Extra retention, if ever needed, is a separate proposal.
- **Secrets (B9):**
  - Worker secrets only: `STRIPE_SECRET_KEY` (a restricted `rk_test_` key recommended), `STRIPE_WEBHOOK_SECRET`, `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`;
  - separate per environment;
  - never in the repository, the logs, the chat or the admin interface.
- **Abuse:** checkout creation is rate limited per workspace; the webhook endpoints do only cheap work before signature verification.

## 8. Testing
- **Unit tests:**
  - signature checks for both providers: valid, forged, stale, replayed, wrong secret, rotated secret;
  - mode checks; event mapping; order states;
  - amount, currency and reference mismatches;
  - review-action creation; proportional take-back maths;
  - live-key refusal;
  - credit states shown correctly, and **no "success" before verification**.
- **Real D1 engine:**
  - 20 identical webhooks at once → one grant;
  - webhook and reconciliation racing;
  - partial take-back after partial spending (shortfall, never negative);
  - dispute block and approval;
  - migrations upgraded with data present.
- **Browser tests (local, CI):**
  - buy flow: Confirming → Paid · credits added;
  - failed and expired orders;
  - refund shown, then the credit adjustment only after admin approval;
  - owner-only access, member refused, other workspace refused;
  - admin screens.

  Providers are replaced by a local fake that signs events with a test secret, so CI never calls Stripe or Dodo.
- **Provider test mode on staging (you and me):**
  - Stripe test cards (success `4242 4242 4242 4242`, decline, 3-D Secure, dispute);
  - `stripe trigger` for refunds and disputes;
  - Dodo test mode with its dashboard Testing tab.
- **Security review** of the webhook paths, plus a check that no payload, secret or personal value is stored or logged.

## 9. Staging webhook access (B8): what a bypass would do
**Why it's needed:** Stripe and Dodo send webhooks from their servers. Staging answers only to people signed in through Cloudflare Access, so those requests would be stopped at Cloudflare's edge and never reach our code.

**What Cloudflare documents (2026-12-16):**
- A Worker's hostname or path can get its own self-hosted Access application, and such an application takes precedence over Worker-level Access.
- A **Bypass** policy turns off Access enforcement for the traffic it matches; Cloudflare says to use Service Auth instead if you want enforcement and logging.

**The exact change I would propose (nothing changed yet):**
- **One new self-hosted Access application** whose domain is exactly `uaegtm-staging.uaegtm.workers.dev/api/billing/webhooks/*`, with **one Bypass policy** (Include: Everyone). Nothing else changes: the existing "All traffic" Worker Access stays as it is.
- **What becomes public:** only URLs under `/api/billing/webhooks/`. The rest of staging stays behind sign-in: the app, the admin area, all other APIs and `/api/billing/webhooks` itself without a trailing path. Preview URLs (different hostnames) also stay protected.
- **What protects those two endpoints instead:**
  - they accept only `POST` with a valid provider signature;
  - unsigned or invalid requests are refused before any database write and get no data back;
  - our code adds a request size cap and a per-IP rate limit;
  - a test fails the build if any route other than the two webhook handlers is ever added under that folder.
- **What's lost on those paths:** Access no longer logs requests there. Our own event table records every accepted event; rejected ones are counted in logs without content.
- **How I'd verify it right after the change** (you watching):
  1. An unauthenticated POST to a webhook path reaches our code and gets "invalid signature".
  2. `/`, `/app`, `/admin`, `/api/app/actions` and `/api/billing/webhooksX` still show the Access sign-in.
  3. A preview URL is still protected.
  4. A Stripe test event is received.
- **Undo:** delete that one Access application, and staging is fully private again.
- **Still unconfirmed:** whether a path application overrides "All traffic" Worker Access on `workers.dev` exactly as documented. The verification above shows it either way. If it doesn't work, the fallback is the provider CLIs forwarding test events from a computer (`stripe listen`, `dodo wh listen`). That's good enough for development, but not a real staging check.
- **Production** is unaffected: it has no "All traffic" Access, and billing there is disabled.

**I'll ask for your approval of this exact change before touching Access**, as decision P4-6.

## 10. Cloudflare resources and costs
- **No new Cloudflare products:**
  - Worker requests for checkout and webhooks;
  - the existing `JOBS` queue and DLQ (about 3 operations per event; Workers Paid includes 1M a month);
  - a few small rows per payment in the core D1;
  - the existing 15-minute cron for reconciliation;
  - no R2 use (no payloads, B7).
- **Expected extra Cloudflare cost: $0.**
- **Provider costs:** none in test mode.
- **Worker size:** I'll measure the added size of the official SDKs. If they're large, I'll call the few REST endpoints directly and keep the official libraries only for signature checks.

## 11. Milestones, time and what you'll do
**Your steps** (one at a time, when we reach them):
1. Create a Stripe account; new accounts start in a sandbox.
2. Create a Dodo Payments account in test mode.
3. Add the test keys and webhook secrets as staging Worker secrets.
4. Approve and then make the Access change (§9).

| | Milestone | Build time (estimate) |
|---|---|---|
| 4.1a | Billing core: tables, packs and prices, orders, webhook inbox (metadata only), queue processing, reconciliation, review actions, partial take-back operation, credit-state queries | 3–4 days |
| 4.1b | Stripe: one-time AED credit packs end to end in test mode, refunds and disputes into the review queue | 2–3 days |
| 4.1c | Dodo: the same flows on the same core, after checking AED support | 2 days |
| 4.1d | Customer billing page and order page; admin Billing section (providers, packs, orders, refunds, review queue, events, reconciliation) | 3–4 days |
| 4.1e | Security review, measurements, browser tests, report, your staging check | 2 days |

About **12–15 working days of build**, plus your dashboard steps and staging checks. Subscriptions are **not** included: they come back as a separate milestone after O-03.

## 12. Open decisions before coding
| # | Decision | My recommendation |
|---|---|---|
| P4-1 | Grant idempotency key = provider **payment** id instead of event id (§5.5) | Approve |
| P4-2 | Rounding for proportional take-back, e.g. a 33% refund of 100 credits | Round **down** (33): never takes back more than paid for; the admin can raise it within the remaining credits |
| P4-3 | What an admin can do with a review action | Approve, lower the amount, or dismiss, each with a reason; never raise above the proposal or the allocation's remaining credits |
| P4-4 | Order page and billing screens built now on design system v1, restyled later in W2/W3 | Approve: needed for testing; final visuals come with the frontend workstreams |
| P4-5 | Buyer email for provider receipts | Let the provider collect it on its own page (we send none), to minimise data |
| P4-6 | Staging Access change (§9) | Decide after reading §9; I won't touch Access before your yes |
| P4-7 | Test credit packs | 100, 500 and 1,000 credits at clearly labelled test AED prices |
| — | Dodo currency (B10) | Reported after the test account check in 4.1c |

**Still open, needed before going live (not for test mode):**
- L1 and VAT;
- O-03 (pricing, expiry, rollover; also unlocks subscriptions);
- customer refund policy and terms of sale (B6);
- your go-live approval;
- a separate production deploy approval.

## Sources (checked 2026-12-16)
- Stripe: [webhooks](https://docs.stripe.com/webhooks), [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [refunds](https://docs.stripe.com/refunds), [disputes](https://docs.stripe.com/disputes/how-disputes-work), [session expiry](https://docs.stripe.com/payments/checkout/managing-limited-inventory), [sandboxes and account setup](https://docs.stripe.com/get-started/account/set-up), [UAE pricing](https://stripe.com/ae/pricing), [UAE products and minimum charge](https://support.stripe.com/questions/what-payments-methods-and-products-are-available-in-the-uae)
- Dodo Payments: [webhooks](https://docs.dodopayments.com/developer-resources/webhooks), [event list](https://docs.dodopayments.com/developer-resources/webhooks/intents/webhook-events-guide), [disputes](https://docs.dodopayments.com/developer-resources/webhooks/intents/dispute.md), [checkout sessions](https://docs.dodopayments.com/developer-resources/checkout-session), [API base URLs and limits](https://docs.dodopayments.com/api-reference/introduction), [refunds API](https://docs.dodopayments.com/api-reference/refunds/post-refunds), [eligible countries](https://docs.dodopayments.com/miscellaneous/accepted-countries-and-territories), [pricing](https://dodopayments.com/pricing)
- Cloudflare: [Access for Workers (hostname/path applications, precedence)](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Access policy actions (Bypass)](https://developers.cloudflare.com/cloudflare-one/policies/access), [application paths](https://developers.cloudflare.com/cloudflare-one/policies/access/app-paths/), [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)
- UAE VAT: [Federal Tax Authority registration](https://tax.gov.ae/en/services/vat.registration.aspx)
