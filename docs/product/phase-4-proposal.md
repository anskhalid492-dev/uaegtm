# Phase 4.1 proposal: billing and payments (Stripe + Dodo Payments, test mode)

Status: **Confirmed scope (C-61, 2026-12-16)**: backend 4.1a–c, 4.1e may proceed on staging, tracked in [phase-4.1-checklist.md](phase-4.1-checklist.md). The §9 Access rule is approved in principle only and is **not applied** until the pre-checks are reported and the founder confirms immediately before. Billing UI (4.1d) waits for the W0 frontend foundation. Production not approved. (v1 → C-59, v2 → C-60, v3 → C-61.)

**Boundaries throughout:**
- production billing disabled; test mode only;
- no live provider credentials;
- no real payments;
- no credit-ledger rule changes without approval;
- subscriptions deferred.

The **marketing website (W1), customer application (W2) and admin dashboard (W3)** are separate frontend workstreams, tracked separately from backend completion (roadmap).

## 0. Founder decisions this version follows
**C-59 (on v1):**

| # | Decision |
|---|---|
| B1 | Billing core → Stripe → Dodo |
| B2 | One-time credit purchases only; subscription-ready architecture; subscriptions deferred until O-03; none in the customer experience |
| B3 | Verified refunds and lost disputes create an admin review action; an admin approves any deduction; ledger rules unchanged |
| B4 | Proportional take-back for partial refunds, subject to admin approval |
| B5 | Spending blocked when a dispute opens; deduction only after loss **and** admin approval |
| B6 | No customer refund policy yet; configurable |
| B7 | No stored webhook payloads; essential metadata only |
| B8 | Staging Access bypass for the two webhook endpoints, investigated first; no change before explained and approved |
| B9 | Credentials only in Worker secrets |
| B10 | Stripe in AED; Dodo's currency after verifying AED in its test account |

**C-60 (on v2):**

| # | Decision |
|---|---|
| P4-1 | Idempotency key = **provider + payment id**. Before any grant, verify the payment, order, workspace, amount, currency and environment. Several notifications for one payment never grant twice |
| P4-2 | Round take-backs **down**, calculated against **cumulative** refunded amounts and previous take-backs, so several partial refunds never drift; never more than the proportional amount (§5.3) |
| P4-3 | Admins approve, reduce or dismiss a proposed take-back with a mandatory reason. Every decision goes into an **append-only** trail (admin, proposed amount, approved amount, reason, timestamp). Never above the proposal; never against ledger rules |
| P4-4 | **No billing screens on a temporary design system.** Billing UI stays in Phase 4's scope but is built inside the shared UAEGTM frontend design system as reusable components, with no throwaway frontend work (§6) |
| P4-5 | Stripe or Dodo collect the buyer's email on their hosted checkout. We send no customer email or other unneeded personal data, and store only the payment data the application needs |
| P4-6 | Approach approved in principle; **no Access change yet**. Document the exact rule (§9); confirm it can't match preview or production traffic; then run the staging checks. The webhooks must reject invalid signatures, wrong methods, replays, and malformed or oversized requests. No production Access changes |
| P4-7 | Test packs of 100, 500 and 1,000 credits with clearly labelled **test** AED prices, never shown as live commercial prices |

## 1. What I checked first
- **Phase 3.4 on today's code:** `npm run check` passes all 435 tests. The real-D1 suite (27) and browser suite (24) passed earlier today on the same code. Production `main` is `5bd9086`.
- **The credit service already provides** `grant()` (`purchase` source, `billingRef`, idempotency key), the `billing` actor, the workspace flags `spending_blocked` / `review_status`, and admin `revokeLot` with shortfall and never-negative guards. `billing.manage` is owner-only.
- **Only the admin area checks Access in our code** (`src/lib/admin/access.ts`). Everything else on staging relies on Access at Cloudflare's edge.

## 2. Providers
Checked on 2026-12-16; links in Sources.

