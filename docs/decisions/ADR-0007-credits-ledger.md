# ADR-0007: Credits ledger and contact unlocks

- Status: **Confirmed** 2026-12-14 (founder approved ADR-0007, P-12 and recommendations D4–D11, with the additions below; recorded as C-43)
- Date: 2026-12-14
- Deciders: founder, Claude (proposer)
- Milestone: Phase 2.4

## Context
Credits pay for reveals, verification, enrichment, AI research, signals, API calls and some exports across all three products (B2B, Local Business, Creator). Requirements from the founder (2026-12-14):
- Credits belong to the **workspace**, not to people. Every member with `credits.use` spends from one balance.
- Allocation types: trial, monthly subscription, annual subscription, purchased, promotional, referral, admin grant, refund. **Each allocation has its own expiry.**
- Costs per action are edited in the admin, without code changes. Search, browse and filter are free.
- A field unlocked once is never charged again to that workspace (view or export). Workspaces have separate unlock histories.
- Append-only ledger. Never negative, no double spends or duplicate grants or charges, no overspending under concurrency, no unauthorised adjustments, no edits or deletes through the app. Corrections are compensating entries.
- Reserve, settle and release for slow jobs that can fail after they start.
- Payment providers never touch balances. Billing (Stripe, Dodo Payments) calls the same credit service.

