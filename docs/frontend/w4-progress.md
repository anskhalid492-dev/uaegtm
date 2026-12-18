# W4 customer app redesign: progress

Status: **Complete on staging** (authorised C-69; direction C-68; [handoff](w4-implementation-handoff.md)). Production unchanged. One section per phase, newest last.

## W4.0 + W4.1 Shared search workspace and People search (2026-12-18)

Delivered together: People search is the first page on the shared foundation, so both were built and tested as one step.

**Shared (W4.0)**
- **Top bar on every page** (`AppShell` `search` slot): global search (`GlobalSearch`: area picker People / Companies / Local businesses, keywords → that search with `q=` in the URL, `/` focuses it) and the **credit balance** (named "N credits available, N reserved"). Tablet and phone: a search button opens the same box under the top bar. The duplicate balance card in the sidebar is gone.
- **Search workspace** (`SearchFrame`, rewritten): full-width; title row; toolbar with **Hide / Show filters** (remembered in the browser, wrapped in try/catch), keyword box and an honest **"Sorted by name"** (the only order the service supports); **collapsible filter sidebar** with a header and "Clear all (n)"; every filter group opens and closes, shows how many values are in use and, when closed, which ones; chips for active filters (include green, exclude red, in words); a **summary bar** with the count and, when rows are selected, the actions beside it; **pager** "‹ Previous · 1–25 of 120 · Next ›" (cursor paging, no page numbers). Page-wide notices (e.g. reveals switched off) sit under the toolbar.
- Applied to Companies and Local businesses too (their tables move in W4.2 / W4.3).

