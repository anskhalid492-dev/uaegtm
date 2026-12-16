# Phase 4.1 implementation checklist (billing backend, test mode)

Status: **In progress** (C-61, 2026-12-16). Scope: [proposal v3](phase-4-proposal.md). Backend only; the billing UI (4.1d) waits for the W0 frontend foundation. Backend completion is not product or frontend completion.

Standing rules:
- production untouched;
- test mode only;
- no live keys;
- no ledger rule changes beyond the approved additions (proposal §5.1);
- no subscriptions;
- **no Cloudflare Access change without the founder's confirmation immediately before**.

## 4.1a Billing core
- [ ] Migration: packs and test prices (versioned, `kind`), orders, payments, refunds, disputes, webhook events (metadata only), reviews, append-only review decisions (triggers), upgrade test with data
- [ ] Settings: billing switch per environment (off), providers enabled and default, live lock `BILLING_LIVE_APPROVED = false`, live-key refusal
- [ ] Test packs 100 / 500 / 1,000 credits, test AED prices, always labelled test (P4-7)
- [ ] Order creation action (`billing.manage`, launch controls, switch, rate limit, idempotency); no customer email or name sent to providers (P4-5)
- [ ] Webhook endpoints with every check in proposal §7.1 (405, 415, 413, 400 signature, stale, malformed, mode mismatch, duplicate no-op), per-IP limit, build-time guard on the route folder
- [ ] Queue processing: re-fetch payment; verify payment, order, workspace, amount, currency, environment; grant with key `billing:<provider>:<payment id>` (P4-1)
- [ ] Reconciliation on the 15-minute cron
- [ ] Refunds and disputes → review actions; dispute opened → spending block (B5)
- [ ] Take-back calculation on cumulative totals, rounded down (P4-2)
- [ ] Review decisions: approve / reduce / dismiss with reason, append-only trail, approved ≤ proposed (P4-3); partial take-back admin operation (B4)
- [ ] Admin-only server endpoint to start a staging test purchase (no UI)
- [ ] Tests: unit, real D1 engine (concurrency, shortfall, triggers, upgrade), server-level end to end with a fake signed provider

## 4.1b Stripe adapter
- [ ] Hosted Checkout, AED, test packs; payment re-fetch; refunds via API; refund and dispute events
- [ ] Signature verification with the official method; sandbox tests
- [ ] Deploy to staging (Access unchanged)

## Staging Access rule (C-61 §4), in this order, nothing applied until step 6
1. [ ] Payment code deployed on staging
2. [ ] Verify the existing Access application on `uaegtm-staging` and the exact hostname
3. [ ] Confirm path-specific precedence (Cloudflare docs + dashboard)
4. [ ] Show the founder the final rule configuration; confirm the root `/api/billing/webhooks`, all other staging routes, preview URLs and production stay protected or unchanged
5. [ ] Founder confirms immediately before
6. [ ] Founder applies the rule (guided); then the nine staging checks (proposal §9) run and are reported; rollback if any check fails

## 4.1c Dodo adapter
- [ ] Verify AED support in the real test account and **report before finalising its configuration** (C-61 §3)
- [ ] Same flows on the core; signed test events

## 4.1e Hardening
- [ ] Security review; nothing stored or logged beyond metadata; measurements; report; founder staging check

## In parallel
- [ ] W0 frontend foundation proposal (prepare only; no frontend implementation before approval)
