# W3 admin dashboard: phase reports

Status: **Complete on staging** (approved plan: [w3-admin-plan.md](w3-admin-plan.md), C-67). One section per phase, newest last. Production unchanged.

## W3.0 Admin foundation (2026-12-17)

**Built**
- Navigation registry (`src/lib/admin/nav.ts`) with honest statuses: `available`, `planned` (names its phase, or "Not scheduled"), and new **`deferred`** (names the decision and says what to use meanwhile). Subscriptions (C-61), Dodo Payments (C-64) and Data refresh ("Not built") are deferred and never shown as available. The old Finance entries (Transactions, Payment gateways, Pricing plans, Refunds) are replaced by a Billing section: "Billing overview" (planned for W3.6) and "Dodo Payments" (deferred). Stale "Phase 2/3" labels now say "Not scheduled". "Export management" removed (Reveals & exports covers it).
- Lucide icons for every admin section in the sidebar (also in the collapsed sidebar), "Later" / "Deferred" tags; search and dashboard show the same labels.
- Planned / deferred page says "Planned for W3.6", "Not scheduled yet", or "Deferred … not being built now (decision C-61)" plus the meanwhile sentence. No placeholder data.
- `PageHeader` gained `level={2}` for specimens inside another page (the design system page had four h1s).

**Baseline check:** every existing admin page (38 routes) renders with one title, no sideways scrolling and **zero axe violations at 390, 768 and 1280**. Pages move onto the W0 page templates as their own phase touches them (W3.1–W3.7), as in W2.

**No backend changes.**

**Tests:** `npm run check` 490 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 47 passed (new `e2e/w3.spec.ts`: all admin routes at three widths with axe; deferred labels and pages).

## W3.1 Dashboard (2026-12-17)

**Built**
- `src/lib/admin/overview.ts`: read-only `COUNT`/`SUM` queries on the core database, all run in parallel: customer accounts, workspace members, active and suspended workspaces; data sources by usage permission and publishing allowed; credits in workspaces, reserved, granted and used this month (UTC month; "used" is the same `charged` measure as the credit pages); billing open reviews, failed payment events, unpaid orders, open disputes; imports running and failed; last successful backup and failed backups in 7 days.
- **Needs attention**: warnings only from real conditions (open billing reviews, failed payment events, open disputes, failed imports, failed or stale backups, spending-paused or review-flagged workspaces, missing suppression key; failed pre-launch safeguards in production only). Unpaid orders and running imports are not warnings. Each warning links to the page that handles it (billing warnings point at `/admin/billing` until W3.6 builds its sub-pages).
- **Recent admin activity**: the last 10 audit entries (`AuditTable` gained a `compact` mode without IP and detail).
- Record counts in the B2B and local databases are deliberately **not** counted (large tables, billable reads); the dashboard links to Data overview.

**Server changes:** read-only queries only (no writes, no schema change).