**People (W4.1)**
- **Dense results table** (`ResultsTable`): one line per cell with the full value as a tooltip, selection and name columns stay in view while the table scrolls sideways, skeleton rows while loading, empty states.
- Columns, all from fields search already returns: Name, Job title, Company, Seniority, Function, Location, **On file** (icons for email, direct phone, LinkedIn profile, company phone: green when on file, dashed grey when not, each named; values never shown), and **Contact**: a per-row **Reveal** menu (email, direct phone, both; fields not on file disabled) that opens the existing preview → quote → confirm dialog. Shown only when reveals are switched on and the member may use credits.
- Email status shown only as "source reports verified" (the source's claim).
- **Phones (below 768px): cards** with the same selection, links, icons and reveal.

**Not added (backend limits, C-68/C-69):** saved searches, other sort orders, page numbers, per-row unlock or saved status, net-new/saved counts, extra columns. No row "Save" toggle either: search results don't say whether a record is already saved, so a toggle would show the wrong state. Lists use the selection's "Add to list".

**Server changes:** none.

**Tests:** `e2e/w4.spec.ts` W4.0 (global search and `/`, scope, URL; balance; group open/close and summary; Hide filters remembered; selection bar; tablet and phone search button and filters drawer; no sideways scroll; axe) and W4.1 (25 rows, named icons, no contact values in the page, no reveal control while reveals are off, keyboard: Tab to a row's box, Space selects, Tab to the name; tablet scrolls inside the table; phone cards with selection; axe at three widths). Older tests updated for the new layout: balance now in the top bar, collapsed filter groups opened before use, pager text "1–25 of …". `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 60 passed.

## W4.2 Company search (2026-12-18)

**Built**
- Companies on the dense table: Company, Domain, Industry, Employees, Size, Headquarters, **People** (a link that opens People search filtered to the company, named "N people at …"), **On file** (website, general email, LinkedIn page, main phone), and **Contact**: a per-row Reveal menu (general email, main phone, both) through the existing quote → confirm, shown only when reveals are on and the member may spend credits.
- Phones: company cards (domain and industry, headcount and headquarters, on-file icons, a "N people" link).
- Phones and wider screens now render **only one** of cards or table (a width check, not CSS hiding), so there are never two copies of the same controls.
- The loading placeholder sits under the table instead of as empty table rows, so nothing can read a half-loaded table (this fixed the timing failure GitHub's browser tests hit on `f7784f4`).

**Server changes:** none.

**Tests:** `e2e/w4.spec.ts` W4.2 (column headers exactly the supported fields, 4 named on-file icons, the people link opens People filtered by the company with the company chip, range filters open on demand, cards on phones, no sideways scroll, axe at three widths). W2.3 reads the People column at its new position. `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 61 passed.

## W4.3 Local business search (2026-12-18)

**Built**
- Local businesses on the dense table: Business, Category, Emirate, **Status** (as the source reported it: Open, Temporarily closed, Closed, Not reported), **On file** (phone, website, email icons) and **Channels on file** (up to four named, "+N" for the rest, all in the tooltip). Phones: business cards (category and emirate, status, channels).
- "Show all 13 channels" in the Has filter.
- **No reveal and no export**, as before: only "Add to list" for selected rows. Contact values are never shown.

**Server changes:** none.

**Limitation:** synthetic local data is never published to customers, so in test environments the page shows its empty and filtered-empty states; the table with rows uses the same component as People and Companies.

**Tests:** `e2e/w4.spec.ts` W4.3 (headers are the supported fields, empty and filtered states, no Reveal or Export anywhere, all 13 channels, axe and no sideways scroll at three widths). `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 62 passed.

## W4.4 Contact profile (2026-12-18)

**Built**
- Header: initials block, name, "Job title at **Company**" (the company links to its profile), seniority / function / location chips, Save.
- **Contact details first** in the main column (before Profile): each row with an icon (work or personal email, direct phone, LinkedIn profile, company switchboard), masked values from the server, a per-field Reveal when reveals are on (same preview → quote → confirm), or "Locked" / "On file · locked". The panel says the cost is shown first and nothing is charged until confirmed.
- Email status line: "as reported by the source … That is the source's claim; we haven't verified it."
- Side column: Lists, then the Company card. Earlier roles and other people at the company stay in the main column.

**Server changes:** none. Masking, unlock state and the reveal gate still come from the server (`ContactPanelFields`).

**Tests:** `e2e/w4.spec.ts` W4.4 (Contact details before Profile, no full mailbox in the page, no Reveal while reveals are off, header company link, axe and no sideways scroll at three widths). `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 63 passed.

## W4.5 Company profile (2026-12-18)

**Built**
- Header: initials block, name, the domain (linked to the website when one is on file), industry / headquarters / headcount chips, Save.
- **Summary figures**: Employees, People in UAEGTM (published contacts), Founded, Headquarters. A figure the source didn't give says "Not reported", in a quieter style; nothing is estimated.
- **Contact details first** in the main column (main phone and general email with icons, masked until revealed through the existing quote → confirm; a company number is never shown as a person's direct line), then People, Technologies and Keywords ("as reported by the source").
- Side column: Lists, then **About** (description and every company fact, revenue still "as reported; currency not stated").

**Server changes:** none.

**Tests:** `e2e/w4.spec.ts` W4.5 (summary labels, Contact details before People, About present, no "Direct phone" in company contacts, no full mailbox in the page, axe and no sideways scroll at three widths). `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 64 passed.

## W4.6 Remaining customer pages (2026-12-18)

**Built**
- Home, Lists, list detail, Exports, Credits & usage, Team and Settings already used W0 and now sit under the W4 top bar (global search and credit balance on every page). Record links in lists, list detail and "people at a company" use the same ink, underlined style as search results.
- No new features on these pages: lists, exports and credits keep their existing flows, quotes and confirmations.

**Server changes:** none.

**Tests:** `e2e/w4.spec.ts` W4.6 (each page at three widths: heading, balance in the top bar, no sideways scroll, axe, screenshots). `npm run check` 510 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 65 passed.

## W4 summary

All phases W4.0–W4.6 are on staging. **No server changes in W4.** Business rules unchanged: authorization, workspace isolation, ledger and prices, reveal and export preview → quote → confirm with idempotency, server-side masking, no unpublished data, email status as reported by the source; no subscriptions, Dodo or enrichment; W3 untouched.

**Still not built (backend limits, documented):** saved searches (separate proposal), sort orders other than name, page numbers or unlimited paging (cursor Previous/Next, 25 per page), per-row unlock or saved status in search results, net-new/saved counts, columns for fields search doesn't return. Local businesses can't be shown with rows in test environments because synthetic local data is never published to customers.
