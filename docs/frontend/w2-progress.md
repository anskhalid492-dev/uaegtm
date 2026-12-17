# W2 customer application: phase reports

Status: **In progress on staging** (approved plan: [w2-customer-app-plan.md](w2-customer-app-plan.md), C-65, C-66). One section per phase, newest last. Production unchanged.

## W2.0 Foundations and navigation (2026-12-17)

**Built**
- Navigation grouped as Home · Search (People, Companies, Local businesses) · Your work (Lists, Exports) · Workspace (Credits & usage, Team, Settings), with Lucide icons. Same permission checks as before (each link still shows only when the role allows it; the server re-checks every page).
- `FeatureState` (`src/components/app/feature-state.tsx`): one component and one set of words for suspended workspace, paused credit spending, not found, temporarily unavailable and rate limited. Replaces the profile-only `LoadProblem` and the ad-hoc notices on the list, business, person and company pages.
- Paused credit spending now shows on **every** customer page (it used to show only on the credits page), naming the support address from Admin settings (`contact_email`), never a hardcoded one.
- Breadcrumbs on detail pages (person, company, business, list). `Breadcrumbs` gained `collapse="parent"`: below 1024px it shows a back link to the parent instead of the trail.

**Deliberately later:** row selection in `DataTable`, `BulkBar`, `CreditQuote`, `RecordHeader` and `ContactFieldRow` are built in the phase that first uses them (W2.2–W2.4), so no unused code ships.

**No backend changes.** No API, ledger, reveal, export, suppression or permission logic touched.

**Tests:** `npm run check` 480 passed (3 skipped, pre-existing); `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 35 passed, including new `e2e/w2.spec.ts` (navigation groups and current page at 390/768/1280 with axe; breadcrumbs and phone back link; not-found states; paused spending set and cleared by an admin and shown on four pages).
