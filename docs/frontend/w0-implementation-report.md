# W0 shared design system: implementation report

Status: **Built on staging, awaiting founder review** (2026-12-17). Not in production. Billing screens (4.1d) do not start until the founder approves W0.

Scope: the approved W0 proposal ([proposal](w0-design-system-proposal.md)) with the founder's design directions: Lucide icons, 4px squared corners, UAEGTM brand and colours unchanged, one system for the customer app and admin. No billing, checkout, payment-history or subscription screens were built. No Dodo work. No backend, ledger, billing, Access, secret or production changes.

Live reference: **Admin → System → Design system** (`/admin/design-system`) on staging.

## 1. Components implemented (new)

All in `src/components/ui/` (import from `@/components/ui`) unless marked *pattern* (`src/components/patterns/`, import from `@/components/patterns`).

| Component | What it is for | Accessibility |
|---|---|---|
| `Icon` | One Lucide icon set, 16px, stroke 1.75 | Decorative (`aria-hidden`) unless given a `label` |
| `Amount`, `Credits` | Money (`AED 45.00`, from minor units) and credit counts (`1,240 credits`, `1 credit`) | Tabular figures |
| `StatCard` | One headline figure with label and hint | Plain text, no colour-only meaning |
| `Card` | Choice or content block; `selected` state (2px green border) | `as` lets it be a `label`/`li` etc. |
| `DescriptionList` | Label/value pairs for record details | Semantic `dl` |
| `Banner` | Page-wide state (test mode, maintenance, spending paused); info/warn/error | `role="status"` |
| `ToastProvider`, `useToast` | Short confirmations; 6 s, paused on hover/focus, max 3 | `aria-live="polite"` region; errors are never toasts |
| `Dialog` | Focused task in a native `<dialog>` | Focus trapped by the browser, Esc closes, focus returns |
| `ConfirmDialog` | Rebuilt on `Dialog`; **same API**, existing callers unchanged | As above |
| `Drawer` | Side panel (start/end) for previews, filters, mobile navigation | Native modal dialog; backdrop click and Esc close |
| `Menu` | Row/action menus | `menu`/`menuitem`; ↑ ↓ Home End, Esc returns focus, Tab and outside click close |
| `Tabs` | Sections of one page | Roving tabindex; ← → Home End |
| `Tooltip` | Short help on hover/focus | `aria-describedby`; Esc hides |
| `Skeleton`, `SkeletonBlock` | Loading placeholders | Hidden from screen readers |
| `Steps` | Short sequences (e.g. a future purchase flow) | `aria-current="step"` |
| `Breadcrumbs` | Location in deep pages; below 1024px only the current page | `nav` + `aria-current="page"` |
| `CopyValue` | Copy an identifier | Announces "Copied" |
| `SearchInput` | Search box with clear and pending states | `role="search"`, labelled |
| `FilterBar`, `FilterChip` | Active filters; include/exclude said in words, removable | Group "Active filters"; remove buttons named |
| `Pagination` | Previous/next with range text (links or buttons) | `nav` labelled |
| *pattern* `AppShell` | Shared page frame: sidebar on desktop (≥1024px), top bar + navigation drawer below | Drawer closes on navigation and on resize to desktop |
| *pattern* `NavItem` | Sidebar link with active state | `aria-current="page"` |
| *pattern* `ListLayout`, `DetailLayout`, `SettingsSection`, `FlowLayout` | Page templates | Landmarks and heading order |

Changed: `Badge` (`StatusBadge` tones) gained `pending` and `info`; `LoadingRows` now uses `Skeleton`.

## 2. Components reused (unchanged)

`Button`, `Field`/`Input`/`Select`/`Textarea`/`Checkbox`, `Notice`, `StatusBadge`, `DataTable`, `EmptyState`/`ErrorState`, `PageHeader`, `Panel`, `Logo`/`LogoSymbol` from design system v1, plus the admin `AdminShell`, admin navigation registry (`src/lib/admin/nav.ts`) and `WorkspaceSwitcher`. No second component library, no Radix/shadcn, no new colour tokens.

## 3. Where W0 is already used

- **Customer app shell** (`src/app/app/layout.tsx`) now uses `AppShell` + `NavItem`. Same links, same permission checks (each link still only shows when `can(role, …)` allows it). On phones and tablets the navigation moved into a drawer behind a menu button; the top bar shows the credit balance.
- **Customer credits page** figures use `StatCard` + `Credits` (two per row on phones).
- **Admin shell**: breadcrumbs use `Breadcrumbs` (below 1024px only the current page shows, so it never gets squeezed out); the mobile menu button is a labelled Lucide icon; on phones Notifications is a bell icon (same accessible name); the admin email shows from 1280px.
- **Root layout** wraps the app in `ToastProvider`.

