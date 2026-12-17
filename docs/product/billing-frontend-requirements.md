# Billing frontend requirements (4.1d)

**Status:** Proposed (2026-12-17). **Document only: no screens are built.** Built after the founder approves W0 ([proposal](../frontend/w0-design-system-proposal.md)), using W0 components only (P4-4). No temporary or test-only purchase screens.

## 1. Scope

**In:**
- pay-as-you-go one-time credit packs, paid on Stripe Checkout (hosted by Stripe);
- the customer's credit balance and figures;
- payment states, purchase history and confirmation.

**Out:**
- subscriptions, recurring billing and plan screens (deferred, B1);
- Dodo (not integrated: never shown as a payment method);
- invoices, VAT lines and saved cards (open decisions; see §8).

## 2. Where it lives

| Place | Content |
|---|---|
| `/app/credits` (extends today's "Credits & usage" page) | Balance figures, Buy credits, purchase history, existing usage and allocations |
| App sidebar (exists) | Balance; link to Credits; small "Buy credits" for owners |
| Return page: `/app/credits?order=<id>` | Payment status after Stripe sends the buyer back (replaces today's `/app?billing_order=`) |
| Low-balance and blocked moments (reveal, export) | A link to Buy credits, shown to owners only |

## 3. Who sees what (server-checked, never by hiding buttons)

| Role | Balance and figures | Buy | Purchase history |
|---|---|---|---|
| Owner | ✅ | ✅ (`billing.manage`) | ✅ |
| Admin | ✅ | ❌ (decision D-B1) | ✅ amounts and status, no payment details |
| Member | Available balance and own usage (as today) | ❌ | ❌ |

Everyone sees the "spending paused" notice when spending is blocked. Customers never see disputes by that name; they see "Contact support".

## 4. Content

### 4.1 Figures (W0 `StatCard`, `Credits`)
- **Available**, **Reserved** and **Used** (as today).
- **Purchased:** credits received from purchases, net of take-backs. Figures come from the ledger, never computed in the browser.

### 4.2 Packs (W0 `Card`, `Amount`)
- Read from the server: active packs and the current price version for the default provider (`billing_prices`). Never hard-coded.
- Each pack shows: credits, price in AED (`AED 45.00`), the price per credit, and "test price" while test prices are active.
- One primary action per card, labelled with what it does: "Buy 500 credits".

### 4.3 Checkout start
1. The owner clicks Buy. The button goes `busy`, and the request carries a fresh idempotency key (a double click reuses the same order).
2. The server returns the Stripe Checkout URL, and the browser goes there. Nothing about credits changes on screen.
3. Errors are shown in place, with the next step:
   - switched off: "Buying credits is paused right now";
   - not allowed: "Only the workspace owner can buy credits";
   - rate limited, or provider unavailable.

### 4.4 Payment states after return (W0 `Notice`/`StatusBadge`, from the server only)

| Server state | Customer sees | Never |
|---|---|---|
| Order `pending` / `created` | **Confirming your payment.** We're checking it with Stripe; you can leave this page. Refreshes by itself (every 3 s for 1 minute, then a Refresh button) | A success colour or "Paid" |
| Order `paid` (credits granted in the same database transaction) | **500 credits added.** Payment confirmed (AED 45.00). New balance shown | — |
| Order `expired` / `cancelled` / buyer pressed back | **No payment was made.** Nothing changed. Buy again | "Failed" wording that suggests money was taken |
| Order `failed` | **The payment didn't go through.** No money was taken; try again or use another card | — |
| Order `needs_review` | **We're checking this payment.** Credits will be added once it's confirmed; contact `contact_email` | Any amount of credits as added |

Rule: "credits added" only when the server reports the order `paid`. Our grant and payment record are one atomic write, so `paid` means credited. The browser's return URL is never evidence of payment.

### 4.5 Purchase history (W0 `DataTable`; stacked rows on phones)
- **Columns:** date (UAE time), pack, amount (AED), status, order reference (short, `CopyValue`). Newest first, cursor pagination.
- **Status words:**
  - Credits added
  - Confirming
  - Not completed (expired or cancelled)
  - Payment failed
  - Being checked (`needs_review`)
  - Refunded
  - Partly refunded
  - Contact support (open dispute)
- **Not shown:** card details, customer email or Stripe ids beyond what support needs (we store none of them anyway).
- **Empty state:** "No purchases yet" with "Buy credits" for owners.

## 5. Backend additions needed for 4.1d (small; tested; staging)

1. `GET` order status for the return page: workspace- and role-checked; returns the status and, once paid, credits and new balance. The order id from the URL is a hint, never trusted (C-41).
2. `GET` purchase history: paged, workspace-checked, the fields above only.
3. Return URL changes to `/app/credits?order=<id>` (`PUBLIC_APP_URL` base, as today).

No change to the ledger, grants, reviews or reconciliation.

## 6. States and quality bar

- Every view has loading (skeleton), empty, error (with Retry), no-permission and "billing paused" states (W0 §4).
- Keyboard and screen reader: status changes announced politely; the busy Buy button keeps its label.
- Works from 360 px wide: packs stack, history becomes stacked rows, figures 2 per row.
- Test mode banner on every billing view while test prices or test keys are in use.
- Copy rules: plain verbs, AED with two decimals, credits with thousands separators, times labelled "UAE".

## 7. Tests (when built)

- **Unit:** status mapping (each server state → words/tone); `Amount`/`Credits` formatting.
- **Server:** status and history endpoints (owner/admin/member, another workspace → not found, no personal fields).
- **E2E on the local Worker:** owner sees Buy; a member doesn't; the return page shows "Confirming" for a pending order and "added" only after the server marks it paid (with a fake provider); axe on every view.
- **Staging:** one full purchase with you, then a refund-review check.

## 8. Decisions needed before building

| # | Decision | Recommendation |
|---|---|---|
| D-B1 | Can workspace **admins** buy credits, or only owners? | Owners only at launch; revisit with team plans |
| D-B2 | Final packs and AED prices (O-03) | — |
| D-B3 | Adaptive Pricing (local currency, 2–4% fee for buyers) or AED only (P-19) | AED only at launch |
| D-B4 | VAT: prices tax-inclusive or tax-exclusive; VAT registration; receipts/invoices from UAEGTM | Needs advice (processor model: UAEGTM is the merchant) |
| D-B5 | Purchase confirmation email from UAEGTM (Resend), or rely on Stripe's receipt | Our own short email ("500 credits added"), no amounts beyond the receipt |
| D-B6 | Refund policy and terms shown before payment | Link both under the Buy buttons |
