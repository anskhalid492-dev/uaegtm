# W2 Customer application frontend: implementation plan

Status: **Confirmed** (C-66, 2026-12-17) with decisions: member limits stay admin-only; per-page selection; phase order as below. Progress: [w2-progress.md](w2-progress.md).

Foundation: the approved W0 design system (C-65, staging `52b5d69`): Lucide icons, existing UAEGTM colours, 4px corners, existing components and tokens. W2 uses W0 as it is and does not redesign it. Where W2 needs something new, it is added as a reusable W0-style component, not as page-specific styling.

Out of scope: billing screens (4.1d), subscriptions, Dodo, production changes, real data (L3), Opportunity Finder, the marketing site (W1) and admin screens (W3).

---

## 1. What exists today (inspected 2026-12-17)

Most of the customer app's **functionality** already exists from Phases 2 and 3 and is tested. What's missing is mostly a consistent, complete **frontend** on W0, plus a few gaps listed in §2.

| Area | Route(s) | Backend (reused as is) | Frontend today |
|---|---|---|---|
| Shell, navigation, workspace switch | `src/app/app/layout.tsx` | `requireWorkspacePage`, `authorize`, `can()`, launch controls | **On W0** (AppShell, NavItem). No icons in nav, no grouping |
| Home | `/app` | none | Placeholder text ("Search opens here at launch"); no real data |
| Onboarding, new workspace, invitation accept | `/onboarding`, `/app/workspaces/new`, `/invite/[token]` | `onboard`, `create_workspace`, `accept_invitation` actions | v1 components, works |
| Workspace settings | `/app/settings` | `update_workspace`, `delete_workspace`, `leave_workspace` | v1 `Panel`/`Field`; works |
| Account | `/app/account` | Better Auth sessions | v1; works |
| Members, invitations, roles | `/app/settings/team` | `invite`, `resend_invitation`, `revoke_invitation`, `change_role`, `remove_member`, `transfer_ownership`; `canChangeRole`, `invitableRoles` | v1; works, phone-tested |
| People search | `/app/people` | `POST /api/app/b2b-search` (`PeopleQuery`: text, seniority, function, emirates, industries, size bands, company, flags; cursor; counts labelled exact / at least) | One 616-line client component; hand-rolled table and filters; URL state; bulk save/list/reveal/export |
| Companies search | `/app/companies` | same API (`CompanyQuery` also supports **countries, employees, revenue, founded ranges, domain**) | Same component; **range and domain filters not in the UI** |
| Person profile | `/app/people/[id]` | `profile-load.ts`, `contactFieldViews` (server-side masking), `listContext` | v1 `Panel`; contact fields, earlier roles, lists |
| Company profile | `/app/companies/[id]` | same; related people (`PeopleList`, total) | v1; keywords, technologies, people at company |
| Reveal | profile + search selection | `reveal.preview` → quote → `reveal.confirm` (token + idempotency key; `quote_changed`; suppression; switches; production lock) | `RevealConfirm`, `ContactFields`, `BulkReveal` (v1 ConfirmDialog) |
| Saved and lists | `/app/lists`, `/app/lists/[id]`, profile controls | `list.*`, `item.save/unsave` actions; system "Saved" list per person and kind; limits 200 lists / 10,000 items | v1; hand-rolled tables |
| CSV export and history | search/list selection, `/app/exports`, `GET /api/app/exports/[id]/download` | `export.preview/confirm`; streamed CSV; free re-download 7 days; per-batch suppression; limits | `ExportButton`, `ExportsTable` (DataTable) |
| Local business search and profile | `/app/search`, `/app/search/[id]` | `POST /api/app/search` (text, emirates, categories, flags; counts) | 248-line client component; hand-rolled table; profile with opening hours |
| Credits and usage | `/app/credits` | `creditSummary`, `listLots`, `upcomingExpirations`, `listEntries`, `usageByProduct`, `usageByMember` (team permission) | Partly on W0 (StatCard); rest v1 |
| Permissions | everywhere | owner / admin / member (`src/lib/workspaces/authz.ts`) | Links hidden by role; server re-checks every action |

Tests already covering this: `e2e/b2b.spec.ts` (search, profiles, save, lists, reveal), `e2e/workspaces.spec.ts` (onboarding, invitations, roles, isolation, suspension, team on phone), `e2e/credits.spec.ts`, `e2e/customer-auth.spec.ts`, plus unit and D1 tests for every service.

## 2. What's missing

