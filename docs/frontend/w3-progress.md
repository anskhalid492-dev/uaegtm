# W3 admin dashboard: phase reports

Status: **In progress on staging** (approved plan: [w3-admin-plan.md](w3-admin-plan.md), C-67). One section per phase, newest last. Production unchanged.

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
