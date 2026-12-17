# Phase 4.1 implementation checklist (billing backend, test mode)

Status: **In progress** (C-61, 2026-12-16). Scope: [proposal v3](phase-4-proposal.md). Backend only; the billing UI (4.1d) waits for the W0 frontend foundation. Backend completion is not product or frontend completion.

Standing rules:
- production untouched;
- test mode only;
- no live keys;
- no ledger rule changes beyond the approved additions (proposal §5.1);
- no subscriptions;
- **no Cloudflare Access change without the founder's confirmation immediately before**.

## 4.1a Billing core (C-61, C-62) — draft complete, tested, uncommitted until founder review
- [x] Migration 0021: packs and test prices (versioned, append-only, test-only CHECK), orders (test-only CHECK), payments, refunds, disputes, webhook events (metadata only), reviews (incl. `unmatched`), append-only review decisions (triggers); upgrade test with data on real D1
- [x] Settings: billing switch (off), providers enabled and default, live lock `BILLING_LIVE_APPROVED = false`, live-key refusal; production/unknown environments locked
- [x] Test packs 100 / 500 / 1,000 credits, test AED prices, labelled "(test price)" (P4-7)
- [x] Checkout action `billing.checkout` (`billing.manage`, switch, rate limit, idempotency); no customer email or name sent to providers (P4-5, tested)
- [x] Stripe webhook route with every check in §7.1, per-IP limit (staging binding), guard test on the route folder (only provider routes, POST only)
- [x] Queue processing: re-fetch; verify payment, order, workspace, amount, currency, environment, mode; grant with key `billing:<provider>:<payment id>`; payment row + grant in one batch (C-62 §3)
- [x] Reconciliation on the 15-minute cron: stuck/failed events, open orders, **listed Stripe refunds and disputes (72 h) and our open refunds/disputes** (C-62 §7); unknown records → `unmatched` review after retries / 1 h grace; inconsistent (currency, over-refund) → review; never credits
- [x] Refunds and disputes → review actions; dispute opened → spending block (B5); out-of-order refund/dispute before payment → retried, not called unmatched
- [x] Take-back on cumulative totals, rounded down (P4-2)
- [x] Review decisions: approve / reduce / dismiss with reason, append-only, approved ≤ proposed; concurrent decisions → exactly one; take-back + decision in one batch (C-62 §4)
- [x] Admin-only test purchase endpoint, staging only (C-62 §5); no UI
- [x] Tests: unit (31 billing), real D1 (6 billing + upgrade), route guard, end to end (3 billing on the local Worker)

## 4.1b Stripe adapter (C-63)
- [x] Sandbox restricted key + webhook secret in staging Worker secrets; old MunchReach webhook disabled
- [x] First test purchase: AED 10.00 → +100 credits via reconciliation after Stripe re-check (AED confirmed)
- [x] Webhook resends accepted (200) and processed once; balance unchanged
- [x] Partial refund AED 5.00 → review proposed 50 → approved → −50; second decision refused
- [x] Dispute: spending blocked at once, no deduction; lost → review 100 → approved → −100
- [x] Report: [phase-4.1b-report.md](phase-4.1b-report.md)
- [x] Staging accepts only `sk_test_`/`rk_test_` keys
- [ ] Hosted Checkout, AED, test packs; payment re-fetch; refunds via API; refund and dispute events
- [ ] Signature verification with the official method; sandbox tests
- [ ] Deploy to staging (Access unchanged)

## Staging Access rule (C-61 §4) — APPLIED 2026-12-17 after founder approval (C-63); checks 1–4, 6–11 passed, 5 covered by unit tests
1. [ ] Payment code deployed on staging
2. [ ] Verify the existing Access application on `uaegtm-staging` and the exact hostname
3. [ ] Confirm path-specific precedence (Cloudflare docs + dashboard)
4. [ ] Show the founder the final rule configuration; confirm the root `/api/billing/webhooks`, all other staging routes, preview URLs and production stay protected or unchanged
5. [ ] Founder confirms immediately before
6. [ ] Founder applies the rule (guided); then the nine staging checks (proposal §9) run and are reported; rollback if any check fails

## 4.1c Dodo adapter: DEFERRED (C-64)
- [x] Architecture-ready spec: [dodo-adapter-spec.md](../billing/dodo-adapter-spec.md); Dodo locked as "not connected" in settings
- [ ] Integration only after a new founder decision (no code, calls, credentials or account access until then)

## 4.1e Hardening
- [x] Audit detail display, 10-character reasons for controls/decisions, return links from PUBLIC_APP_URL, security review (see 4.1b report)
- [x] Stripe verification (10 points), defect D-1 fixed: [phase-4.1-stripe-verification.md](phase-4.1-stripe-verification.md)

## In parallel
- [ ] W0 frontend foundation proposal (prepare only; no frontend implementation before approval)