1. **Home dashboard** with real workspace data (it is a placeholder today).
2. **Consistent W0 screens**: search, profiles, lists, exports, local search and settings still use hand-rolled tables, filters and v1 panels. Filters don't collapse into a drawer on phones; tables don't have one shared selection model.
3. **Company filters the API already supports**: countries are in the UI; employees, revenue, founded year and domain are not.
4. **One shared search frame** for People, Companies and Local businesses (filters, active-filter chips, counts, results, selection, bulk actions, pagination), instead of two large one-off components.
5. **Clear feature states**: reveals or exports switched off, real data not approved, spending blocked, member limit reached, suspended workspace, rate limited, search unavailable. Each exists on the server; the UI shows some of them inconsistently.
6. **Export detail**: what was exported (fields, counts, status, expiry, re-download) as a drawer from the history table.
7. **Credits page** finished on W0, including "your own usage" for members, plus a fix for the copy that implies plans.
8. **Accessibility and responsive checks** (axe, keyboard, 390/768/1280) on every customer screen, not only some.

Not missing (no new backend needed): search, counts, profiles, masking, reveals, exports, lists, saved items, members, invitations, roles, credits reports.

## 3. Rules for W2

- **Reuse the backend as it is.** All data comes from the existing APIs (`/api/app/actions`, `/api/app/b2b-search`, `/api/app/search`, `/api/app/exports/[id]/download`) and the existing server-side library functions used by server components. W2 adds **no new business logic** and **no ledger, reveal or export rule changes**.
- **Server decides.** The UI hides or disables what a role can't do, but every page and action still checks on the server (`requireActiveWorkspacePage`, `authorize`). A workspace id from the browser stays a hint.
- **No invented data.** Empty workspaces show empty states. Specimens appear only on the admin design-system page. Counts keep their "exact" / "at least" labels. Masked values come from the server.
- **Reveals and exports** always go preview → quote (credits, records, already-unlocked fields) → confirm with the token and idempotency key; `quote_changed` shows the new quote; nothing is charged in the browser.
- **One component, many pages.** Search, tables, record headers, feature states and quotes are shared components with tests.
- **Staging only.** Production keeps sign-in closed, reveals/exports locked in code, and real data refused.

## 4. Shared building blocks (added first, used by every phase)

All live in `src/components/app/` (customer-only compositions of W0 components) unless noted.

| Block | Purpose | Built from |
|---|---|---|
| `SearchFrame` | Filters panel (sidebar on desktop, `Drawer` below 1024px), `SearchInput`, `FilterBar` + `FilterChip`, total with exact/at-least label, results slot, bulk-action bar, `Pagination` (cursor) | W0 SearchInput, FilterBar, Drawer, Pagination |
| `useSearchState` | URL ↔ filters (shareable, back button works), debounced requests, results and counts as separate requests, abort on change, `Problem` states (busy, rate limited with retry-after, unavailable, invalid) | Logic extracted from today's `b2b-search.tsx` / `local-search.tsx` (moved, not rewritten) |
| `FacetFilter`, `RangeFilter`, `FlagFilter` | Include/exclude multi-select with counts; min/max ranges; "has" flags | W0 Checkbox, Input, Tooltip |
| `DataTable` selection | Optional row selection (checkbox column, select page, keyboard), sticky header kept | Extends the v1 `DataTable` (one table component) |
| `BulkBar` | "N selected" + Save, Add to list, Reveal, Export; permission-aware | W0 Button, Menu |
| `RecordHeader` | Profile header: name, subtitle, key badges, actions (Save, Add to list, Reveal, Export), `Breadcrumbs` back to results | W0 PageHeader parts, Breadcrumbs |
| `ContactFieldRow` | Masked or unlocked value from the server, status, Reveal button, `CopyValue` once unlocked | Existing `ContactFields` logic on W0 |
| `CreditQuote` | Quote shown before any charge: records, fields, new vs already unlocked vs unavailable, credits, balance after | W0 DescriptionList, Credits |
| `FeatureState` | One place for: off, not approved, no permission, spending blocked, member limit, suspended, unavailable, rate limited; plain words + what to do | W0 Banner, Notice, EmptyState |
| `AppPage` templates | `ListLayout`, `DetailLayout`, `SettingsSection` from W0 applied to every customer route | W0 patterns |

## 5. Phases

Each phase ends with: `npm run check`, `npm run build:cf`, `npm run test:d1`, full `npm run e2e`, screenshots at 390/768/1280, commit to `staging`, CI and staging build verified, short report. Every phase is shippable on its own.

### W2.0 Foundations and navigation (S)
- Routes: `/app` layout only.
- Work: the §4 blocks that aren't search-specific; nav icons (Lucide) and grouping (Search: People, Companies, Local businesses · Work: Lists, Exports · Workspace: Credits & usage, Team, Settings); breadcrumbs on detail pages; `FeatureState`; `DataTable` selection.
- API: none new.
- Depends on: W0 (approved).
- Acceptance: nav shows only what the role may use (member: no Team management actions, no team usage; owner/admin: all); active item announced (`aria-current`); drawer navigation on phones; axe clean; existing e2e unchanged and green.

