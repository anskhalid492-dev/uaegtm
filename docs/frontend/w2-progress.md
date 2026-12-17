# W2 customer application: phase reports

Status: **Complete on staging, awaiting founder review** (approved plan: [w2-customer-app-plan.md](w2-customer-app-plan.md), C-65, C-66). One section per phase, newest last. Production unchanged.

## W2.0 Foundations and navigation (2026-12-17)

**Built**
- Navigation grouped as Home · Search (People, Companies, Local businesses) · Your work (Lists, Exports) · Workspace (Credits & usage, Team, Settings), with Lucide icons. Same permission checks as before (each link still shows only when the role allows it; the server re-checks every page).
- `FeatureState` (`src/components/app/feature-state.tsx`): one component and one set of words for suspended workspace, paused credit spending, not found, temporarily unavailable and rate limited. Replaces the profile-only `LoadProblem` and the ad-hoc notices on the list, business, person and company pages.
- Paused credit spending now shows on **every** customer page (it used to show only on the credits page), naming the support address from Admin settings (`contact_email`), never a hardcoded one.
- Breadcrumbs on detail pages (person, company, business, list). `Breadcrumbs` gained `collapse="parent"`: below 1024px it shows a back link to the parent instead of the trail.

**Deliberately later:** row selection in `DataTable`, `BulkBar`, `CreditQuote`, `RecordHeader` and `ContactFieldRow` are built in the phase that first uses them (W2.2–W2.4), so no unused code ships.

**No backend changes.** No API, ledger, reveal, export, suppression or permission logic touched.

**Tests:** `npm run check` 480 passed (3 skipped, pre-existing); `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 35 passed, including new `e2e/w2.spec.ts` (navigation groups and current page at 390/768/1280 with axe; breadcrumbs and phone back link; not-found states; paused spending set and cleared by an admin and shown on four pages).

## W2.1 Home dashboard (2026-12-17)

**Built** (`src/app/app/page.tsx`, `src/components/app/quick-search.tsx`)
- Quick search: choose People, Companies or Local businesses, type, and land on that search with the words in its URL (`?q=`).
- At a glance: credits available (and reserved), and your saved people, companies and businesses, from the workspace's own data.
- Recent lists (lists you can see in this workspace) and your recent exports with their download state; each links to the full page.
- "Unlocking contact details / exports aren't available yet" banner when either switch is off (new `access_off` state in `FeatureState`).
- Invite prompt only for roles that can invite. Every block has an empty state for a new workspace; no sample records.
- Data comes from the existing services (`creditSummary`, `listLists`, `listExports`, `dataAccessFor`), each of which checks membership and permissions again.

**Also fixed (pre-existing):** links styled with `text-primary` used a class that doesn't exist in the theme, so 13 customer and admin files showed links in black. They now use the brand green token (`text-brand-green`). Export download-state words moved to `src/components/b2b/export-outcome.ts` so the dashboard and the Exports table say the same thing.

**No backend changes.**

**Tests:** `npm run check` 481 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 36 passed. New: dashboard empty states and zero figures for a new workspace, a new list appears, quick search to Companies and People with the URL, 390/768/1280 with axe. `e2e/b2b.spec.ts` now also checks the dashboard shows that workspace's real list, two exports and saved person, and that another workspace's dashboard shows none of them.

## W2.2 B2B search: People and Companies (2026-12-17)

**Built**
- One shared search frame (`src/components/search/search-frame.tsx`): keywords, filter panel (a column from 1024px; a "Filters (n)" drawer below), active filters as removable chips with "Clear filters", result count with exact / "N+" / "about" labels, problems with retry countdown, results, Previous / Next pages.
- One shared search hook (`use-search.ts`): results first, counts separately, a new search cancels the old one, cursor pages kept per search, one automatic retry. Moved out of the old component, not rewritten in behaviour.
- URL state (`src/lib/search/url-state.ts`, unit-tested, and checked against the server's own validator): `industry=a,b` / `industry_not=c`, ranges `employees=10-500`, `domain=`, `has=`, `q=`. Old links (single values) still work.
- Filters: include **and exclude** for every facet (Exclude is a named button, never colour only); values ranked by result count; Companies adds **employees, annual revenue, founding year and domain** (all already supported by the search API). Revenue is labelled "as reported, currency not stated" (the source doesn't give one). Pasted domains are normalised (`https://www.Acme.ae/about` → `acme.ae`); invalid ranges and domains are explained and not sent.
- Results in `DataTable` with **per-page selection** (C-66): row boxes, "Select all on this page", a sticky bar "N selected on this page" with Add to list, Export and Reveal (existing flows, unchanged: preview → quote → confirm on the server). Selection clears on a new page or search. Companies show employee counts.
- Reveal and Export buttons appear only when the switch is on **and** the role allows it (`credits.use`, `exports.create`); a banner explains when either switch is off.
- Empty states distinguish "No companies match" (filters on) from "No companies published yet".

