# W0: Shared frontend foundation (proposal)

**Status:** Proposed (2026-12-17). **Not implemented.** Nothing in this document is built until the founder approves it. Billing screens (4.1d) wait for that approval (P4-4).

## 1. What W0 is

W0 turns the existing design system v1 (Phase 2.1, `src/components/ui`, live at `/admin/design-system`) into **one shared foundation** for all three surfaces:

| Surface | Today | With W0 |
|---|---|---|
| Marketing site (`uaegtm.com`) | Placeholder home page | Same tokens and type; marketing layouts (W1) |
| Customer app (`/app`) | Working pages, some hand-styled pieces (credit stat boxes, sidebar) | App shell, page templates and shared patterns (W2) |
| Admin (`/admin`) | Registry-driven shell, v1 components | Same shell rules; admin keeps its denser layout (W3) |

**Rule:** extend v1, don't replace it. What already works keeps its name and behaviour; W0 adds what's missing and moves hand-styled pieces into shared components. The domain move (`app.` / `admin.` subdomains) is deferred and independent: W0 doesn't depend on hostnames.

## 2. Design tokens

### 2.1 Colour (confirmed, unchanged)

| Token | Hex | Use |
|---|---|---|
| `ink` | `#171717` | Text, headings (17.9:1) |
| `muted` | `#5A615E` | Secondary text, labels (AA) |
| `subtle` | `#8A918D` | Placeholders, disabled, decoration only |
| `brand-green` | `#00843D` | Primary actions, links, active states (4.81:1) |
| `brand-green-hover` | `#006B31` | Hover, pressed; green text on tint |
| `brand-green-tint` | `#E6F2EA` | Selected rows, success backgrounds |
| `brand-red` | `#FF0000` | Logo and large display moments only (never text under 24px, never errors) |
| `danger` / `-hover` / `-tint` | `#B42318` / `#912018` / `#FDECEA` | Errors and destructive actions |
| `warn` / `-tint` | `#8A5A00` / `#FFF4DB` | Warnings |
| `surface` | `#F5F7F6` | Bands, sidebars, hover rows |
| `line` / `line-strong` | `#E2E6E4` / `#CDD3D0` | Dividers / control borders |

**Proposed additions:**
- an `info` tone (ink on a pale neutral tint, no new hue);
- three **product marks** for B2B, Local Business and Creator (icon plus a thin rule colour, never text or fills), to be chosen with the product identities.

No dark mode at launch.

### 2.2 Typography (confirmed, extended for marketing)

IBM Plex Sans for UI and IBM Plex Mono for identifiers only, with tabular figures everywhere.

| Role | Size/line | Weight |
|---|---|---|
| Display (marketing only) | 44/52 desktop, 32/40 mobile | 600 |
| Page title | 24/32 | 600 |
| Section | 16/24 | 600 |
| Body | 14/20 (app, admin); 16/26 (marketing) | 400 |
| Small | 12/16, never smaller | 400–500 |
| Figures (stat cards) | 24/32 | 600, tabular |

### 2.3 Spacing, borders, radii, elevation, motion

