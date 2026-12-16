# Phase 4 proposal: billing and payments (Stripe + Dodo Payments, test mode)

Status: **Proposed** (2026-12-16). No code until the founder approves. Production billing stays disabled; test mode only; no real customer payments.

Scope note: the roadmap's Phase 4 also covers pricing pages, transactional emails, the marketing site and the launch checklist. This proposal covers **billing and payments only** (call it Phase 4.1). The rest gets its own proposal.

## 0. What I checked first
- **Phase 3.4 on today's code:** 435 unit tests pass (`npm run check`); the real-D1 suite (27) and browser suite (24) passed earlier today on the same code (only documentation changed since). Production `main` is `5bd9086` (Phase 2.6a), as recorded.
- **The credit service billing will call** (`src/lib/credits/ledger.ts`, ADR-0007, C-43):
  - `grant()` already accepts `source` (`purchase`, `subscription_monthly`, `subscription_annual`), `billingRef` and an idempotency key;
  - the ledger already allows the actor type `billing`;
  - chargebacks already exist as `revokeLot(mode: "chargeback")`: they take back what's left, record a shortfall, never go negative, and flag the workspace for review.

  So billing can plug in **without changing the ledger's rules**. §5 lists the few additions it needs, and each needs your approval.
- **Permissions:** `billing.manage` already exists and only workspace owners have it.
- **One blocker found:** staging sits entirely behind Cloudflare Access ("All traffic"). Stripe and Dodo can't sign in, so their webhooks can't reach staging today. §9 gives the options.

## 1. Providers (point 1)
Both were re-checked against official sources on 2026-12-16.

