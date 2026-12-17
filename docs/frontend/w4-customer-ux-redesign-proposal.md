# W4 — Customer app UX redesign (proposal)

**Status:** Confirmed direction (C-68, 2026-12-17). Implementation not started: W4 waits for explicit authorisation after W3.8. Saved searches are out of W4 (separate backend proposal); the canvas's "Save search · Needs backend" button is omitted in the build.
**Mockups:** Design canvas "UAEGTM customer app redesign proposal" (People search at 1440/768/390, Company search, Local business search, Contact profile).
**Reference:** Apollo.io's public product pages and help centre, checked 2026-12-17. We borrow interaction patterns only; no Apollo branding, colours, logos or assets.

## 1. What W2 has today

| Page | Today (W2) | Compared with the reference |
|---|---|---|
| People search | Filters in a left aside (drawer below 1024px), chips, count, DataTable, per-page selection, bulk bar, quote-and-confirm reveal and export | Same building blocks. Feels lighter because the results area is narrow, the table has few columns, and actions sit below the table rather than with the selection |
| Company search | Same frame, company columns | Same gap; filter list is long and all groups are open |
| Local business search | Same frame, no reveal/export | Channels are a flat list; no visual "what's on file" |
| Contact / company profile | DetailLayout + RecordHeader + DescriptionList | Reference puts contact details and actions first, in a two-column layout with related records at the side |
| Saved lists | Table of lists, list detail with selection | OK; no counts per list in the header, no "open in search" |
| Credits & usage | Ledger table, filters, paging | OK; balance and recent spend are not summarised at the top |
| Team / Settings | SettingsSection forms | OK; nothing to borrow |

## 2. Why it feels generic

- **Every page uses the same card-and-heading rhythm**, so search pages look like settings pages. A search page should be one dense tool, not stacked sections.
- **The results table is not the hero.** It's narrow, has generous padding, and doesn't fill the width.
- **"What's on file" is text**, not something you can scan down a column.
- **Actions are far from the thing they act on.** The bulk bar is separate from the count; row actions are hidden in profiles.
- **No persistent global search.** You need to know which page to go to first.

## 3. Proposed layouts

All three search pages share one shell:

```
┌ rail (208) ┬ top bar: global search ··········· credits balance ┐
│ workspace  ├ filters (264, collapsible) ┬ title ······ [Save search*] [Columns] [Export…] │
│ nav groups │ groups, collapsed by       │ chips (include green, exclude red) · Clear all    │
│            │ default except the 3 most  │ [N] match · sorted by name  │ ▮ N selected: Reveal… Save to list… Export… ✕ │
│            │ used; [n] counts per value │ dense full-width table, sticky header, checkbox col │
│            │                            │ rows per page · Showing 1–50 · Previous / Next      │
└────────────┴────────────────────────────┴─────────────────────────────────────────────────────┘
```
`*` needs a new backend capability (see §6).

- **People:** columns Name + title, Company, Emirate, Seniority, Function, On file (email / direct phone / LinkedIn icons), Actions (Reveal, Save to list). Filters: keyword, seniority, function, emirate, industry, size band, company, details on file. Include/exclude stays.
- **Companies:** columns Company + domain, Industry, Size band, Employees, HQ emirate, People (link into People search with `company=`), On file (website / LinkedIn / main phone), Actions. Filters: keyword, industry, HQ emirate, HQ country, employees range, revenue range ("as reported"), founded range, domain, details on file.
- **Local businesses:** columns Business, Category, Area, Status, Channels on file (chips), Save. Filters: keyword, category, emirate, area, channels on file (13), business status. No reveal or export, as today.
- **Profiles:** header with name, role, chips and actions; left column "Contact details" (masked values, each with its own Reveal showing the cost), Role, Other people at this company; right column Company, Your lists, Data notes. Reveal still opens the existing quote-and-confirm dialog.

## 4. Components

**Reuse from W0:** AppShell, NavItem, Button, Input, Select, Choice, DataTable (selection), FilterChip, Pagination, StatusBadge, Drawer, Dialog/ConfirmDialog, Menu, Tooltip, CreditQuote, CopyValue, DescriptionList, Skeleton, Icon (Lucide), PageHeader, Breadcrumbs.

**New (presentation only):**
- `GlobalSearch`: top-bar input, `/` shortcut, routes to People/Companies/Local with `q=`.
- `SearchShell`: rail + top bar + collapsible filter pane (state in URL/local storage).
- `FilterGroup` v2: collapsed by default, shows active count in the heading.
- `ResultSummary`: count label + sort note + inline selection bar.
- `AvailabilityIcons`: maps hit `flags` to icons with accessible labels.
- `ColumnPicker`: show/hide/reorder columns from fields already in the hit (stored per browser).
- `ProfileContactRow`: masked value + per-field Reveal that opens the existing RevealConfirm.

## 5. Desktop, tablet and phone

- **≥1280:** rail + filter pane + table (mockup at 1440).
- **768–1279:** icon rail; filters open in the existing Drawer from a "Filters · N" button; table keeps Name, Company, On file, Actions and scrolls sideways; sticky selection bar at the bottom.
- **<768:** top bar with menu button and balance; search field; full-width Filters button; chips scroll sideways; results as cards (name, title, company, emirate, on-file icons, Reveal, Save) with 44px targets; Previous/Next.

## 6. Backend limitations (not built; shown as "Needs backend" or left out)

| Capability | Today | Effect on the design |
|---|---|---|
| Saved searches | None | Button drawn with a "Needs backend" tag. Needs a table, actions and limits. Not in W4 unless approved |
| Sort by any column | Name only (`ORDER BY sort_key, doc`) | Only the Name header shows a sort arrow |
| Page numbers / jump to page | Cursor paging only | Previous / Next only |
| More than 100 per page | `MAX_LIMIT = 100` | Rows per page: 25 / 50 / 100 |
| Per-row "already unlocked" or "in a list" | Not in hits | Not shown in the table; shown on profiles, where it already exists |
| "Net new vs saved" counts | None | Left out |
| Email/phone verification | Source claims only | Labelled "as reported by source", never "verified" |
| Extra columns (location city, revenue currency, etc.) | Not in hits | Column picker offers only fields the hit returns |
| Enrichment, alerts, sequences | Not built | Left out |

## 7. Phased plan (each phase: checks, e2e at 390/768/1280, axe, staging only)

1. **W4.0** SearchShell, GlobalSearch, collapsible filter pane (People first).
2. **W4.1** People table: denser rows, AvailabilityIcons, inline selection bar, row actions.
3. **W4.2** Company and Local search on the same shell.
4. **W4.3** ColumnPicker (client-side, hit fields only).
5. **W4.4** Contact and company profiles: two-column layout, per-field reveal rows.
6. **W4.5** Lists, Credits & usage summary header, Team/Settings polish.
7. **Later, only with approval:** saved searches; server-side sorting on more fields.

No changes to credit calculations, ledger rules, reveal/export confirmation, authorization, unpublished-data rules, subscriptions or Dodo.

## 8. Open questions for the founder

1. Approve the shell and the phase order?
2. Should W3.1–W3.8 (admin) finish first, or W4 first?
3. Saved searches: leave out, or scope as a separate backend item?