## 4. Tokens

Kept from v1 (no colour changes): white, green `#00843D`, ink `#171717`, brand red only for large/decorative use, separate semantic error red, IBM Plex Sans/Mono, 4px `rounded`.

Added:
- `--shadow-overlay` (the only shadow; menus, dialogs, drawers, toasts) in `src/app/globals.css`.
- `src/lib/design/tokens.ts`: `SPACING` (4–64 on a 4px grid), `RADII`, `BREAKPOINTS` (640/768/1024/1280), `LAYERS` (sticky 20, menu 30, drawer 40, dialog 50, toast 60), `WIDTHS`.
- `src/lib/format.ts`: `formatMoney`, `formatCredits` (en-US digits, AED).

## 5. Files

Created: `src/components/ui/{icon,amount,stat-card,card,description-list,banner,toast,dialog,drawer,menu,tabs,tooltip,skeleton,steps,breadcrumbs,copy-value,search-input,filter,pagination}.tsx`, `src/components/patterns/{app-shell,nav-item,page-layouts,index}.tsx|ts`, `src/lib/format.test.ts`, `e2e/w0.spec.ts`, this report.

Modified: `package.json`, `package-lock.json`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/app/layout.tsx`, `src/app/app/credits/page.tsx`, `src/app/admin/(panel)/design-system/reference.tsx`, `src/components/admin/admin-shell.tsx`, `src/components/ui/{badge,confirm-dialog,states,index}.tsx|ts`, `src/lib/design/tokens.ts`, `src/lib/format.ts`, `e2e/customer-auth.spec.ts`, `docs/frontend/w0-design-system-proposal.md`, `docs/brand/brand.md`, `docs/roadmap.md`, `docs/decisions/register.md`.

## 6. Dependencies

| Package | Version | Licence | Why |
|---|---|---|---|
| `lucide-react` | 1.94.0 | **ISC** (the proposal said MIT; corrected) | Approved icon set. Named imports are tree-shaken, so only icons actually used are shipped. |

No other dependency was added. Dialogs, drawers, menus and tooltips use the browser's native `<dialog>` and small local code instead of a UI library.

## 7. Tests (run locally on 2026-12-17)

| Check | Result |
|---|---|
| `npm run check` (lint, typegen + tsc, Vitest) | Pass: 61 files, 477 tests passed, 3 skipped (pre-existing skips) |
| `npm run test:d1` (real D1 engine) | Pass: 12 files, 34 tests |
| `npm run build:cf` | Pass |
| `npm run e2e` (full Playwright suite, incl. new `e2e/w0.spec.ts`) | Pass: 32 tests |

`e2e/w0.spec.ts` covers keyboard use of tabs, menu, tooltip, dialog, drawer, confirm dialog, toast, filters, search clear, steps and breadcrumbs; no sideways scrolling and axe (WCAG 2.1 A/AA) with zero violations at 390, 768 and 1280px on the reference page, the admin shell and the customer app shell; drawer focus return and close-on-navigate; the admin top bar keeps the current page name readable at every width (a check added after review found it squeezed to a few pixels on phone and tablet in the first W0 build; fixed).

**One existing test changed because of W0 (intended behaviour change, not a regression in function):** `customer-auth.spec.ts` "works on a phone" clicked an always-visible Account link. On phones the navigation is now in the drawer, so the test opens the menu first, then checks Account and that Sign out is in the drawer. The guarantee it tests (Account and Sign out reachable on a phone) is unchanged.

No unrelated pre-existing failures were found in this run.

## 8. Desktop, tablet and mobile

Checked by the e2e suite and by reviewing screenshots at 1280×720, 768×1024 and 390×844: customer app (desktop sidebar; tablet and phone top bar + drawer), credits page, account page on a phone, admin shell and its mobile menu, the reference page, and open menu, dialog, drawer and toast states. No sideways scrolling at any size.

## 9. Limitations and remaining work

- Not reviewed by the founder; not on production.
- Existing customer and admin pages keep their current content; only the shells, credits figures and breadcrumbs moved onto W0. Other screens adopt W0 components as W2/W3 rebuild them.
- On phones, Sign out is in the navigation drawer (one extra tap).
- `Combobox`/multi-select filter picker and a date picker were not in the agreed W0 list; they come with the search screens (W2).
- Existing copy on the credits page says "Credits come with plans when UAEGTM launches", which implies plans; fix with the billing screens (4.1d) once pricing (O-03) is decided.
- Dark mode and Arabic/RTL: logical CSS is used throughout, but RTL is not tested yet.