| | **Stripe** | **Dodo Payments** |
|---|---|---|
| Role | Payment processor: **UAEGTM is the seller** (our VAT, invoices, refunds, disputes) | **Merchant of Record**: Dodo is the legal seller and handles tax and the chargeback process |
| Fees (live only; test mode is free) | UAE: 2.9% + AED 1.00 per domestic card payment; subscriptions (Billing) +0.7%; Stripe Tax Basic +0.5% if used ([stripe.com/ae/pricing](https://stripe.com/ae/pricing)); dispute fees apply | 4% + 40¢; +1.5% international; +0.5% subscriptions; $1 per refund; $30 per dispute ([dodopayments.com/pricing](https://dodopayments.com/pricing)) |
| UAE merchant | Available in the UAE; minimum charge AED 2.00 | UAE is on Dodo's list of eligible merchant countries |
| Checkout | Hosted Checkout page (we never see card data) | Hosted checkout sessions, `POST /checkouts`; test base `test.dodopayments.com`, live `live.dodopayments.com` |
| Webhook signature | `Stripe-Signature`, HMAC-SHA256 (`v1`), raw body, 5-minute tolerance | Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`; HMAC-SHA256 over `id.timestamp.body`; 5-minute tolerance |
| Retries | Live: up to 3 days. Sandbox: 3 tries over a few hours | Up to 8 attempts over about 28 hours; 30-second timeout |
| Order of events | Not guaranteed; duplicates possible | Not guaranteed; duplicates possible |
| Testing | Sandbox, test cards, Stripe CLI (`stripe trigger`, `stripe listen`), test clocks for renewals | Test mode keys (`dodo_test_…`), dashboard Testing tab sends signed events, `dodo wh listen` |

**Still to confirm in the test accounts while building, not assumed:**
- whether Dodo copies our `metadata` into its webhook payloads (the design doesn't depend on it, see §3);
- whether Dodo can price in AED (its docs list USD, EUR, GBP… with AED shown through "adaptive currency").

**Order of build (P-02, still to confirm):** I recommend building the billing core first, then **Stripe first, Dodo second**. This updates P-02, which put Dodo first. The reason: Stripe's test tooling (CLI triggers, test clocks for renewals, dispute test cards) lets us prove the hardest paths (renewals, refunds, disputes) quickly. Dodo then reuses the same core. Either order works; this only changes which one you can try first.

**Which one to sell with at launch** depends on L1 (your company's jurisdiction) and VAT:
- **With Stripe, UAEGTM is the seller.** UAE VAT registration becomes mandatory above **AED 375,000** of taxable supplies in 12 months, and is optional above **AED 187,500** ([FTA](https://tax.gov.ae/en/services/vat.registration.aspx)). Tax invoices would then be ours.
- **With Dodo, the VAT work is Dodo's**, at a higher fee.

That's your decision with an accountant, and not needed for test mode. The architecture supports both, and an admin switch chooses the default for new purchases (C-12).

## 2. Payment flows (point 2)
**What we sell** (to confirm, B2): credit packs (one-off payments) and subscriptions (monthly or annual, each granting credits). Prices stay test values until O-03.

**One-off credit pack:**
1. **Start:** a workspace owner chooses a pack on `/app/billing`. The server checks `billing.manage`, the launch controls and the billing switch, then creates **our order** (`ord_…`). The order fixes the price version, amount, currency and credits, and carries an idempotency key, so a double-click creates one order.
2. **Checkout:** the server creates the provider's hosted checkout with our order id (Stripe: `client_reference_id` and metadata; Dodo: metadata), stores the provider's session id on the order, and sends the browser to the provider's page.
3. **Back on our site:** the customer returns to `/app/billing/return?order=…`. The page shows the order's status and checks it every few seconds. **The return URL never grants credits** (C-12).
4. **Credits:** they are granted only after a verified webhook (§3), or after our reconciliation job confirms the payment with the provider's API. The owner then sees "Credits added".
5. **Abandoned:** an order nobody paid expires after the provider's session window (Stripe 24 h; Dodo 24 h by default).

**Subscriptions:**
- **Start:** same flow with the provider's subscription mode. Each **paid** invoice or renewal grants that period's credits (`subscription_monthly`).
- **Annual plans:** you pay once; credits arrive **monthly** (D5, approved). Our 15-minute cron grants each month's allocation from our own subscription record, so it doesn't depend on a webhook each month.
- **Changes and payment methods:** upgrade, downgrade, cancel and card changes happen in the provider's hosted customer portal (Stripe Customer Portal, Dodo customer portal). We react to the resulting webhooks. Cancelling stops future periods and never takes back credits already granted.

## 3. From payment to credits in the right workspace (point 3)
```
provider ──webhook──▶ /api/billing/webhooks/<provider>
                        1. read raw body (≤ 256 KB), verify signature + timestamp
                        2. refuse test/live mismatch for this environment
                        3. INSERT webhook_events (provider, event_id) UNIQUE ← duplicates stop here
                        4. queue message {provider, event_id}; reply 200 fast
queue consumer (existing JOBS queue + DLQ)
                        5. fetch the object again from the provider API (source of truth)
                        6. find OUR order/subscription by its id → workspace_id comes from OUR row
                        7. check amount, currency, product and mode against the order's snapshot
                        8. credit service grant(..., idempotency key = billing:<provider>:<payment id>)
                        9. mark event processed; payment row links to the credit lot
```
- **The workspace always comes from our own order or subscription row**, never from the browser or from provider metadata alone. If the provider's reference doesn't match our row, nothing is granted and the event goes to admin review.
- **Re-fetching from the provider API (step 5)** means that even a leaked webhook secret can't create credits: the provider must confirm the payment exists and is paid.
- **Amount checks (step 7):** if the amount, currency or product differs from what we sold (for example a price changed mid-checkout), nothing is granted and it goes to review.
- **The idempotency key is the provider's payment or invoice id, not the event id** (a refinement of ADR-0007's wording). Several different events can describe one payment (Stripe's `checkout.session.completed` and `async_payment_succeeded`, or a webhook plus reconciliation), and this way they still grant once.
- **Reconciliation:** a cron compares open orders and recent provider payments, so a lost webhook still ends in a grant, and a grant without a payment is flagged.

## 4. Duplicates, failures, refunds and chargebacks (point 4)
| Case | What happens |
|---|---|
| Same webhook delivered twice | The unique `(provider, event_id)` row stops the second; processing is idempotent anyway |
| Two events for one payment, or webhook + reconciliation at once | One grant, guarded by the payment-id idempotency key and a database unique key on `(provider, provider_payment_id)` |
| Double-click on "Buy" | Same order (idempotency key); the provider session is reused |
| Customer really pays twice (two separate checkouts) | Both are genuine payments and both grant. The admin sees a "possible duplicate" flag (same workspace, product and amount within 10 minutes) and can refund one |
| One-off payment fails or is cancelled | Order `failed`/`expired`, no credits, owner can retry |
| Subscription renewal fails | No new period credits; existing credits untouched; subscription `past_due`, provider retries (Stripe Smart Retries / Dodo dunning); owner emailed (production only); after final failure `cancelled` |
| Refund (admin in our panel, or in the provider's dashboard) | On the verified refund event, unspent credits from that payment are taken back in proportion to the refunded amount. Anything already spent is recorded as a **shortfall**; the balance never goes negative |
| Refund fails at the provider | Credits stay; the refund is marked failed; admin alerted |
| Dispute opened | The workspace is flagged for review and spending is blocked (existing mechanism); **no credits move yet** |
| Dispute won | The block is lifted (admin confirms) |
| Dispute lost or accepted | Existing chargeback rule: take back what's left of that allocation, record the shortfall, keep the review flag |
| Event arrives for a payment we don't know | Stored, marked `unmatched`, shown to admin; never granted |
| Live event on staging (or test on production) | Refused before storing |

## 5. Credit ledger: proposed additions (your approval needed; no rule changes)
The existing guarantees stay exactly as they are: append-only, never negative, one atomic batch per operation, idempotency keys with request hashes, and database-enforced guards. Billing needs four additions:

1. **Billing can take credits back by itself** (refunds and lost disputes). Today `revokeLot` is admin-only. I propose a billing-actor version, called only from a verified provider event, that is audit-logged and flags the workspace.
   - *Alternative:* billing events create a "pending action" that an admin approves. Safer, but slower and manual.
2. **Partial take-back** (for partial refunds): reverse N credits from one allocation, not the whole lot. It uses the same shortfall and never-negative rules as the chargeback.
3. **The idempotency key is the payment id**, as in §3: a refinement of the ADR-0007 text.
4. **A dispute opened blocks spending without moving credits**, using the existing `spending_blocked` flag. Credits move only if the dispute is lost.

Grants for purchases and subscriptions use the existing sources and the admin allocation rules (expiry per source). Expiry and rollover for subscription credits are still open (D2, D3 under O-03); test values until then.

## 6. Admin controls (point 5)
New **Admin → Billing** section, with every change audit-logged and every money action needing a reason:
- **Providers:**
  - enable or disable each provider;
  - choose the default for **new** purchases (existing subscriptions stay where they are, C-12);
  - a test/live mode badge (live is locked in code);
  - whether each secret is set (never its value, P-03);
  - a "Test connection" button that calls the provider's API with the test key;
  - the webhook URL to copy, and the last event received.
- **Products & prices:** credit packs and plans, versioned like credit prices, mapped to each provider's product and price ids, all marked "test value".
- **Transactions:** orders, payments, subscriptions, refunds and disputes, with filters by workspace, provider, status and date. Detail pages link to the credit lot and ledger entries. Actions:
  - **Refund** (full or partial) through the provider API, with confirmation;
  - **Retry processing** for a failed event;
  - **Resolve review** (lift a dispute block, dismiss a duplicate flag).
- **Webhook events:** type, status (received, processed, ignored, unmatched, failed), attempts and the last error, without personal data.
- **Reconciliation:** provider payments compared with our grants, mismatches listed.
- **System health:** billing kill switch state, the production lock, pending reviews, failed events.

**Customer side** (owners only), `/app/billing`:
- packs and plans with prices marked as test;
- the current subscription, with a "Manage" link to the provider portal;
- payment history with the provider's receipts and invoices;
- order status after checkout.

Members don't see billing.

## 7. Security and isolation (point 6)
- **Webhooks:**
  - only `POST /api/billing/webhooks/stripe` and `…/dodo`;
  - read the raw body with a size cap;
  - verify the signature with the official method: Stripe's `constructEventAsync` (Web Crypto, which works on Workers) and the Standard Webhooks verifier for Dodo;
  - constant-time comparison and a 5-minute tolerance;
  - two secrets accepted during rotation;
  - anything unsigned, stale or malformed is refused.
- **Verification:**
  - every grant is confirmed again with the provider's API;
  - the test or live mode of each event must match the environment;
  - live keys (`sk_live_`, `rk_live_`, `dodo_live_`) are refused by code anywhere unless `APP_ENV=production` **and** a code constant `BILLING_LIVE_APPROVED` (false) has been changed by an approved commit. This is the same pattern as reveals.
- **Card data:** none. Hosted checkout and portals only, so card handling stays with the providers. No Stripe.js on our pages, so no CSP change.
- **Isolation:**
  - only an owner (`billing.manage`) can start a checkout or open the portal;
  - the provider customer belongs to the **workspace**, one per provider;
  - every billing row carries `workspace_id`, and every read goes through `authorize()`;
  - a customer can never see another workspace's orders or receipts.
- **Secrets:**
  - stored only in Worker secrets: `STRIPE_SECRET_KEY` (recommend a restricted `rk_test_` key), `STRIPE_WEBHOOK_SECRET`, `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`;
  - staging and production keep separate secrets;
  - never in the repo, the logs or the chat.
- **Personal data:**
  - D1 keeps ids, amounts, status and dates;
  - provider payloads, which can contain a name, email or address, are kept only in **private R2 (EU)** for 90 days to help with support and disputes (proposal; you decide), then deleted;
  - logs carry ids only.
- **Abuse:** checkout creation is rate limited per workspace; the webhook endpoints do only cheap work before verification.

## 8. Testing (point 7)
- **Unit tests:**
  - signature verification for both providers (valid, forged, stale, replayed, wrong secret, rotated secret), using the published test vectors;
  - event mapping and order state machines;
  - amount, currency and mode checks;
  - proportional refund maths;
  - dispute flows; duplicate detection; the live-key refusal;
  - credit additions (§5).
- **Real D1 engine:**
  - 20 copies of the same webhook at once → one grant;
  - webhook and reconciliation racing;
  - refund after partial spending (shortfall, never negative);
  - chargeback after full spending;
  - renewals and the annual monthly drip;
  - migrations upgraded with data present.
- **Browser tests (local, CI):** checkout start, return page, credits appearing, owner-only access, member refused, cross-workspace refused. Provider calls are replaced by a local fake that signs events with a test secret, so CI never calls Stripe or Dodo.
- **Provider test mode on staging (you and me):**
  - Stripe test cards for success (`4242 4242 4242 4242`), decline, 3-D Secure and dispute (from Stripe's testing page);
  - `stripe trigger` for refunds and disputes;
  - test clocks to fast-forward renewals and failed renewals;
  - Dodo test mode and its dashboard Testing tab for signed events.
- **Security review** of the webhook endpoints, plus a check that no secret or payload reaches the logs.

## 9. Cloudflare resources and costs (point 8)
- **No new Cloudflare products.** Webhooks and checkout are ordinary Worker requests. Processing uses the existing `JOBS` queue and DLQ (about 3 operations per message; Workers Paid includes 1M a month, [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)). Data goes in the core D1 (a few rows per payment), the payloads in the existing private R2 bucket (kilobytes), and the drip and reconciliation run on the existing 15-minute cron. **Expected extra Cloudflare cost: $0.**
- **Provider costs:** none in test mode. Live fees (§1) apply only after your go-live approval.
- **Bundle size:** the official Stripe and Dodo SDKs add code to the Worker. I'll measure it. If it's large, I'll call their REST APIs directly for the few calls we need and keep the official libraries only for signature checks.
- **Staging webhook access (dependency):** staging is fully behind Cloudflare Access, so providers can't reach it. The options:
  - **(a) recommended:** an Access **bypass** for the two webhook paths only. To be confirmed it's possible with Worker Access on `workers.dev`. The endpoints themselves are safe because they accept only signed events.
  - **(b)** give staging its own subdomain (e.g. `staging.uaegtm.com`) with a path-based Access setup.
  - **(c)** the provider CLIs forward events from a computer while testing (`stripe listen`, `dodo wh listen`). That's good enough for development, but not a real staging check.

  Each is a dashboard step for you, one at a time.

## 10. Dependencies, milestones and time (point 9)
**You'll need to** (one dashboard step at a time, when we get there):
1. Create a Stripe account. New accounts start in a sandbox; business verification is only needed for live payments.
2. Create a Dodo Payments account and use test mode.
3. Add the test keys and webhook secrets as staging Worker secrets.
4. Approve the staging webhook access option (§9).

Not needed for test mode, but needed before any real payment:
- L1 (company and jurisdiction) and the VAT position;
- O-03 (real prices, plans, expiry);
- a refund policy and terms of sale on the site;
- your explicit go-live approval;
- a separate production deploy approval.

**Milestones** (each ends with tests and a staging check by you):
| | Milestone | Build time (estimate) |
|---|---|---|
| 4.1a | Billing core: tables, products and prices, orders, webhook inbox, queue processing, reconciliation, credit additions (§5), admin read-only views | 3–4 days |
| 4.1b | Stripe: credit packs end to end in test mode (checkout, return page, grant, refunds, disputes) | 2–3 days |
| 4.1c | Stripe subscriptions: monthly and annual (drip), renewals, failures, customer portal | 2–3 days |
| 4.1d | Dodo: the same flows on the same core | 2–3 days |
| 4.1e | Admin money actions (refund, retry, resolve), reconciliation view, security review, measurements, report | 2 days |

**About 11–15 working days of build**, plus the time your dashboard steps and staging checks take. These estimates assume no surprises in the providers' test environments. I'll report early if one appears.

## 11. Decisions for you
| # | Decision | My recommendation |
|---|---|---|
| B1 | Build order | Core → Stripe → Dodo (updates P-02, which put Dodo first) |
| B2 | What to sell at launch | Credit packs first, subscriptions in the same phase (both use the same core) |
| B3 | Billing can take credits back by itself on verified refunds or lost disputes (§5.1) | Yes, audit-logged and flagged, or choose admin approval |
| B4 | Partial take-back for partial refunds (§5.2) | Yes |
| B5 | Dispute opened: block spending only; move credits when lost (§5.4) | Yes |
| B6 | Customer refund policy for credit packs | Commercial and legal: e.g. unspent packs within 14 days, otherwise at admin discretion |
| B7 | Keep provider payloads in private R2 for 90 days | Yes (or another period, or not at all) |
| B8 | Staging webhook access (§9) | Option (a) |
| B9 | Confirm P-03 (secrets in Worker secrets, never typed into the admin) | Yes |
| B10 | Currency per provider | AED on Stripe; Dodo in whatever it supports (USD, AED if available) |

Boundaries kept throughout:
- production billing stays disabled, enforced by code and the admin switch;
- test mode only, with live keys refused by code;
- no real payments;
- credit-ledger additions only after your answer on B3–B5;
- no other ledger rule changes.

## Sources (checked 2026-12-16)
- Stripe: [webhooks](https://docs.stripe.com/webhooks), [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks), [refunds](https://docs.stripe.com/refunds), [disputes](https://docs.stripe.com/disputes/how-disputes-work), [session expiry](https://docs.stripe.com/payments/checkout/managing-limited-inventory), [sandboxes and account setup](https://docs.stripe.com/get-started/account/set-up), [UAE pricing](https://stripe.com/ae/pricing), [UAE products and minimum charge](https://support.stripe.com/questions/what-payments-methods-and-products-are-available-in-the-uae)
- Dodo Payments: [webhooks](https://docs.dodopayments.com/developer-resources/webhooks), [event list](https://docs.dodopayments.com/developer-resources/webhooks/intents/webhook-events-guide), [disputes](https://docs.dodopayments.com/developer-resources/webhooks/intents/dispute.md), [checkout sessions](https://docs.dodopayments.com/developer-resources/checkout-session), [API base URLs and limits](https://docs.dodopayments.com/api-reference/introduction), [refunds API](https://docs.dodopayments.com/api-reference/refunds/post-refunds), [eligible countries](https://docs.dodopayments.com/miscellaneous/accepted-countries-and-territories), [pricing](https://dodopayments.com/pricing)
- Cloudflare: [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/); Stripe SDK on Workers: [OpenNext how-to](https://opennext.js.org/cloudflare/howtos/stripeAPI)
- UAE VAT: [Federal Tax Authority registration](https://tax.gov.ae/en/services/vat.registration.aspx)