### W2.1 Home dashboard (S)
- Route: `/app`.
- Shows, all from existing functions, scoped to the current workspace: credit balance and reserved (`creditSummary`, if `credits.view`); recent lists (`listLists`), recent exports (`listExports`, if `exports.create`); saved counts; quick search box that goes to People/Companies/Local; "Invite your team" for `members.invite`; feature-state banner if reveals/exports are off or spending is blocked.
- New workspace: every block has an empty state with the next step. No sample records.
- API: none new (server component reads).
- Acceptance: a new workspace shows only empty states; after the e2e creates a list and an export they appear; a member never sees team usage; another workspace's data never appears (isolation test).

### W2.2 B2B search: People and Companies (L)
- Routes: `/app/people`, `/app/companies` (URLs and query parameters kept compatible).
- Work: rebuild on `SearchFrame` + `useSearchState`; People filters as today; Companies adds **employees, revenue, founded year ranges and domain** (already in `CompanyQuery`); results in `DataTable` with selection; bulk Save / Add to list / Reveal / Export; counts with exact / at-least labels; "results withheld" and "partial page" notes from the API; filters in a drawer on phones.
- Replaces `src/components/search/b2b-search.tsx` (logic moved into the shared hook; the old component removed, no dead code).
- API: `POST /api/app/b2b-search` as is.
- Acceptance: every filter round-trips through the URL; include and exclude both work; counts match the API response labels; rate limit shows the wait time and keeps filters; selection survives paging only within the page (stated in the UI); bulk actions respect switches and role; keyboard-only search, filter, select and open a profile; 390/768/1280 without sideways scroll.

### W2.3 Company and contact profiles (M)
- Routes: `/app/companies/[id]`, `/app/people/[id]`.
- Work: `DetailLayout` + `RecordHeader`; `DescriptionList` for facts; `Tabs` where a profile has sections (Overview, People at company, History); related people with link to a pre-filtered People search (`companyId`); provenance/observation dates labelled as "seen in our data from…" (never hire dates); `ContactFieldRow` for email/phone; not-found, withdrawn, suppressed and unavailable states via `FeatureState`.
- API: existing loaders (`profile-load.ts`, `contactFieldViews`, `listContext`).
- Acceptance: masked values never reach the browser before unlock (checked in the e2e by reading the HTML); a company switchboard is never shown as a person's direct phone; deleted or suppressed records show the unavailable state and no actions.

### W2.4 Reveal and credit consumption (M)
- Where: profile contact rows, search bulk bar, list bulk bar.
- Work: one `RevealFlow` (Dialog): preview → `CreditQuote` → confirm; states for `quote_changed` (shows the new quote, asks again), insufficient credits, spending blocked, member limit, reveals off, real data not approved, partial unavailability; after success the values appear and a toast confirms ("Unlocked 12 emails · 12 credits used"); balance in the top bar refreshes.
- API: `reveal.preview`, `reveal.confirm` as is (token + idempotency key generated per confirmation).
- Acceptance: double-click and retry never charge twice (idempotency, already tested on D1; e2e checks one ledger entry); already-unlocked fields cost 0 and say so; a member without `credits.use` can't start a reveal and the server refuses a direct call; quote change path tested.

### W2.5 Saved items and lists (M)
- Routes: `/app/lists`, `/app/lists/[id]`; Save / Add to list controls everywhere.
- Work: lists table (`DataTable`) with kind, visibility (private / workspace), items, updated, owner; "Saved" system lists shown first and not renamable or deletable; list detail with the same result rows as search, selection, bulk remove / reveal / export; create, rename, delete via `Dialog` / `ConfirmDialog`; limits shown before they're hit.
- API: `list.create/rename/delete/add/remove`, `item.save/unsave`, `listLists`, `listItems` as is.
- Acceptance: a private list is invisible to other members; workspace lists can be managed only by their creator or an admin/owner (as `canManage`); unavailable records in a list are counted and explained, never shown; 10,000-item and 200-list limits produce the server's message.

### W2.6 CSV exports and history (M)
- Routes: export from search/list selection; `/app/exports`.
- Work: `ExportFlow` (Dialog): choose records (selection or list), fields, `CreditQuote` (new unlocks charged, already unlocked free), confirm, then the streamed download starts; history in `DataTable` with export status (`confirmed`, `downloaded`, `expired`) and the last download outcome (`completed`, `interrupted`, `failed`), counts, creator, re-download until expiry; `Drawer` with export detail (fields, record count, charged credits, expiry, download history). Only the export's creator and workspace may re-download (as the server enforces).
- API: `export.preview`, `export.confirm`, `GET /api/app/exports/[id]/download`, `listExports` as is.
- Acceptance: no export file or CSV content is stored or logged (server rule unchanged and already covered by unit and D1 tests); an interrupted download shows "interrupted" and the free re-download; another member can't re-download someone else's export; daily and concurrent limits show the server's message.

