# W3 Admin dashboard: audit and implementation plan

Status: **Confirmed** (C-67, 2026-12-17): all nine recommendations accepted as proposed. Progress: [w3-progress.md](w3-progress.md).

Baseline: staging `29b1bdc` (W2 complete), production `5bd9086`, both confirmed on GitHub; CI and the Cloudflare staging build for `29b1bdc` passed.

W3 builds on W0 (C-65) and the existing admin shell. It reuses the existing backend; anything new on the server is listed in §6 and needs your decision before it is built.

---

## 1. What exists today

### 1.1 Foundation
- **Admin shell** (`src/components/admin/admin-shell.tsx`): sidebar from one registry (`src/lib/admin/nav.ts`), breadcrumbs (W0), "Search admin" (⌘K, navigation search), notifications (real sources only: backups), environment badge, phone/tablet drawer. Responsive and axe-checked in W0.
- **Access** (`src/lib/admin/guard.ts`): every admin page calls `getAdminAccess()` (checked: all 45 pages) and every admin API calls `requireAdminApi()` (all routes except login/logout, as intended); state-changing requests must be same-origin. Production: password + TOTP; staging: Cloudflare Access + JWT + email allow-list. **One admin level only**: everyone on `ADMIN_EMAILS` can do everything.
- **Privacy headers:** `/admin` and `/api/admin` are `no-store` and `noindex`.
- **Audit log** (`admin_audit_log`, `src/lib/audit/log.ts`): written by every state-changing admin API route checked (credits, billing, data sources, imports, data management, reference data, workspaces, notes, invitations, launch controls, settings, limits, data access, backups). Page shows the log newest first with paging; **no filters**.

### 1.2 Sections (available in the registry)
| Area | Pages | What works |
|---|---|---|
| Dashboard | `/admin` | Environment, database ping, build commit, list of admin sections. **No platform figures, warnings or recent activity.** |
| System health | `/admin/system-health` | Deep binding checks, pre-launch safeguards, privacy key status, contact value keys |
| Data management | data overview, profiling, review queue, taxonomy, geography, local businesses, duplicates & branches | Working (Phase 3.0–3.3), with tests |
| Data operations | import center (upload → map → analyse → validate → approve), data sources (registry with owner, collection method and date, usage permission pending/approved/restricted, publishing allowed only when approved, refresh cadence, status), field mapping templates, background jobs | Working, with tests |
| Customers & workspaces | customers (search, account, sign-in methods, sessions, workspaces, invitations, activity, notes), workspaces (search, status filter, members read-only, invitations, activity, notes, **suspend / reactivate with reason**), workspace limits | Working, with tests |
| Reveals & exports | switches, limits, usage counts, settings history | Working |
| Credit management | balances, per-workspace page (grant, deduct, refund, reverse, chargeback, expiry, release holds, block spending, review flag, shortfalls), transactions, reserved, failures, reconciliation, prices (versioned), allocation rules, promotions, trials | Working, every change needs a reason and is audited |
| System | general settings (contact email, test email), audit logs, backups (monthly, drills), launch controls, design system | Working |

