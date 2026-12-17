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