**Tests:** `overview.test.ts` (empty database = zeros and no warnings; figures equal direct queries on synthetic rows; one warning per real condition; pending orders and running imports aren't warnings). `e2e/w3.spec.ts` W3.1: every area present, every warning link opens a real page, recent activity table. `npm run check` 495 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 48 passed.

## W3.2 Users and workspaces (2026-12-17)

**Built**
- Workspace page: **Credits** panel (available, reserved, used and received from the ledger; spending allowed/paused and review flag), links to the workspace's credits page and its activity. Grants, deductions, pauses and the review flag stay on the credits page (linked, not duplicated).
- **Member spending limits** (C-67 decision 2): table of members with spending on/off, monthly limit, used this month (UAE month, same counter the database enforces), last change and who made it. "Change" opens a dialog: switch, limit (empty = no limit, 0–10,000,000), reason of at least 10 characters (same rule as spending pauses).
- Members' **roles stay read-only** (decision 6), stated on the page. Customer page says account suspension is deferred and points to workspace suspension (decision 5).

**Server changes (approved, decision 2):** new admin credit action `set_member_limit` in `src/lib/credits/admin-actions.ts`, behind the existing `POST /api/admin/credits` (admin session + same origin). It checks the reason, the limit, and that the person is a member of a non-deleted workspace, then writes the limit **and** a `credits.member_limit_changed` audit entry (before/after values, member id, reason; no personal data) in one batch. `setMemberLimit` in `ledger.ts` was split into `memberLimitStatement` + the same function (behaviour unchanged) so the write can share the batch. Enforcement is unchanged (database triggers, 0010). Read-only `memberLimits()` added to `reports.ts`. No ledger rule, price or schema change.

**Tests:** `member-limit-admin.test.ts` (no reason or a short reason → nothing written; invalid limits, non-members and missing workspaces refused; limit and audit written together with before/after; the existing credit service refuses charges over the limit and when spending is off). `e2e/w3.spec.ts` W3.2: dialog needs a 10-character reason, the saved limit shows, the API refuses a bypass with a short reason, the audit log shows the change, phone width without sideways scroll, axe clean. `npm run check` 499 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 49 passed.

## W3.3 Data sources (2026-12-17)

**Built**
- Shared `AdminFilters` (`src/components/admin/admin-filters.tsx`): a plain GET form, so filters live in the URL, survive reloads and work without JavaScript; "Clear filters" when any is set. Reused by the next phases.
- Data sources list: filters for name/owner, product, usage permission, publishing, status, refresh cadence and real/synthetic; a **Waiting for permission (n)** view; a match count.
- Source page: **Publication readiness** (what still blocks publishing: archived, pending, restricted, or approved but publishing off; or "Ready"), real/synthetic note (real data stays refused for contact-level processing until L3), the latest 10 imports from this source, then the existing edit form (create/edit with version check and audit, unchanged; the database still refuses publishing unless usage is approved).

**Server changes:** read-only. `listJobs` takes optional `status`, `sourceId` and `product` filters (used here and in W3.4). No schema or write-path change.

**Tests:** `filter.test.ts` (unknown values ignored, each filter and combinations, readiness wording). `e2e/w3.spec.ts` W3.3: new source shows "pending" as its blocker; the waiting view, a permission filter and a name filter change the URL and the rows; Clear filters; axe clean. `npm run check` 502 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 50 passed.

## W3.4 Imports and datasets (2026-12-17)

**Built**
- `ImportList` (`src/components/admin/import-list.tsx`), shared by Import center and Background jobs: filters for status, product and data source (shared `AdminFilters`, URL state, invalid values ignored), "No imports match these filters" state, paging that keeps the filters.
- Import center says refreshing a source isn't built and to upload the new file as a new import (same wording as the deferred Data refresh page).
- **No new controls.** Import detail (validation, error download, cancel, normalise, checks, publish preview) is unchanged and keeps its confirmations and audit entries. Dataset availability stays on Data overview.

**Server changes:** none beyond W3.3's read-only `listJobs` filters.

**Tests:** `data-ops.test.ts` (filters by status, source and product; paging within a filter). `e2e/w3.spec.ts` W3.4: both pages filter through the URL, show the empty state, clear, and pass axe; an unknown source id is ignored. `npm run check` 503 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 51 passed.

## W3.5 Credits and transactions (2026-12-17)

**Built**
- Credit balances and Transactions on the shared `AdminFilters` (URL state; invalid values ignored). Transactions gained a **workspace filter** (by id, kept only if the workspace exists, carried through the other filters and paging) with "Show all workspaces"; the workspace page links to it as "Credit history".
- Corrected outdated notices on the balances page: test prices wait for approval (O-03); credits come from admin grants and one-time purchases (test mode on staging); subscriptions are deferred (C-61). The old text promised "purchases and subscriptions with billing (Phase 2.5)".
- Behaviour unchanged: every credit change still goes through `runAdminCreditAction` with a reason and an audit entry; no direct table edits.

**Server changes:** none (reads use the existing `listEntries` workspace filter).

**Tests:** `e2e/w3.spec.ts` W3.5: balances filters in the URL; workspace page → Credit history keeps the workspace when another filter is applied; "Show all workspaces"; old notice gone; axe clean. `npm run check` 503 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 52 passed.

## W3.6 Billing administration (2026-12-17)

**Built** (new Billing section; nav item now available)
- **Overview**: environment, billing on/off, default provider, Stripe test-mode status and whether each secret is set (never values), Dodo "Not connected (deferred)"; counts (paid and unpaid orders, payments, refunds, open disputes, open reviews); production shows "Billing is locked". **Reconciliation (inferred)**: stale open orders, unprocessed and failed events, payments whose credits don't match an allocation, open reviews, each clearly labelled as worked out from records, **not** a stored reconciliation result (decision 7). No control on this page changes billing settings.
- **Orders**, **Payments**, **Payment events**: read-only lists with filters in the URL and Newest/Older paging; workspace filter from the workspace page (new links: Orders, Payments).
- **Payment** page: amounts, credits granted, what's left in that allocation, take-back basis (cap, approved, waived, open), refunds, disputes and its reviews. **Refund…** dialog (amount within what's left, reason, confirmation tick) calls the existing `refund` action.
- **Reviews**: waiting / decided, with kind, basis, proposal and the full decision trail (admin, time, reason). **Decide** dialog (approve, approve a lower amount, dismiss; reason of 10+ characters) calls the existing `decide` action.
- **Retry** for failed events calls the existing `retry_event` action, behind a confirmation.
- Dashboard warnings now link to the matching billing pages; breadcrumbs name billing sub-pages.