### 1.3 Billing administration
- **API only, no admin pages:** `GET /api/admin/billing` (settings, secret *status*, counts of open reviews / failed events / pending orders, open reviews); `PUT` (billing and provider switches; Dodo can't be enabled); `POST` actions `test_purchase` (staging only), `refund`, `decide` (approve / reduce / dismiss a review, audited with reason), `retry_event`.
- **No read views** of orders, payments, refunds, disputes, webhook events or decided reviews. Reconciliation runs every 15 minutes but **its last result isn't stored**, so a "reconciliation status" can't be shown today except through its effects (pending orders, failed events, open reviews).
- Registry still lists Finance items (Transactions, Payment gateways, Pricing plans, Refunds) and Subscriptions as "planned, Phase 2" — out of date.

### 1.4 Planned items in the registry
B2B people / companies browsers, Creators, Data quality trends, Verification center, Data refresh, Export management, Subscriptions, Finance (4 items), Security, API configuration, System emails. They show an honest "not available yet" page.

## 2. What's missing or incomplete (against your W3 scope)

| Scope item | Status | Notes |
|---|---|---|
| Dashboard figures, warnings, recent activity | **Missing** | All figures can be read from existing tables/services |
| Admin pages on W0 templates | **Partial** | Pages use v1/W0 components but not the W0 page templates; several hand-built tables; filters differ page to page |
| Permission-aware navigation | **Not applicable yet** | There are no admin roles; see §6 D8 |
| Customer account suspension | **Missing in the backend** | Only workspace suspension exists; see §6 D3 |
| Admin-controlled member spending limits | **Backend function only** | `setMemberLimit` exists and is enforced by the database, but no admin action calls it and it doesn't write an audit entry; see §6 D2 |
| Workspace members and roles (admin) | **Read-only** | Admins can't change customer roles; recommended to keep it so (no acting as the customer) |
| Workspace activity and usage | **Exists** | Activity on workspace and customer pages; usage on credits workspace page; not linked together |
| Data-source approval queue | **Partial** | Fields exist (pending/approved/restricted, publish allowed); no "pending approval" view or filter |
| Import history / validation | **Exists** | Import center, jobs, error downloads |
| Data refresh / re-import | **Missing in the backend** | Stays "planned" |
| Billing records, reviews (open and decided), disputes, failed webhooks | **Missing (UI and read queries)** | Actions exist; reads don't; see §6 D1 |
| Reconciliation status | **Not stored** | See §6 D7 |
| Audit log filters | **Missing** | See §6 D6 |
| Export management | **Partial** | Data access page shows usage and recent exports; no dedicated page |

## 3. Security findings

| # | Finding | Risk | Proposal |
|---|---|---|---|
| S1 | `admin_audit_log` has **no database protection**: no code updates or deletes rows today, but nothing stops a future change or a manual query from doing so (the credit ledger has such triggers). | Medium | Migration adding "no update / no delete" triggers (D5) |
| S2 | `setMemberLimit` writes limits **without an audit entry**. Harmless now (nothing calls it). | Low now | Any admin action that uses it must write the audit entry with a reason (D2) |
| S3 | The deep health check writes small probe values without an audit entry. | Low | Audit the run (actor, time) when W3.7 touches it |
| S4 | **Single admin level**: every allow-listed admin can refund, decide reviews, change prices and switches. | Medium (process) | Keep for now; record admin roles as a later decision (D8). Pre-launch items unchanged: roll the exposed `CF_API_TOKEN`, rotate the Turnstile secret, admin identity |
| S5 | Admin pages pass full rows to browser components. Acceptable for admins (no-store, noindex, behind admin access), and contact values are already masked while L3 is open. | Low | W3.8 checks that no admin page sends unmasked contact values or secrets |
| S6 | Open items from Phase 4: review `rev_e873…` (10 credits) undecided; workspace LeadsMunch still flagged "Payment dispute opened" after the dispute test. | Ops | Your decision; W3.6 shows both clearly |

No customer-facing exposure was found in the admin area: customer pages were checked in W2.10.

## 4. Proposed phases

Each phase: tests (unit where logic is added, browser tests at 390/768/1280 with axe), `npm run check`, `npm run test:d1`, full `npm run e2e`, `npm run build:cf`, push to staging, verify the deployed commit, short report. Same rules as W2: no ledger, price, reveal, export, Stripe or refund/dispute logic changes; every sensitive action through existing authorization and audit; destructive actions behind confirmations with a reason.

### W3.0 Admin foundation (M)
- Registry clean-up: honest statuses (Finance items → "Billing" section built in W3.6; Subscriptions → "Deferred (C-61)"; Dodo → "Deferred (C-64)"; Data refresh → "Not built"), icons (Lucide) and grouping like the customer app.
- Admin page templates on W0 (`ListLayout`, `DetailLayout`, `SettingsSection`), shared `AdminFilters` (GET forms, URL state), `FeatureState`-style admin states, `ConfirmDialog` + reason for every state change (most already have it).
- No new server code.
- Accept: every admin page renders on the templates; nav statuses match reality; 390/768/1280 + axe on every admin route.

### W3.1 Dashboard (M)
- Figures from existing tables, read on the server: customers, workspaces (active / suspended), members; data sources by permission; staged / published records per product; credits outstanding, granted and used this month; billing counts (pending orders, failed events, open reviews); imports and jobs running / failed; backups last run.
- **Warnings** (real conditions only): open billing reviews, failed webhook events, failed jobs, privacy key or backup problems, spending-blocked or review-flagged workspaces, safeguards not met.
- Recent admin activity (last 10 audit entries).
- Needs read-only count queries (D1 covers billing; the rest are simple `COUNT` reads in a new `src/lib/admin/overview.ts`).
- Accept: every number equals a direct query in the test; an empty environment shows zeros and no invented warnings.

### W3.2 Users and workspaces (M)
- Customer and workspace pages on templates; links between a workspace, its credits page, its activity and its billing.
- **Member spending limits** per member on the workspace page (if D2 approved): spending on/off and monthly limit, reason required, audited.
- Spending restriction and review flag shown on the workspace page (actions already on the credits page; linked, not duplicated).
- **Customer account suspension:** only if D3 is approved; otherwise the page says workspace suspension is the available control.
- Accept: limit changes are refused without a reason, appear in the audit log, and are enforced (a member over the limit is refused on reveal; existing D1 tests already cover the enforcement).

### W3.3 Data sources (S)
- Registry table with filters: product, usage permission (pending / approved / restricted), publishing allowed, status, refresh cadence; "Pending approval" view; source page shows owner, collection method and date, licence notes, cadence, imports and records, publication readiness. Uses existing data-source API (create / edit with version check, audited).
- Accept: filters in the URL; publishing can't be switched on unless approved (database rule, shown in the form).

### W3.4 Imports and datasets (S)
- Import center and jobs on templates with status filters; import detail with validation and error download (existing); dataset availability from Data overview; existing safe controls only (cancel import, normalise / cancel normalise, run checks, publish preview where allowed). Data refresh stays "not built".
- Accept: no new controls; every existing control keeps its confirmation and audit.

### W3.5 Credits and transactions (S)
- Existing credit pages on templates; transactions with filters (type, product, workspace, date) using `listEntries` (already supports them); per-workspace page unchanged in behaviour.
- Accept: no direct table edits; every change still goes through `runAdminCreditAction` with a reason.

### W3.6 Billing administration (L)
- New **Billing** section: overview (switches and provider status from the existing GET, counts), Orders, Payments (with refunds, disputes and credits granted), Reviews (open and decided, with the take-back basis and the decision trail; decide with reason through the existing `decide` action), Webhook events (status, attempts, error code; **Retry** through `retry_event`), Refund (existing `refund` action with confirmation), workspace restrictions linked to the credits page. Test purchase stays staging-only.
- Needs **read-only billing queries** (D1): no personal data beyond workspace names; amounts, statuses, ids.
- Accept: every number matches the database; decide / refund / retry go through the existing actions and appear in the audit log; nothing writes outside them; production shows billing locked.

### W3.7 Settings and operations (M)
- Settings, launch controls, reveals & exports, workspace limits, backups, system health on `SettingsSection`; failed webhooks and failed jobs surfaced (links to W3.6 / jobs); **audit log filters** (actor, action, target, date) if D6 approved; health-check runs audited (S3).
- Accept: filters in the URL; existing switches unchanged in behaviour.

### W3.8 Final verification (M)
- Every admin route at 390/768/1280 with axe; a test that each admin API refuses no-session and cross-origin requests (existing for some, extended to all); a test that admin pages never contain unmasked contact values or secret values; customer app regression (W2 suite) unchanged; loading / empty / error / denied states.

## 5. Files expected to change

- `src/lib/admin/nav.ts` (registry), `src/components/admin/admin-shell.tsx` (icons, grouping), `src/components/admin/*` (move tables onto `DataTable` + templates; split `credits-admin.tsx` only where it helps reuse).
- Pages under `src/app/admin/(panel)/**` (templates, filters, links).
- New: `src/app/admin/(panel)/billing/**` (W3.6), `src/lib/admin/overview.ts` (W3.1 counts), `src/lib/billing/admin-read.ts` (D1), `e2e/w3*.spec.ts`.
- If approved: `src/lib/credits/admin-actions.ts` (`set_member_limit` action wrapping `setMemberLimit` + audit, D2), `src/lib/audit/log.ts` (filters, D6), `migrations/core/00NN_audit_append_only.sql` (D5).

## 6. Decisions for you

| # | Decision | Recommendation |
|---|---|---|
| D1 | Add **read-only** billing queries (orders, payments, refunds, disputes, events, decided reviews) for admin pages. No new write paths. | Approve |
| D2 | Add an admin action **set member spending limit** (existing `setMemberLimit`, enforced by the database) with a mandatory reason and an audit entry. | Approve |
| D3 | **Customer account suspension** (block one person across all workspaces). Not in the backend; needs new sign-in/session checks. | Defer; use workspace suspension. Build later as its own approved change |
| D4 | Admins changing customers' **roles**. | Keep read-only (customers manage their team; no acting as the customer) |
| D5 | Make the **audit log append-only** in the database (migration with no-update / no-delete triggers). | Approve (security hardening) |
| D6 | **Audit log filters** (extend `listAudit` with actor / action / target / date). | Approve |
| D7 | **Reconciliation status**: store each run's summary (time, checked, fixed, failures), or show only derived counts. Storing is a small backend change. | Derived counts now; store later if you want history |
| D8 | **Admin roles** (e.g. billing vs data operators). Not in the backend. | Defer; one admin level until there's a second admin |
| D9 | Registry wording for deferred items (Subscriptions C-61, Dodo C-64, Data refresh). | Approve the honest labels in W3.0 |

## 7. Testing and acceptance (all phases)
- Every admin route: 390 / 768 / 1280, axe (WCAG 2.1 A/AA) clean, no sideways scroll, page title.
- Every admin API: refuses no session (403) and another origin (403) — extended to all routes in W3.8.
- Every state-changing action: needs confirmation and (where the backend requires) a reason; writes an audit entry (checked in the browser test via the audit log page).
- Numbers on the dashboard and billing pages equal direct database queries in the tests.
- No unmasked contact values or secrets in admin page sources.
- W2 customer suite passes unchanged.

## 8. Dependencies and blockers
- D1, D2, D5, D6 must be approved before W3.6, W3.2, W3.7 (the parts that use them). Everything else can start without new server code.
- Billing pages read staging test data only; production billing stays locked.
- No blockers in Cloudflare, Access or secrets; none of those change in W3.

## 9. Order
W3.0 → W3.1 → W3.2 → W3.3 → W3.4 → W3.5 → W3.6 → W3.7 → W3.8, each reported before the next, as in W2. W3.6 is the largest; W3.3–W3.5 are mostly moving existing pages onto templates and filters.