| | **Stripe** | **Dodo Payments** |
|---|---|---|
| Role | Payment processor: UAEGTM is the seller | Merchant of Record: Dodo is the legal seller and handles tax and chargebacks |
| Live fees (test mode free) | UAE: 2.9% + AED 1.00 per domestic card payment; dispute fees | 4% + 40¢; +1.5% international; $1 per refund; $30 per dispute |
| UAE | Available; minimum charge AED 2.00 | UAE is an eligible merchant country |
| Checkout | Hosted; session expires after 24 h by default | Hosted (`POST /checkouts`); 24 h by default |
| Webhook signature | `Stripe-Signature`, HMAC-SHA256 `v1`, raw body, 5-min tolerance | Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`), HMAC-SHA256, 5-min tolerance |
| Retries | Live: up to 3 days; sandbox: 3 over a few hours | Up to 8 attempts over about 28 hours |
| Test tools | Sandbox (new accounts start there), test cards, Stripe CLI | Test-mode keys, signed test events from the dashboard, `dodo wh listen` |

Checked in the Dodo test account during 4.1c: AED pricing (B10), and what its payment object contains (the design doesn't rely on metadata).

**Before any real payment, not needed for test mode:**
- L1, and VAT (with Stripe UAEGTM is the seller; registration is mandatory above AED 375,000 a year and optional above AED 187,500);
- O-03;
- terms of sale and a refund policy (B6);
- go-live approval;
- production deploy approval.

## 3. One-time credit purchase: payment to credits
```
owner clicks "Buy" ─▶ POST /api/app/actions  billing.checkout
   server: billing.manage + launch controls + billing switch + per-workspace rate limit
   creates OUR order ord_… (pack, test-price version, AED amount, credits, environment; idempotency key)
   creates the provider's hosted checkout with our order id only (no email, no name: P4-5)
customer pays on the provider's page (the provider collects the email for its receipt)
   ─▶ returns to /app/billing/orders/ord_…  (status only, "Confirming your payment…")

provider ─webhook─▶ POST /api/billing/webhooks/<stripe|dodo>   (rules in §7.1)
   verify → store metadata only (provider, event id, type, object ids, time) UNIQUE(provider, event_id)
   → queue {provider, event id} → 200
queue consumer (existing JOBS queue + DLQ)
   1. fetch the payment from the provider API
   2. VERIFY all of: payment succeeded · our order exists · workspace = order's workspace ·
      amount = order amount · currency = order currency · mode (test) = this environment
   3. grant(source "purchase", actor billing, billingRef = our payment id,
            idempotency key = billing:<provider>:<provider payment id>)       (P4-1)
   4. order → paid; payment row (UNIQUE(provider, provider_payment_id)) → credit lot
   any check fails → nothing granted; order "needs review"; admin sees why