**Replaced:** the old 616-line `b2b-search.tsx` (hand-built table and single-value selects). `countLabel` moved to `count-label.ts` (Local search now imports it from there).

**No backend changes.** Search API, counts, privacy checks and rate limits untouched.

**Tests:** `npm run check` 488 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 37 passed. New B2B browser test on the published synthetic records: domain (pasted URL normalised, exact match, survives reload), employees "at least" (every row checked), invalid range explained, founded range (no data in the file → "No companies match"), revenue with its label, industry exclude then include (every row checked), people pages 1 → 2 → 1, selection cleared by paging, select-all, seniority include (every row checked), phone drawer and tablet layout, axe.

**Known limitation:** on phones the results table scrolls sideways inside its own box (the page itself doesn't). A card layout for phones can come with W2.10's responsive pass if you want it.

## W2.3 Company and contact profiles (2026-12-17)

**Built**
- Both profiles on the W0 `DetailLayout` with a new `RecordHeader` (`src/components/app/record-header.tsx`): breadcrumbs (back link on phones), name, one line of context (job title at company / domain), key facts (seniority, function, place / industry, HQ, employees) and **Save** in the header.
- Side column (from 1280px; below that it follows the main content): Contact details, Lists, and the person's company.
- "Open in People search" from a company's people and from a person's colleagues: opens People search filtered to that company (`?company=`), with the company **named** in the filter chip (looked up through the same profile loader and checks).
- Facts use W0 `DescriptionList`; places read "Dubai, United Arab Emirates" instead of "Dubai, Dubai, AE" (`placeLabel`, unit-tested).
- Wording kept honest: "Seen in this role since … (first seen in our data)", "from job title" for rule-derived values, revenue "as reported; currency not stated", the source's email status shown as the source's claim.
- `ProfileLists` now gets the list state from the page (loaded once, shared with the header Save button); the business page uses the same.

**Decided while building:** sections stay stacked rather than in tabs. The profiles are short, and tabs would hide the contact details and history that people scan for. Easy to change if you prefer tabs.

**Unchanged and re-checked:** contact values are masked on the server (`contactFieldViews`); a company's numbers are labelled switchboard / general mailbox and never shown as a person's direct phone; not-found, withdrawn and suppressed records show the "isn't available" state (the loader returns not found for them).

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 38 passed. New: profile test on published synthetic records: header, key facts, Save toggles, company contact block never says "Direct phone", "Open in People search" filters by the company and names it (every row checked), person page, **the whole page HTML contains no unmasked mailbox** for the synthetic domains, breadcrumbs/back link and axe at 390/768/1280.

## W2.4 Reveal and credit consumption (2026-12-17)

**Built**
- `CreditQuote` (`src/components/app/credit-quote.tsx`): one way to show a server quote before anything is charged: what's included, already unlocked (free), new details, cost per item, total, balance and balance after, test-price note, not-enough warning. Every number comes from the server's quote; nothing is calculated in the browser. W2.6 reuses it for exports.
- Reveal dialog on the shared quote, for one field on a profile and for a bulk selection in search. The flow is unchanged: `reveal.preview` → quote → `reveal.confirm` with the quote token and a fresh idempotency key per opening.
- A **changed price** between the quote and the confirmation is shown plainly ("Nothing was charged. The new cost is below"), with the new quote, and the customer confirms again. Paused spending, member limits, switched-off reveals and real-data refusals show the server's own message in the dialog.
- After a reveal: a toast ("Revealed 1 detail for 3 credits."), the value appears from the server with a **Copy** button, and the balance in the sidebar / top bar refreshes.
- **Fixed (pre-existing):** bulk reveal on Companies labelled the company's main line "Direct phones". It now says "General emails" / "Main phones" for companies, so a company number is never presented as a person's direct phone.
- `act()` now passes the server's error `code` (and a returned quote) to the page. No server change.

**No backend changes.** Ledger, prices, unlock rules, suppression and switches untouched.

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 39 passed. New reveal test: quote shown (2 credits); paused spending → confirmation refused with the server's message and the balance unchanged (10); the price changes to 3 while the dialog is open → confirm shows the changed cost and the new quote, nothing charged; confirm with a **double click** → one charge, balance 10 → 7, value shown with Copy; switches and price restored afterwards.

## W2.5 Saved items and lists (2026-12-17)

**Built**
- Lists page on the W0 list layout: **New list** button opens a dialog (name, what it holds, share with workspace or keep private); sortable `DataTable` (name, holds, who can see it, records, updated in UAE time); the person's "Saved" lists come first with a Saved badge; "N of 200 lists used" and a clear message at the limit.
- List page with the record header (breadcrumbs, "N of 10,000 records", visibility, Export list / Rename / Delete for those allowed) and the records in a `DataTable` with **per-page selection**: Remove selected, Export selected and Reveal selected (B2B lists, when switched on and the role allows), plus Remove on each row. Records no longer available say so, are counted, and are left out of reveals and exports by the server.
- Rename in a dialog, delete behind a confirmation; toasts confirm create, rename and remove. Older / newest-records paging kept (50 per page, newest first).

**Unchanged rules (server):** private lists are the creator's only; rename/delete by the creator or a workspace admin; anyone who can see a list can add and remove records (existing rule, not changed); 200 lists and 10,000 records per list; only published records can be added. These are covered by the existing unit tests in `src/lib/lists/service.test.ts`.

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 40 passed. New list test: empty state and "0 of 200", private list via the dialog ("Only you"), add 3 from search, save from a profile, Saved list first with its badge, select 2 → Remove 2 → 1 left, row Remove → empty state, rename via dialog, 390/768/1280 with axe.

**Note:** the admin data-management browser test failed once in one full run (a 1-second timing check) and passed alone and in the next full run. No admin code changed in this phase; I'm treating it as a pre-existing timing flake to tighten in W2.10.

## W2.6 CSV exports and export history (2026-12-17)

**Built**
- Export dialog on the shared `CreditQuote` (same as reveals): choose the contact details to include ("General emails / Main phones" for companies, "Emails / Direct phones" for people), records included and left out, already-unlocked (free) and new details, cost, balance before and after. Changed-cost, paused-spending and switched-off answers show plainly, as in W2.4. Flow unchanged: `export.preview` → quote → `export.confirm` (token + idempotency key) → the browser streams the download.
- After confirming: a toast ("Export of 2 records confirmed. Your download has started.") with the 7-day free re-download note, and the balance refreshes. Replaces the status line that appeared inside the selection bar.
- Exports page: your own exports (as the server returns them) in a `DataTable` with a **Details** drawer per export: contents, left out, credits charged, created, free re-download until / ended, downloads started, last download outcome, and **Download again (free)** while the window is open. Switched-off exports use the shared state with "Earlier exports are listed for your records."

**Not added:** a per-attempt download history list. The server returns the number of downloads and the last outcome, which the drawer shows; listing every attempt would need a new server query, so it's left out under the "no new APIs" rule.

**Unchanged (server):** files are never stored; suppression re-checked per batch; only the creator in the owning workspace can re-download; limits and switches.

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 41 passed. New export test: empty history; export 2 companies with no contact fields (quote: 2 records, 0 credits); CSV has header + 2 rows; toast; history row; Details drawer (contents, 0 credits, 1 download, Download again link); Esc closes; 390/768/1280 with axe. The existing export tests (list export with phones, free re-export of an unlocked field, other workspace refused, cross-site refused) still pass on the new dialog.

## W2.7 Local business search and profiles (2026-12-17)

**Built**
- Local business search on the same search frame, URL filters and search hook as People and Companies (`src/components/search/use-url-filters.ts` now shared by both screens, plus `rankOptions` for facet values). Filters: keywords, **category and emirate with include/exclude** (both lists come from the core database, never hardcoded), and "Has" for every fact the index keeps (website, email, phone, WhatsApp, Instagram and 8 more, the first five shown, "Show all 13"). Results in a `DataTable` with per-page selection and **Add to list** only.
- **No reveal or export** anywhere for local businesses (the backend has none); the page says contact details are never shown here.
- Business profile on the detail layout with the record header (category, area and emirate, open / temporarily / permanently closed, Save), an "On file" panel that says plainly that contact details for local businesses aren't shown and can't be revealed or exported, the lists panel, business facts, and opening hours "as published by the source".

**Also fixed:** filter groups couldn't shrink, so a long category name pushed its Exclude button out of view; long names now truncate (full name on hover). The pressed Exclude button's accessible name now matches its visible word ("Excluded Dubai"), which axe flagged (WCAG 2.5.3).

**Test data limit:** synthetic local business data is never published to customers (by design), so the browser tests can't show local results: they check the empty state, filters and URL state, chips, reload, no Reveal/Export, the not-found profile, and the phone/tablet drawer. Results and profiles use the same components already tested with published B2B records.

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 42 passed.

## W2.8 Workspace settings, members, invitations, roles, account (2026-12-17)

**Built**
- Workspace settings on the W0 settings sections ("Workspace details", "Leave or delete"), read-only details as a description list for members, a toast for "Workspace details saved.", and the only owner told why they can't leave.
- Team page: success messages are toasts (errors stay on the page), tidier spacing, and a **"What each role can do"** panel written from the permission rules in `src/lib/workspaces/authz.ts` (owner, admin, member).
- Account page: profile as a description list and a **"Sign out of this device"** button on the page itself, so signing out on a phone no longer needs the menu (the W0 limitation is resolved).

**Kept as they are (already on W0 components and covered by tests):** invitations (send, resend, revoke; roles limited to what you may give), role changes, removal, ownership transfer and workspace deletion with the recent-sign-in rule, onboarding, new workspace and invitation acceptance. Member spending limits stay with UAEGTM admins (C-66).

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 43 passed. New: settings sections, the only-owner message, save toast, role explainer, settings/team/account at 390/768/1280 with axe, sign out from the account page on a phone. The existing workspace tests (invitations, roles, removal, isolation, suspension, team on a phone) pass unchanged.

## W2.9 Credits and usage (2026-12-17)

**Security fix (approved by the founder before it was made, 2026-12-17):** the customer Credits page passed whole ledger rows to the browser, so the **page source** contained internal admin reasons (e.g. "Launch partner offer", billing review decisions), **admin email addresses** and campaign notes, although the screen didn't show them. Pre-existing since Phase 2.4; production unaffected in practice (customer sign-in is closed there). The page now maps every row **on the server** to the fields it shows (date, type, product, credits, balance; "UAEGTM" for staff and systems; workspace members by name). Ledger, reports and the admin panel unchanged. The credits browser test now checks that the page source contains no admin reason, admin email or campaign note.

**Built**
- Credits page on W0: figures as stat cards, upcoming expirations, usage by product, usage by team member (owners and admins), credits received (owners and admins), transactions.
- Transactions: filter by type and product (in the URL, works without JavaScript) and Newest / Older paging (50 per page).
- Copy: "No credits yet. Credits added to this workspace will appear here, with every credit received and used." (the old text implied plans); the description no longer mentions enrichment, which isn't available. No purchase buttons (billing is 4.1d); the unreleased Creator product isn't offered in the filter.

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 43 passed. Credits test additions: page source free of the admin's reasons, the admin email and the campaign; "UAEGTM" shown for staff entries; type filter in the URL and Clear. Existing: members see the shared balance and only their own usage; phone layout.

## W2.10 States, accessibility and responsive pass (2026-12-17)

**Data-exposure audit (follow-up to the W2.9 fix).** Every customer page that hands server data to a browser component was checked: workspace switcher, team (members, invitations), workspace settings, account sessions, profiles (contact values come masked from the server), search (list names only), lists and list records (name, detail, link), exports (mapped rows), credits (fixed in W2.9). No other page sends more than it shows. A new browser test makes it a standing check: after an admin action with an internal reason, **every customer page's source** is checked for the admin email and the reason, at three widths.

**New `e2e/w2-states.spec.ts`**
- Every customer route (home, people, companies, local businesses, lists, a list, exports, credits, settings, team, account, new workspace) at 390, 768 and 1280: a page title, no sideways scrolling, **axe with zero WCAG 2.1 A/AA violations**, no internal data in the source.
- Shared states: exports switched off (Exports page and dashboard explain it; earlier exports still listed), not found with a way back for person, company, business and list, an empty workspace's empty states on home, lists, exports and credits.

**Also:** the admin data-management test that failed once now waits for the filtered page before typing (the flake was typing into the page before its script had loaded). No admin code changed.

**States covered elsewhere:** suspended workspace and roles/permissions (`e2e/workspaces.spec.ts`), paused spending (`w2.spec.ts`, `b2b.spec.ts`), loading skeletons and search problems with retry (shared search frame; rate limiting and busy answers are unit-tested in `src/lib/search/protect.test.ts` and the limiter tests, since a browser test can't force them reliably).

**No backend changes.**

**Tests:** `npm run check` 489 passed; `npm run test:d1` 34 passed; `npm run build:cf` passed; full `npm run e2e` 45 passed.

## W2 summary

All eleven phases are on staging. No backend, ledger, billing, Access, secret or production changes; no new APIs. Two pre-existing issues found and fixed on the way: links styled with an undefined colour class (W2.1) and admin reasons / emails in the credits page source (W2.9, approved). Known limitations: on phones, results tables scroll sideways inside their own box (a phone card layout is possible later); local business results can't be shown in browser tests because synthetic local data is never published; the per-attempt download history isn't shown (count and last outcome are).