### W2.7 Local business search and profiles (M)
- Routes: `/app/search`, `/app/search/[id]`.
- Work: same `SearchFrame`; filters as the API supports (text, emirates, categories, flags); profile on `DetailLayout` with opening hours, location, categories, sources/observation dates; Save / Add to list. No reveal or export (the backend has none for local businesses); the UI says nothing about them rather than showing disabled buttons.
- API: `POST /api/app/search` as is.
- Acceptance: as W2.2 for search behaviour; categories and emirates come from the core database, never hardcoded.

### W2.8 Workspace settings, members, invitations, roles, account (M)
- Routes: `/app/settings`, `/app/settings/team`, `/app/account`, `/app/workspaces/new`, `/onboarding`, `/invite/[token]`.
- Work: `SettingsSection` layout; members `DataTable` with role `Menu` actions; invite `Dialog` (roles limited by `invitableRoles`); pending invitations with resend/revoke; transfer ownership and delete workspace behind `ConfirmDialog` with the recent-sign-in rule; leave workspace; sessions on Account.
- API: existing actions as is.
- Acceptance: an admin can't promote to owner or remove an owner (server); invitations never bypass launch controls; owners need a recent sign-in for transfer/delete; team page works on a phone (existing test kept).

### W2.9 Credits and usage (S)
- Route: `/app/credits`.
- Work: finish on W0: `StatCard`s, allocations with expiry, upcoming expirations, transactions table with filters and pagination (`listEntries`), usage by product, usage by member (only with `credits.view_team`; members see their own usage); spending-blocked and review banners; replace "Credits come with plans when UAEGTM launches" with neutral copy ("No credits yet. Credits added to this workspace appear here."). No purchase buttons (billing is 4.1d).
- API: existing report functions as is.
- Acceptance: member sees shared balance and only their own usage (existing test kept); numbers equal the ledger (e2e compares with the admin view of the same workspace).

### W2.10 States, accessibility and responsive pass (S)
- Every customer route checked for: loading (skeletons, never layout jumps), empty, error with retry, no permission, feature off, suspended workspace, rate limited, offline/unavailable.
- Acceptance: a single `e2e/w2-states.spec.ts` visits every route at 390/768/1280, runs axe (zero violations), checks no sideways scroll, and forces each state where it can (role switch, switches off in admin, suspended workspace, rate limit).

## 6. Permissions matrix (enforced on the server; the UI mirrors it)

| Capability | Owner | Admin | Member |
|---|---|---|---|
| Search, profiles, save, own lists | ✓ | ✓ | ✓ |
| Manage workspace lists made by others | ✓ | ✓ | — |
| Reveal (credits.use) | ✓ | ✓ | ✓ (subject to member limits) |
| Export (exports.create) | ✓ | ✓ | ✓ |
| Credits: balance + own usage | ✓ | ✓ | ✓ |
| Credits: usage by member | ✓ | ✓ | — |
| Invite, change roles, remove members | ✓ | ✓ (not owners) | — |
| Workspace settings | ✓ | ✓ | view |
| Delete workspace, transfer ownership | ✓ | — | — |

## 7. Order and dependencies

W2.0 → (W2.1, W2.2) → W2.3 → W2.4 → W2.5 → W2.6 → W2.7 → W2.8 → W2.9 → W2.10.
W2.4–W2.6 depend on W2.2/W2.3 (selection and profiles). W2.7 reuses W2.2's frame. W2.8 and W2.9 are independent and can move earlier if you prefer. When billing screens (4.1d) are scheduled, they reuse `CreditQuote` and `StatCard`.

## 8. Decisions for you

1. **Member spending limits in the customer app.** The ledger already supports per-member monthly limits (`setMemberLimit`, enforced by the database), but no customer action exposes it. Options: (a) leave it to UAEGTM admins for now (no backend change), recommended; (b) add a `members.set_limit` action for owners/admins in W2.8 (new route code, no ledger rule change).
2. **Search selection across pages.** Recommended: selection is per page, and "Select all N matching" uses the list/export paths that already work on whole lists. Alternative: a cross-page basket (more state, more risk).
3. **Order of W2.8/W2.9** (settings and credits) vs search work, if you want those done first.

## 9. Not changed by W2

Credit ledger, prices, reveal/export rules, suppression and privacy checks, search service, counts logic, launch controls, workspaces model, billing, Access, secrets, production.