- **Spacing:** 4px base. Use 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 only. Page padding 20 (mobile), 40 (desktop). Panel padding 16.
- **Borders:** 1px `line` for dividers and panels; 1px `line-strong` for controls; 2px `brand-green` focus outline, offset 2px (already global).
- **Radii:** 4px for controls, panels, cards and dialogs (today's `rounded`); full for badges, avatars and toggles; 0 for table cells. The look stays precise and squared-off.
- **Elevation:** none on the page. One shadow only, for floating layers (dialogs, menus, toasts).
- **Motion:** 120–160ms opacity/position for opening and closing layers, and nothing that moves by itself. Reduced motion is respected (already global).
- **Breakpoints:** `sm` 640, `md` 768, `lg` 1024, `xl` 1280. Content max width 1200 in the app; 1120 reading width on marketing pages.
- **Layers (z-index):** content, sticky headers, drawer, dialog, toast, in that order and named in tokens.

Tokens stay in `globals.css` (`@theme`) and `src/lib/design/tokens.ts`. The existing test keeps them identical and checks contrast.

## 3. Components

### 3.1 Already built (v1, kept)

`Button` (primary, secondary, quiet, danger; sm, md; busy) · `Field` · `Input` · `Select` · `Textarea` · `Choice` · `Notice` · `Panel` · `PageHeader` · `StatusBadge` · `EmptyState` · `ErrorState` · `LoadingRows` · `DataTable` · `ConfirmDialog` · `Spinner` · `Logo` / `LogoSymbol`

### 3.2 Added in W0

| Component | Purpose | Notes |
|---|---|---|
| `StatCard` | A number with label and hint (balances, counts) | Replaces the hand-styled credit boxes |
| `Card` | Grouped content with optional header/footer and one action | For pack choices, summaries |
| `DescriptionList` | Label → value pairs | Profiles, order details |
| `Tabs` | Sections within a page | Keyboard arrows; URL-synced where useful |
| `Dialog` | General modal (forms, details) | `ConfirmDialog` builds on it |
| `Drawer` | Side sheet: record preview, mobile navigation | Focus trapped; Esc closes |
| `Menu` | Row and overflow actions | Keyboard navigable |
| `Toast` | Short confirmation after an action ("Export started") | `aria-live=polite`; never for errors that need action (those use `Notice`) |
| `Banner` | Page-wide state: **Test mode**, maintenance, spending paused | One at a time; can't be dismissed while it applies |
| `FilterBar` + `FilterChip` | Multi-select, include/exclude, ranges, active-filter chips | For search (Phase 3 SearchService) |
| `SearchInput` | Search box with clear and pending states | |
| `Pagination` | Cursor-based "Previous / Next" with range text | Matches the cursor search API |
| `Skeleton` | First-load placeholders shaped like the content | `LoadingRows` becomes one of its forms |
| `Steps` | A short sequence (checkout, import) | Shows only real steps |
| `Breadcrumbs` | Location in deep admin pages | Admin registry already provides the data |
| `Tooltip` | Short explanation of an icon or term | Never the only place for required information |
| `Amount` / `Credits` | Formatting money (AED 45.00, minor units in) and credits (1,000 credits) | One place for currency and plural rules |
| `CopyValue` | IDs with copy button (order, export) | Mono font |
| `Icon` | One icon set used everywhere | Lucide (ISC licence, tree-shaken, no runtime cost); approved by the founder and built, see [implementation report](w0-implementation-report.md) |

### 3.3 Shared patterns (built from components)

- **App shell:** sidebar on `lg+` (logo, workspace switcher, credit balance, navigation, account); top bar plus `Drawer` navigation below `lg`.
- **Admin shell:** today's registry-driven shell, on the same tokens and components; denser tables.
- **Marketing layout:** header, sections, footer; same type and colour, larger type scale (W1).
- **Page templates:**
  - **List:** header, filter bar, table, pagination.
  - **Detail:** header, stat cards, tabs.
  - **Settings:** sections with forms and one save per section.
  - **Flow:** single column with `Steps`.

## 4. States (every page and component)

| State | Pattern |
|---|---|
| First load | `Skeleton` in the shape of the content; no spinners on empty pages |
| Action in progress | The button shows `busy` and keeps its label; the rest of the page stays usable |
| Empty, first use | What this is, plus one action ("Save your first list") |
| Empty, no results | Say why and offer "Clear filters" |
| Error | `ErrorState` / `Notice` saying what happened and what to do, plus Retry; a reference id when support may need it |
| No permission | Plain statement of who can do it; no disabled mystery buttons |
| **Pending verification** | For money and long jobs: "We're confirming your payment with Stripe…" with a calm status and automatic refresh. Never a success colour until confirmed |
| Partial data | What's missing is labelled, not silently blank |

## 5. Responsive behaviour

| Width | Behaviour |
|---|---|
| Desktop ≥1024 | Sidebar shell; tables at full density; filters inline |
| Tablet 768–1023 | Top bar plus drawer navigation; tables scroll sideways with a sticky first column; filters in a collapsible row |
| Mobile <768 | Single column; key tables (purchase history, lists, exports) switch to stacked rows; secondary columns move into a row's details. Filters in a drawer; actions in a bottom-aligned bar. Touch targets at least 40px |

Search results stay a table on every size: it's a desktop-first product, but every task remains possible on mobile.

## 6. Accessibility and interaction rules

**Accessibility:**
- **Target:** WCAG 2.1 AA, plus the cheap parts of 2.2 (target size, focus not obscured).
- **Automated gate:** axe-core already runs in e2e on every push; W0 extends it to every shared component and template.
- **Keyboard and focus:** every action works by keyboard with a visible focus ring. Dialogs and drawers trap focus and return it to where it came from.
- **Colour and text:** colour is never the only signal (status = dot + word). Text survives 200% zoom. Errors are tied to their fields.
- **Announcements:** live regions for toasts and async results.

**Interaction consistency:**
- One primary button per area. Labels say what happens ("Buy 500 credits", not "Submit").
- Destructive actions always confirm, and name the thing and the consequence.
- **Money and credits are never optimistic:** the screen changes only after the server confirms. Every money action carries an idempotency key and can't be double-submitted.
- Times are shown in UAE time with "UAE" on the label. Numbers use the `en-US` grouping.

## 7. Representative examples

A visual preview of the proposed additions (stat cards, pack cards, payment states, banner, toast, filter bar, mobile view) is on the design canvas [UAEGTM W0 component preview](https://claude.ai/artifact/RakprhPentJ6GPxt3yfJmn) (private to the founder). It's an illustration only, not the implementation; its figures are examples.

Usage sketches (illustrative):

```tsx
<StatCard label="Available" value={<Credits value={1240} />} hint="Shared by everyone in LeadsMunch" />

<Card title="500 credits" footer={<Button>Buy 500 credits</Button>}>
  <Amount minor={4500} currency="AED" />
</Card>

<Banner tone="warn">Test mode: no real money is taken.</Banner>

<StatusBadge tone="pending">Confirming payment</StatusBadge>  {/* never "Paid" until the grant is confirmed */}
```

## 8. How it supports future product areas

- **Products:** each product (B2B, Local Business, Creator) gets its icon and thin accent mark inside one shell. Search, filters, tables, profiles and lists are shared patterns, so Local Business search and Creator search reuse the B2B pieces.
- **Opportunity Finder, dashboards:** `StatCard`, `Tabs` and `Card` now. A small chart set (bar, line, sparkline) with its own accessible colour scale is proposed **when** the first chart is needed; it's not in W0.
- **Emails:** the same tokens and logo rules (React Email or HTML templates later).
- **Billing (4.1d):** built entirely from W0 components, see [billing frontend requirements](../product/billing-frontend-requirements.md).

## 9. Governance

- Components live in `src/components/ui` (primitives) and `src/components/patterns` (composites). Feature code doesn't hand-style buttons, inputs, messages, tables or cards.
- The reference page `/admin/design-system` shows every component and state. It stays admin-only (not public).
- **Tests:** token/contrast test (exists), axe on reference pages, unit tests for formatting (`Amount`, `Credits`, UAE time), keyboard tests for `Dialog`, `Drawer`, `Menu` and `Tabs`.
- Changes to tokens or component behaviour go through the decision register.

## 10. Delivery plan (after approval)

| Step | Scope | Estimate |
|---|---|---|
| W0.1 | Token additions, `Icon`, `Amount`/`Credits`, `StatCard`, `Card`, `DescriptionList`, `Banner`, `Toast` | 1.5 days |
| W0.2 | `Dialog`, `Drawer`, `Menu`, `Tabs`, `Tooltip`, `Skeleton`, `Steps` | 2 days |
| W0.3 | App shell (responsive), page templates, reference page, axe and keyboard tests | 1.5 days |
| W0.4 | Move existing hand-styled pieces (credit boxes, sidebar) onto W0; no behaviour change | 0.5 day |

Then 4.1d billing screens (3–4 days), using W0 only. `FilterBar` and `Pagination` arrive with the next search work if they aren't needed for billing.

## 11. Decisions for the founder

1. Approve W0 as an **extension of design system v1** (not a redesign).
2. Icon set: **Lucide** (recommended) or another.
3. Radii stay at **4px** (squared, precise), or softer (6–8px).
4. No dark mode at launch (recommended).
5. Product marks for B2B, Local and Creator: choose later, with the product pages.