reconciliation (existing 15-minute cron): open orders checked with the provider API
```
- **Nothing shows as successful early.** The customer sees "Paid · N credits added" only after step 4 has committed. A redirect, a success URL or a browser message never shows success or credits.
- **Several notifications for one payment grant once.** Webhook retries, two event types, or a webhook and reconciliation running together all hit the same idempotency key and the unique payment row (P4-1).
- **Subscription-ready, not subscriptions.** Products carry a `kind` (only `credit_pack` exists), and payments aren't tied only to one-off orders. There are no subscription tables, events, screens or provider products. Any subscription event that arrives is stored as metadata and marked "ignored".

## 4. Duplicates, failures, refunds and disputes
| Case | What happens |
|---|---|
| Same webhook delivered twice, or a replay | Second copy has no effect (unique event id); a replay outside 5 minutes fails the signature check (§7.1) |
| Several events for one payment, or webhook + reconciliation | One grant (P4-1) |
| Double-click on "Buy" | Same order, same provider session |
| Two genuine separate payments | Both grant; flagged "possible duplicate" for an admin (same workspace, pack and amount within 10 minutes) |
| Payment failed, cancelled or expired | Order shows that status; no credits |
| Refund (admin in our panel, or the provider's dashboard) | After the provider confirms it: order shows "Refunded" / "Partially refunded"; a **review action** proposes the take-back calculated as in §5.3; no credits move until an admin decides |
| Refund fails at the provider | "Refund failed"; no review action; admin alerted |
| Dispute opened | Spending blocked at once (existing flag); review action opened; no credits move |
| Dispute won | Review action proposes lifting the block; admin confirms |
| Dispute lost / accepted | Review action proposes the chargeback deduction (existing rule: take back what's left of that purchase, shortfall recorded); admin decides; block stays until an admin lifts it |
| Unknown payment | Stored as metadata, "unmatched", shown to admins, never granted |
| Live-mode event on staging | Refused |

## 5. Credit ledger
**Unchanged:**
- append-only;
- never negative;
- one atomic batch per operation;
- idempotency keys with request hashes;
- database guards;
- shortfalls recorded;
- every admin action needs a reason and is audit-logged.

Billing never deducts credits by itself.

### 5.1 What billing adds (all approved in principle: B3–B5, P4-1–P4-3)
1. **Purchase grants:** existing `grant()`; key `billing:<provider>:<provider payment id>` (P4-1).
2. **Review actions:** a `billing_reviews` table, outside the ledger. Each review carries its type (take-back, lift block, duplicate check), the payment, the proposed credits and the calculation inputs.
3. **Decisions trail:** a `billing_review_decisions` table, append-only with database triggers that reject UPDATE and DELETE, like the ledger history (P4-3). Each row holds the review, the admin, the decision (approve / reduce / dismiss), the **original proposed amount**, the **approved amount**, the reason (required, 3–500 characters) and a timestamp. Each decision also writes the admin audit log. An approved amount can never exceed the proposal; the database refuses it.
4. **Partial take-back:** the one new admin credit operation (B4). It takes N credits from one purchase allocation, using `revokeLot`'s guards: at most what's left, the rest recorded as a shortfall, never negative, one atomic batch. Its credit entry links to the review decision.
5. **Dispute block:** the billing system sets the existing `spending_blocked` / `review_status` (B5). Lifting it is an admin decision through the review queue.

### 5.2 Not changing
- No automatic deductions.
- No negative balances.
- No edits to history.
- No change to how credits are spent, held, expired or refunded for failed jobs.

### 5.3 Take-back calculation (P4-2)
For one purchase:
- **G** = credits granted
- **P** = amount paid
- **R** = cumulative amount refunded so far (all confirmed refunds)
- **A** = credits already taken back by approved decisions for this purchase
- **W** = credits an admin deliberately waived on earlier reviews (proposed minus approved, including dismissals)
- **O** = credits proposed in reviews still open

```
cap      = floor(G × R ÷ P)                          ← proportional, rounded down, on the cumulative refund
proposal = max(0, cap − A − W − O)
```
- **No rounding drift.** The cap is recomputed from cumulative totals at each refund. Two 50% refunds of an odd number of credits therefore end at exactly `floor(G × 100%) = G`, not two rounded-down halves.
- **Never more than the proportional amount:** A + W + O never exceeds the cap.
- **An admin's earlier reduction sticks.** It counts in W, so a later partial refund doesn't propose it again. An admin can still decide differently on the later review, within that review's proposal.
- **What's left:** the deduction itself is capped at what's left in the allocation; anything above that is recorded as a shortfall (existing rule).

Tested with several partial-refund sequences, including odd amounts and mid-way spending.

## 6. Billing UI inside the shared frontend design system (P4-4)
**What changes from v2:** no billing screens on the current design system v1.
- The billing UI is built as **reusable components of the shared UAEGTM frontend design system** that W1–W3 will use.
- It is **built after that design system's foundation exists**, with nothing temporary in between.

**What this means in practice:**
1. **Backend first.** Phase 4.1 ships its backend (4.1a–4.1c, §11) with no customer billing pages, and no throwaway screens. It's verified by automated tests (including browser-level tests that drive the flow through the server API with a fake provider) and by provider test events on staging. Only an admin can start a staging test purchase, through a server-only endpoint used by the tests, with no UI.
2. **The billing UI is a frontend milestone (4.1d).** It's built when the shared design system's foundation exists, meaning W0 below: tokens, layout, typography and base components agreed with you. It's delivered as reusable components, for example:
   - `CreditBalanceSummary` (available / purchased / consumed);
   - `MoneyAmount` (AED, test-price label);
   - `PaymentStatusBadge`;
   - `PaymentsTable`;
   - `CreditPackCard`;
   - `OrderStatusPanel` ("Confirming…" → "Paid · N credits added");
   - `ReviewDecisionDialog`.

   Pages: customer `/app/billing` and the order page; admin Billing section.
3. **Tracked separately.** The roadmap tracks frontend completion apart from backend completion. Phase 4.1 backend can be "complete" while the 4.1d UI waits for W0.

**What the UI must show** (requirements for 4.1d, unchanged from v2):
- **Credit figures, kept separate:** available credits (spendable now), purchased credits (from verified purchases), consumed credits (spent).
- **Payment states:**
  - Confirming: no credits shown as added;
  - Paid · N credits added: only after the grant;
  - Payment failed / Expired / Cancelled;
  - Refunded / Partially refunded: credit adjustment shown only after an admin's decision;
  - Under review.
- **Test labels:** test packs say "Test price" everywhere, and live prices can't exist while `BILLING_LIVE_APPROVED` is false (P4-7).
- **Not shown:** subscriptions, refund policy, refund requests.
- **Admin:**
  - providers (secret status set / not set only);
  - packs and test prices;
  - orders and payments;
  - refunds;
  - review queue with decisions;
  - webhook events;
  - reconciliation;
  - health.

**New dependency, W0: frontend foundation.** This is the first step of the frontend workstreams and needs its own short proposal: design direction, tokens, layout system and base components, reviewed by you. Today's design system v1 (Phase 2.1) is still awaiting your review and can be W0's starting point, or be replaced; that's your call in W0.

## 7. Security, isolation and personal data
### 7.1 Webhook endpoints: what they reject (P4-6)
Only `POST /api/billing/webhooks/stripe` and `POST /api/billing/webhooks/dodo`. Checks run in this order, cheapest first, and nothing is stored before step 6:

| # | Check | Response |
|---|---|---|
| 1 | Method isn't POST | **405**, no body |
| 2 | Not `application/json`, or a `Content-Length` above 256 KB, or a body that grows past 256 KB while reading | **415** / **413** |
| 3 | Missing or malformed signature headers | **400** |
| 4 | Timestamp more than 5 minutes from now (stale replay) | **400** |
| 5 | Signature doesn't match (constant-time; current secret or the previous one during rotation) | **400** |
| 6 | Body isn't valid JSON or lacks the event id and type | **400** |
| 7 | Event mode ≠ environment (a live event on staging) | **400** |
| 8 | Event id already stored (provider retry, or a replay inside 5 minutes) | **200**, no effect |

- **Why step 8 returns 200:** providers legitimately resend the same event, with the same id and a new signature, until they get a 2xx. Rejecting it would make them retry for days. A replayed copy therefore succeeds as a no-op: nothing is processed twice and no credits move.
- **Per-IP rate limit:** a workers.dev address can't use zone WAF rules, so our code limits requests per IP before verification.
- **No data returned:** responses never include details beyond the status.
- **Logs:** ids and the check that failed only.

### 7.2 Other safeguards
- Every grant is verified with the provider API (§3).
- Live keys (`sk_live_`, `rk_live_`, `dodo_live_`) are refused unless `APP_ENV=production` **and** an approved commit has changed `BILLING_LIVE_APPROVED` (false).
- **No card data:** hosted pages only.
- **Isolation:**
  - owners only (`billing.manage`);
  - every billing row has `workspace_id`;
  - reads go through `authorize()`;
  - the workspace always comes from our order row.
- **Personal data (B7, P4-5):**
  - We send providers our order id and the pack, never the customer's email or name.
  - We don't create provider customer records for one-time purchases.
  - **Stored in D1:** provider and event ids, event types, our order, payment, refund, dispute and review ids, amounts, currency, statuses and timestamps.
  - **Never stored:** payloads, names, emails, addresses or card details.
  - Logs carry ids only.
- **Secrets:** Worker secrets only: `STRIPE_SECRET_KEY` (restricted `rk_test_`), `STRIPE_WEBHOOK_SECRET`, `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`; per environment; never in the repo, the logs, the chat or the admin interface.

## 8. Testing
- **Unit tests:**
  - every row of §7.1, for both providers (method, content type, size, missing, stale and forged signatures, rotated secret, malformed body, mode mismatch, duplicate);
  - the P4-1 verification list (each check failing on its own);
  - the take-back formula (§5.3) over several refund sequences;
  - append-only decisions; approved ≤ proposed;
  - live-key refusal;
  - test-price labelling.
- **Real D1 engine:**
  - 20 copies of one webhook at once → one grant;
  - webhook and reconciliation racing;
  - partial take-backs with spending in between (shortfall, never negative);
  - the decisions table refuses UPDATE and DELETE;
  - dispute block;
  - migrations upgraded with data present.
- **Server-level end-to-end (no UI):** order → fake signed webhook → grant; failures; refund → review → decision → ledger. CI never calls the real providers.
- **Staging, provider test mode:**
  - Stripe test cards (success `4242 4242 4242 4242`, decline, 3-D Secure, dispute);
  - `stripe trigger` for refunds and disputes;
  - Dodo's signed test events;
  - purchases started through the admin-only test endpoint until 4.1d.
- **Browser tests for the billing UI** arrive with 4.1d.
- **Security review** of the webhook endpoints, plus a check that no payload, personal value or secret is stored or logged.

## 9. Staging Access change: the exact rule (P4-6, **applied 2026-12-17**, C-63)
**Nothing will be changed until you confirm this section.** Production Access is never touched.

| Item | Value |
|---|---|
| Where | Cloudflare dashboard → Zero Trust → Access → Applications → Add an application → **Self-hosted** |
| Application name | `UAEGTM staging billing webhooks (bypass)` |
| Application domain (hostname) | `uaegtm-staging.uaegtm.workers.dev`: exact hostname, **no wildcard subdomain** |
| Path | `api/billing/webhooks/*` |
| Policy | One policy, action **Bypass**, Include → **Everyone** |
| Everything else | Unchanged: the existing Worker Access ("All traffic") on `uaegtm-staging` stays exactly as it is |

**What becomes publicly reachable:**
- URLs on that exact hostname whose path starts with `/api/billing/webhooks/`. Cloudflare's path rules say a wildcard like this covers the paths under it, but not `/api/billing/webhooks` itself.
- Our code serves only two routes there: `/stripe` and `/dodo`. Anything else under that prefix is a 404 from our app, and a test fails the build if another route is ever added there.

**What stays protected (Access sign-in still required):**
- everything else on `uaegtm-staging.uaegtm.workers.dev`: `/`, `/app`, `/admin`, `/api/app/*`, `/api/admin/*`, `/api/auth/*`, `/api/health`, and `/api/billing/webhooks` without a trailing path;
- **all preview URLs** (`<branch>-uaegtm-staging.uaegtm.workers.dev`);
- the rest of the account.

**Why it can't match preview or production traffic:**
- Access matches the application's hostname exactly. A subdomain wildcard would only cover one level, and we use none.
- **Preview URLs** have different hostnames (`<branch>-uaegtm-staging…`), so the rule doesn't apply to them.
- **Production** is `uaegtm.com` / `www.uaegtm.com`, a different hostname and zone. The production Worker's own workers.dev hostname, if enabled, is `uaegtm.uaegtm.workers.dev`, which is also different.
- The staging checks below confirm this.

**Logging impact:**
- Bypass turns off Access enforcement, so Access no longer records requests on those paths. Cloudflare suggests Service Auth when you need enforcement and logging, but providers can't present Access credentials.
- **Our replacement:** every accepted event is stored as metadata, rejected requests are counted by reason in Worker logs with no body or headers, and Worker request metrics still apply.

**Staging checks**, run right after the change with you watching (the webhook code must be deployed first):
1. `POST` with no signature to `/api/billing/webhooks/stripe` returns **400** from our code, with no Access sign-in page.
2. `GET` to that URL returns **405**.
3. An oversized body returns **413**, and a wrong content type **415**.
4. A valid test event from Stripe's sandbox is received and stored once. Re-sending the same event returns **200** with no second effect.
5. A captured signed request resent after 5 minutes returns **400**.
6. `/`, `/app`, `/admin`, `/api/app/actions`, `/api/health`, `/api/billing/webhooks` and `/api/billing/webhooksX` still show the Access sign-in.
7. Upper-case variants (`/API/BILLING/WEBHOOKS/stripe`) either show Access or reach our app as a 404, never a working endpoint.
8. A preview URL `…/api/billing/webhooks/stripe` still shows the Access sign-in.
9. Production is unchanged: no new Access application refers to `uaegtm.com`.

**Rollback** (one step, takes effect within moments): Zero Trust → Access → Applications → `UAEGTM staging billing webhooks (bypass)` → Delete. Staging is then fully private again.

**If check 1 shows the Access sign-in page** (the rule doesn't override Worker Access), we delete the rule and use the fallback: provider CLIs forwarding test events from a computer. That's good for development, but not a full staging check. I'll report it rather than try other Access changes.

## 10. Cloudflare resources and costs
- **No new Cloudflare products:** Worker requests, the existing `JOBS` queue and DLQ (about 3 operations per event; Workers Paid includes 1M a month), small rows in the core D1, the existing 15-minute cron, and no R2 use.
- **Expected extra cost: $0.**
- **Provider costs:** none in test mode.
- **Worker size:** I'll measure the SDKs' added size. If they're large, I'll call the REST APIs directly and keep the official libraries for signature checks.

## 11. Final implementation scope (for your confirmation)
**Backend: Phase 4.1** (tracked as backend)

| | Milestone | Includes | Estimate |
|---|---|---|---|
| 4.1a | Billing core | Migrations (packs, test prices, orders, payments, refunds, disputes, webhook events (metadata), reviews, append-only decisions); order creation action; webhook endpoints with all §7.1 checks; queue processing with P4-1 verification; reconciliation; review queue logic and decisions; partial take-back operation; credit-state queries; admin-only test-purchase endpoint; live-key lock | 4–5 days |
| 4.1b | Stripe adapter | Hosted checkout (AED, test packs 100/500/1,000), payment re-fetch, refunds via API, refund and dispute events into reviews, sandbox tests | 2–3 days |
| 4.1c | Dodo adapter | Same flows; AED support checked and reported (B10) | 2 days |
| 4.1e | Hardening | Security review, D1 concurrency tests, measurements, report, your staging check (server-level and provider test events) | 2 days |

**Frontend: billing UI** (tracked as frontend, inside W2/W3)

| | Milestone | Depends on | Estimate |
|---|---|---|---|
| 4.1d | Reusable billing components + customer billing and order pages + admin Billing section, with browser tests | **W0 frontend foundation** approved and built | 3–4 days after W0 |

**Not in scope:**
- subscriptions;
- a customer refund policy;
- live payments;
- production deploy;
- production Access;
- the marketing site, and the rest of W1–W3.

## 12. Dependencies
**Your steps** (one at a time, when we reach them):
1. Confirm this document (scope §11, this list, the Access rule §9).
2. Create a Stripe account; new accounts start in a sandbox.
3. Add the Stripe test keys and webhook secret as staging Worker secrets.
4. Make the Access change in §9, with me guiding, after the webhook code is on staging; then we run the checks.
5. Create a Dodo account in test mode, and add its test key and webhook secret (for 4.1c).

**For the billing UI (4.1d):** W0 frontend foundation. This is a separate proposal I'll prepare, covering design direction, tokens, layout and base components, and your review of design system v1 as a possible starting point.

**Before any live payment:** L1, VAT, O-03, terms of sale, refund policy, go-live approval, production deploy approval.

## 13. Open decisions
| # | Decision | Status |
|---|---|---|
| — | Confirm §11 scope, §12 dependencies and the §9 Access rule | **Needed before coding** |
| W0 | Start the frontend foundation proposal (needed before 4.1d) | Needed before the billing UI, not before the backend |
| B10 | Dodo currency | After the 4.1c test-account check |
| Live | L1, VAT, O-03, refund policy, terms, go-live, production deploy | Before any real payment |

## Sources (checked 2026-12-16)
- Stripe: [webhooks](https://docs.stripe.com/webhooks), [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [refunds](https://docs.stripe.com/refunds), [disputes](https://docs.stripe.com/disputes/how-disputes-work), [session expiry](https://docs.stripe.com/payments/checkout/managing-limited-inventory), [sandboxes and account setup](https://docs.stripe.com/get-started/account/set-up), [UAE pricing](https://stripe.com/ae/pricing), [UAE products and minimum charge](https://support.stripe.com/questions/what-payments-methods-and-products-are-available-in-the-uae)
- Dodo Payments: [webhooks](https://docs.dodopayments.com/developer-resources/webhooks), [event list](https://docs.dodopayments.com/developer-resources/webhooks/intents/webhook-events-guide), [disputes](https://docs.dodopayments.com/developer-resources/webhooks/intents/dispute.md), [checkout sessions](https://docs.dodopayments.com/developer-resources/checkout-session), [API base URLs and limits](https://docs.dodopayments.com/api-reference/introduction), [refunds API](https://docs.dodopayments.com/api-reference/refunds/post-refunds), [eligible countries](https://docs.dodopayments.com/miscellaneous/accepted-countries-and-territories), [pricing](https://dodopayments.com/pricing)
- Cloudflare: [Access for Workers (hostname/path applications, precedence)](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Access policy actions (Bypass)](https://developers.cloudflare.com/cloudflare-one/policies/access), [application paths and wildcards](https://developers.cloudflare.com/cloudflare-one/policies/access/app-paths/), [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)
- UAE VAT: [Federal Tax Authority registration](https://tax.gov.ae/en/services/vat.registration.aspx)
