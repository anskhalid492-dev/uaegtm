# W4 customer app redesign: implementation handoff

Status: **Ready for authorisation** (direction confirmed in C-68; implementation not started). Source: [proposal](w4-customer-ux-redesign-proposal.md), design canvas "UAEGTM customer app redesign proposal". Starts only when the founder explicitly authorises it.

## Fixed rules (C-68)

- UAEGTM colours, IBM Plex, Lucide, 4px corners; W0 components reused, not replaced.
- Staging only. No changes to credit prices or calculations, ledger rules, reveal or export rules, quote/preview/confirm flows, authorization, unpublished-data rules. No subscriptions, Dodo or enrichment.
- Local businesses: no reveal, no export.
- **Not shown** (backend can't support them): saved searches (separate proposal: `docs/product/saved-searches-proposal.md`), sorting other than by name, net-new or saved counts, per-row unlock or saved status, page numbers or unlimited paging (cursor Previous/Next, at most 100 per page), columns for fields search doesn't return.
- URL-based filters stay the source of truth (`src/lib/search/url-state.ts`).

## Order and scope

| Phase | Scope | Reuses | New |
|---|---|---|---|
| W4.0 | Search shell for People: rail, top bar with global search and credit balance, collapsible filter pane (state in the URL or `localStorage`, wrapped in try/catch) | `AppShell`, `NavItem`, `SearchInput`, `Drawer`, `FilterChip`, `use-url-filters`, `use-search` | `GlobalSearch` (routes to People/Companies/Local with `q=`), `SearchShell`, `FilterGroup` v2 (collapsed, active count) |
| W4.1 | People results: full-width dense table, availability icons, result summary with the bulk bar beside it, row Reveal/Save | `DataTable` (selection), `BulkBar`, `RevealConfirm`, `CreditQuote`, `ProfileLists` | `AvailabilityIcons` (from hit `flags`), `ResultSummary`; phone card layout |
| W4.2 | Company search on the shell | as W4.1 | company availability (website, LinkedIn, main phone) |
| W4.3 | Local business search on the shell | as W4.1 without reveal/export | channel chips (13 flags) |
| W4.4 | Contact profile: two columns, contact rows with per-field Reveal through the existing quote-and-confirm | `DetailLayout`, `RecordHeader`, `DescriptionList`, `RevealConfirm` | `ProfileContactRow` |
| W4.5 | Company profile, same pattern | as W4.4 | — |
| W4.6 | Remaining pages (Lists, Exports, Credits & usage summary header, Team, Settings) aligned to the shell | existing pages | — |
| Optional, any phase | Column picker: show/hide/reorder columns from fields the hit already returns, stored per browser | `DataTable` | `ColumnPicker` |

## Per-phase routine (same as W2/W3)

`npm run check`, `npm run build:cf`, `npm run test:d1`, full `npm run e2e`; 390/768/1280 with axe and no sideways scroll; W2 customer suite passes; push to staging; confirm the Cloudflare staging build for the commit; report. Stop and report any security issue, data-integrity problem or scope blocker.

## Watch-outs learned in W2/W3

- Screen-reader-only text (`sr-only`) inside a horizontally scrolling table escapes the scroll box and widens the page; use `aria-label` on the control instead.
- Server pages can't pass render functions to `DataTable` (a client component); keep table column definitions in client modules.
- A wrapping `<label>` gives a `<select>` an accessible name that includes its selected option; give filter controls an explicit `aria-label`.
- Inline links in muted text need an underline (axe `link-in-text-block`).
- Reveal and export responses: keep the server-side masking; never render unmasked values that the server didn't send for an unlocked field.

## Open items for the founder before W4.0

1. Authorise W4.0 to start.
2. The Apollo screenshot mentioned in the original conversation wasn't received in this session; if it should guide W4 visually, attach it again.