**Server changes (approved, decision 1):** `src/lib/billing/admin-read.ts`, read-only queries only (orders, payments with refunds/disputes/reviews and take-back basis, reviews with decisions, events, counts). Rows carry ids, amounts, statuses and workspace names; no buyer email. **No new billing write paths**: the three actions are the existing ones, unchanged, with their own validation and audit entries. The guard test that allowed no billing pages now allows them only under `admin/(panel)/billing` (none for customers).

**Not touched:** review `rev_e873…` and the LeadsMunch dispute flag (staging data); prices, ledger, Stripe processing, subscriptions, Dodo.

**Tests:** `admin-read.test.ts` (empty database; purchase → refund → reduced decision matches the records with no personal data; stale orders and unprocessed events inferred). `e2e/w3.spec.ts` W3.6: overview labels, every tab's empty state, filters, breadcrumbs, admin-only; with synthetic records seeded into the local database: payment page (basis, refunds, review), refund dialog validation (not sent), a review dismissed through the existing action and shown in the decided list and the audit log, retry confirmation (not sent), phone width and axe on every billing page. `npm run check` 506 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 54 passed.

## W3.7 Settings and operations (2026-12-17)

**Built**
- **Audit log append-only in the database** (decision 3): migration `0022_audit_append_only.sql` adds triggers that refuse any `UPDATE` or `DELETE` on `admin_audit_log`; existing rows untouched; every legitimate audit write (inserts) still works. Page says entries can't be edited or deleted.
- **Audit log filters** (decision 4): admin (from those seen in the log), action or whole action group ("All: Billing", "All: Credits"…), target id, from/to dates in UAE time; URL state; unknown values ignored. `listAudit` gained the filters (index on action). Action labels moved to `src/lib/audit/labels.ts` (shared by the table and the filter).
- **Health check runs are audited** (S3): each "Run checks" writes `system.health_checked` with the admin, time, overall result and the names of failed checks.
- System health shows **Failures elsewhere**: failed payment events, failed imports, failed backups (7 days), each linking to its list.
- Filter controls get an explicit accessible name (`aria-label`), so their names don't include the selected option.

**Server changes (approved, decisions 3 and 4):** one migration (two triggers, one index), audit query filters, one audit write on the health route. No other behaviour changed. Settings, launch controls, reveals & exports, limits and backups keep their existing pages and controls.

**Tests:** `data-ops.test.ts` (filters by admin, action, action group, target and dates; UPDATE and DELETE refused, inserts still work). `e2e/w3.spec.ts` W3.7: health run appears under "All: System", group filter excludes other actions, future dates show nothing, unknown values ignored, axe clean. Four older browser tests now read audit entries from the table (the filter's option list repeats the action names). `npm run check` 508 passed; `npm run test:d1` 34 passed (includes the upgrade with data); `npm run build:cf` passed; full `npm run e2e` 58 passed (run together with the W3.8 checks).

## W3.8 Final verification (2026-12-17)

**Checked**
- **Every admin page** calls `getAdminAccess()` before rendering, and **every admin API handler** calls `requireAdminApi()` as its first statement (sign-in and sign-out excepted): static test over the source tree (`src/lib/admin/admin-guards.test.ts`), so a new page or route can't ship without it.
- At runtime, **every admin API route and method** (42 route files) refuses a request with no admin session (403), and every state-changing method refuses a signed-in request from another site (403).
- **No unmasked contact values or secrets** in admin page sources: every admin route plus detail pages reached from imports, data sources, workspaces, customers and payments, after the other specs have imported the synthetic B2B and fitness files; checked against every email and UAE phone number in those files, and against Stripe key, webhook secret and admin secret patterns. None found (S5 closed).
- **Denied state**: admin pages opened without a session show no admin content.
- Every admin route at 390, 768 and 1280: one title, no sideways scroll, zero axe violations (W3.0 test, now including the billing pages). W2 customer suite passes unchanged.

**Server changes:** none (tests only).

**Tests:** `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 58 passed.

## W3 summary

All phases W3.0–W3.8 are on staging. Approved server changes only: read-only dashboard and billing queries (decision 1), the audited member-limit action (decision 2), the append-only audit log migration (decision 3), audit filters (decision 4), and an audit entry for health runs (S3). No changes to prices, the credit ledger, reveal or export rules, Stripe processing, subscriptions, Dodo, Cloudflare Access, secrets or production. Review `rev_e873…` and the LeadsMunch dispute flag were not touched. Open items unchanged: customer account suspension and admin roles deferred (decisions 5 and 8); reconciliation run results not stored (decision 7).