Platform facts (checked 2026-12-14, [D1 Worker API](https://developers.cloudflare.com/d1/worker-api/d1-database/)):
- `batch()` runs its statements in order in **one SQLite transaction**. If any statement fails, nothing in the batch takes effect.
- An `UPDATE` that matches no rows does **not** fail. So every guard must be a constraint that raises an error (CHECK, UNIQUE, trigger), not a `WHERE` clause.

## Options
1. **Balance column only.** Simple, but it can't expire individual allocations, refund into the right allocation, or explain a balance.
2. **Ledger only (balance = SUM).** Fully auditable, but the "no negative balance" check would need a read-then-write, which races.
3. **Ledger + allocation lots + cached balance, with invariants enforced by the database** (recommended). Every change is one atomic batch that writes a ledger entry, moves credits between lots, and updates a cached balance. CHECK, UNIQUE and trigger constraints make any concurrent or duplicate request fail as a whole.

## Proposal (option 3)

### Tables (core DB, migration `0009_credits.sql`)
| Table | Purpose | Key constraints |
|---|---|---|
| `credit_accounts` | One row per workspace: `balance` (available), `held` (reserved), `version`, `updated_at` | `CHECK (balance >= 0 AND held >= 0)` |
| `credit_lots` | Each allocation: `source` (trial / subscription_monthly / subscription_annual / purchase / promotional / referral / admin_grant / refund), `granted`, `remaining`, `expires_at` (nullable = never), `billing_ref` (our own billing record, later), `created_by` | `CHECK (remaining >= 0 AND remaining <= granted)` |
| `credit_ledger` | Append-only history: `id`, `seq` (ordering), `workspace_id`, `actor_type` (customer / admin / system / billing) + `actor_id`, `type`, `amount` (signed), `balance_after`, `product` (b2b / local / creator / platform), `action` (cost key), `resource_type` + `resource_id`, `reason`, `idempotency_key`, `related_entry_id`, `expires_at`, `created_at` | `UNIQUE (workspace_id, idempotency_key)`; triggers reject every `UPDATE` and `DELETE`; one refund/reversal per original entry (unique partial index) |
| `credit_lot_moves` | Which lots each entry took credits from or gave them back to (`entry_id`, `lot_id`, `amount`) | Lets refunds and releases go back to the original lot; append-only |
| `credit_holds` | Reservations: `amount`, `status` (held / settled / released / timed_out), `action`, `resource`, `expires_at`, `entry_id` | One open hold per idempotency key |
| `credit_costs` | Admin-editable price list: `action` key, `product`, label, `credits` (whole number), `unit` (per field / per record / per request / per row), `enabled`, `is_test_value`, `updated_at`/`by` | Changes audit-logged; the cost actually charged is copied onto each ledger entry |
| `unlocks` | Workspace entitlements: `workspace_id`, `product`, `record_type`, `record_id`, `field` (email / phone / contact…), `entry_id`, `value_fingerprint` (hash of the value unlocked), `value_verified_at`, `unlocked_at` | `PRIMARY KEY (workspace_id, product, record_type, record_id, field)` |
| `credit_failures` | Failed attempts for monitoring (insufficient credits, conflict after retries, job failed, error), with IDs only | Not part of the balance; pruned after 90 days |

Ledger entry types: `grant`, `spend`, `hold`, `settle`, `release`, `expire`, `refund`, `admin_credit`, `admin_debit`, `reversal`.

### How one operation works (example: unlock an email)
1. **Check access.** `authorize(workspace, "credits.use")` (signed-in member, active workspace, not suspended). If the field is already in `unlocks`, return it free.
2. **Plan.** Read the active lots, soonest expiry first (open decision D4), and the current cost from `credit_costs`.
3. **Commit one batch:**
   - expire any lots that are past due;
   - reduce the chosen lots (the CHECK fails if another request drained them);
   - reduce the cached balance (the CHECK fails if it would go negative);
   - insert the ledger entry (UNIQUE fails on a duplicate idempotency key);
   - record the lot moves;
   - insert the unlock (the primary key fails if a parallel request already unlocked it).
4. **Handle conflicts.** If a constraint fails, nothing was written. A duplicate key returns the original result (idempotent replay). An existing unlock returns "already unlocked, not charged". Lots changed by another request: re-plan and retry, up to 3 times. Not enough credits: a clear error, logged to `credit_failures`.

**Slow jobs** (verification, enrichment, AI research, large exports):
- **hold:** credits move out of the lots into `held`; the ledger entry is `hold`.
- **settle:** the actual cost is final. Any difference is released back to the same lots.
- **release:** the job failed and the full amount goes back.
- **Timeout:** holds open past their timeout are released by the nightly cron (and checked whenever the account is read).

**Corrections** never edit history:
- A **refund** or **reversal** is a new entry linked to the original (`related_entry_id`). It returns credits to the original lots, and only once.
- An **admin deduction** is an `admin_debit` entry, which still can't take the balance below zero.

**Expiry:** each lot's `expires_at`. Expired lots are swept nightly by the existing 22:00 UTC cron (02:00 UAE) and also inside every spend batch, so expired credits can never be spent between sweeps.

### Who can do what
- **Workspace members:**
  - `credits.use`: owner, admin, member. Spending.
  - `credits.view`: all members. Balance and their own usage.
  - `credits.view_team`: owner, admin. Usage by team member.
  - Purchases come with billing (2.5) under `billing.manage` (owner).
- **Suspended workspaces** can't spend or hold credits, because `authorize()` blocks them. Admin grants and corrections still work.
- **Admins:**
  - Grant, deduct, promotional allocation, change expiry (as a new entry plus lot change, audit-logged), refund or reverse an entry, and edit costs.
  - Every manual change needs a reason of 3 to 500 characters and is written to `admin_audit_log` in the same batch.

### Admin → Customer management → Credit management
Sections:
- **Balances:** a table of every workspace.
- **Workspace credit page:** lots with expiry, ledger history, grant, deduct and expiry actions, and the adjustment history.
- **Transactions:** search and filter by workspace, type, product, actor and date.
- **Costs:** every row marked **Test value** until you set real prices.
- **Reconciliation:** for every workspace, checks that the cached balance = SUM of ledger = SUM of lot `remaining`, and that held = open holds. It reports mismatches and never auto-fixes them.
- **Failures:** failed attempts and holds that timed out.

All numbers come from the database; there is no sample data.

### Customer side
- **Sidebar:** a compact balance chip ("1,250 credits").
- **`/app/credits` (Credits & usage):**
  - available, consumed and received totals;
  - upcoming expirations;
  - transaction history;
  - usage by product;
  - usage by member, for owners and admins.

  Every section has a proper empty state.
- **No purchasing:** until billing ships, the page says credits come with plans at launch.

### Billing compatibility
The credit service exposes `grant`, `spend`, `hold`, `settle`, `release`, `refund` and `reverse`, each with an idempotency key. The billing core (2.5) calls `grant(source: subscription_monthly, billing_ref: <our invoice id>, idempotency: <provider event id>)`. Stripe and Dodo webhooks only ever reach our billing core, never this ledger.

### Testing
- **Unit tests** on the real migrations (SQLite, as today) cover all twelve scenarios in the brief:
  - concurrent spends (many parallel requests, total never above the balance);
  - insufficient credits, duplicate idempotency keys, and expiry, including expiry during a spend;
  - failure → release and refunds, admin adjustments, cross-workspace isolation, unauthorised and suspended spending;
  - repeated unlocks, reconciliation, and atomic failure (a forced error mid-batch leaves nothing written).
- **Cloudflare runtime tests:** a separate suite runs the same concurrency and atomicity tests against **real local D1** (Wrangler's `getPlatformProxy`, the same engine as the Worker). This is the closest we can get without touching staging data.
- **Browser tests:** admin grant and deduct with reason, audit log, customer balance chip and Credits page, mobile and accessibility.

### Not in this milestone
No payments, no prices, no real costs, and no search. Nothing in the product spends credits until Phase 3 adds reveal actions. Until then, credits move only through admin actions and tests.

## Open commercial decisions (your call; the architecture supports every option)
| # | Decision | Options | My technical recommendation |
|---|---|---|---|
| D1 | Cost per action | Test values now; real prices with O-03 | — |
| D2 | Expiry per allocation type | e.g. trial 14–30 days; monthly = end of the billing month; purchased 12 months; promotional/referral per campaign | Every lot carries its own date, so this stays configuration |
| D3 | Rollover of subscription credits | None / capped / full | None or capped (uncapped rollover becomes a liability) |
| D4 | Order of use | Soonest expiry first / subscription before purchased | Soonest expiry first, so customers lose as little as possible |
| D5 | Annual plans | All credits at once vs a monthly drip | Monthly drip (limits abuse, matches usage) |
| D6 | Unlocked contact later changes (new email after a refresh) | (a) the entitlement covers the record and field for good, free re-reveal; (b) free re-reveal for N days, then charged; (c) charged again when the value changes | (a) for trust at launch; `value_fingerprint` lets us switch later without a migration |
| D7 | Refund for bad data (bounced email, wrong number) | Never / automatic on hard bounce / support only | Support only at launch; automatic once verification data is reliable |
| D8 | Trial credits: how many and who | Per workspace, once per person and per company domain | Once per verified person and per company domain, so trials can't be farmed by making new workspaces |
| D9 | Chargeback after credits were spent | Take back what's left and flag / suspend / allow a debt | Take back what's left, flag for review, never negative |
| D10 | Export pricing | Free for unlocked fields (decided); exporting fields not yet unlocked: charge as an unlock / per row / not allowed | Charge as an unlock, so one rule covers both |
| D11 | What members see | Balance only / balance + own usage / everything | Balance + own usage; team usage for owners and admins |

## Founder additions on approval (2026-12-14)
1. **One currency** for all products. Use soonest-expiring credits first; credits without expiry go last. Annual plans get their credits **monthly**. Allocation rules (default expiry per source, the monthly drip) are admin settings, not code.
2. **Versioned prices.** Every billable action has a name, product, cost, description, enabled flag, effective date, version, last-modified date and a change history. A price change creates a new version and never alters past transactions (each entry stores the price version it used). A cost of 0 means free. All prices are marked **test value** until commercial pricing is final.
3. **Cost preview before bulk charges.** The customer sees selected records, those already unlocked, new fields, total credits, current balance and the balance afterwards. Confirming checks a quote token; if any price changed since the preview, the customer must review the new cost.
4. **Unlocks cover the entity and field, not the value.** A refreshed value for the same verified entity and field stays free. Deleted, suppressed or restricted records are **never** served because of an unlock: availability is checked on every read.
5. **Trials are configurable and off.** Initial policy is one per person and one per company domain. A configurable list of exempt domains (personal email providers, agencies) skips the domain rule. Admin controls: eligibility, allowance, expiry, approval overrides, duplicate detection, a suspicious-attempts view. Public trials stay off.
6. **Chargebacks.**
   - Take back the remaining credits of the disputed allocation.
   - Record what couldn't be taken back separately, as a shortfall.
   - Never let the balance go negative.
   - Flag the workspace for review; spending can be blocked until it's resolved.
   - Keep a full audit trail.

   **Released credits:** failed jobs release held credits back to their original allocation. If that allocation expired (or was charged back) while the job ran, those credits are **forfeited** (recorded on the entry), never made spendable again. The same rule applies to refunds.
7. **Spending controls (foundation only).** Per-member spending on/off and monthly limits are stored and enforced by the credit service. The owner screens, low-balance notifications and bulk-operation limits come later (see the roadmap).
8. **Customer page.** It shows available, reserved, consumed, upcoming expirations, allocation history, transactions, usage by product and usage by member. Members see the shared balance and their own usage; owners and admins see the whole workspace. No purchase or upgrade buttons until billing exists.
9. **Admin.** The admin credit area covers balances, grants and deductions, allocation types and rules, expiry, prices, transactions, reserved credits, failures, reconciliation, promotions, trials and audit history. Every change needs a reason. Expiry changes and corrections are recorded as new events, never silent edits.
10. **Integrity.** The design must handle:
    - concurrent spends and simultaneous unlocks;
    - duplicate requests, and an idempotency key **reused with different parameters**, which is rejected (each entry stores a hash of its request);
    - settle/release races (a closed hold can't be closed again, enforced by a database trigger);
    - expired allocations;
    - suspension and permission changes during processing (checked when credits are held; settling finished work is allowed);
    - failed batches, and reconciliation.

    Holds carry a deadline that the running job extends (a heartbeat). Cleanup releases only holds that are past their deadline plus a grace period, so a job that is still processing is never released. All of this is tested against the real D1 engine.

## Implementation notes (2026-12-14)
- Code: `src/lib/credits/` (`ledger.ts` service, `prices.ts`, `unlocks.ts`, `trials.ts`, `settings.ts`, `reports.ts`, `admin-actions.ts`), migration `0009_credits.sql`, admin `POST /api/admin/credits`, customer `/app/credits`.
- **Where credits come from:**
  - Expired credits are excluded from spending immediately; the 15-minute cron records the expiry entries.
  - Releases and refunds go back to the original lots, latest-expiring first; parts whose lot expired or was revoked are forfeited, and the amount is recorded on the entry.
- **What is exposed to customers:**
  - Nothing is exposed for spending yet: the unlock quote/confirm service is ready for Phase 3, which adds the endpoints and the record availability check.
  - Customers never see admin reasons or admin identities; entries by UAEGTM show as "UAEGTM".
- **Known limits:**
  - ~~Member monthly limits could be passed by one charge under concurrency~~ **Fixed 2026-12-14** (migration 0010): every customer charge and hold adds to `credit_member_usage` in the same transaction, and triggers refuse any increase past the member's limit or while their spending is off. Releases, unused hold credits and refunds give usage back in the month it was counted. Regression tests run on SQLite and on the real D1 engine.
  - Reports read live tables; at Phase 3 volumes we'll benchmark and add summaries if needed.

## Consequences
- **Easier:** every credit is traceable to a lot and an entry; billing, refunds and new products all plug into one service; prices change without a deploy.
- **Harder:**
  - Every write path must go through the credit service, never raw SQL. An append-only trigger and code review enforce this, and the reconciliation report catches mistakes.
  - Several statements run per spend. They're cheap on D1, but we'll measure at Phase 3 volumes.
- **Revisit:**
  - When real prices are set (O-03).
  - When the first slow job (email verification) ships, to tune hold timeouts.
  - If reconciliation ever reports a mismatch.
