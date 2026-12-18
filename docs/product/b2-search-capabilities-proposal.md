# B2: search capabilities, database and API proposal

Status: **Confirmed** (founder, 2026-12-18, C-71) with the decisions in §12. Built on staging in B2; the UI that uses it waits for approval of the redesign previews.

Scope: saved searches, sorting, pagination, unlocked status, saved status, individual save/remove and additional columns (brief Part 3), plus two gaps found while checking Habibi's examples. Facts below come from the code at `8fd6d26`.

## 0. How search works today (why some requests cost more than they look)

- People and Companies search read **one index per query** (the "driver": keyword table, one filter with one value, or plain name order) through a bounded window of 15,000 rows. Every other filter is checked on the rows read (`src/lib/search/d1-b2b.ts`). This keeps D1 reads, and so cost, bounded, whatever the customer types.
- Each filterable column has a `(column, sort_key, doc)` index, so **name order is built into every index**. That is why results are always sorted by name.
- Paging is keyset ("cursor"): page 2 starts after the last row of page 1. The browser keeps the cursors in memory: Previous/Next work, but the page isn't in the URL and a reload goes back to page 1.
- Counts are a separate bounded call. They are exact when the window held every match, otherwise labelled "at least".
- Lists: `list_items (list_id, entity_ref)` primary key; no index by record. Unlocks: `unlocks (workspace_id, product, record_type, record_id, field)` primary key, recorded per **contact point** in the identity database (so one email is never charged twice).

## 1. Saved searches

Builds on the earlier proposal ([saved-searches-proposal.md](saved-searches-proposal.md)), now authorised by the brief.

**Migration `core/0023_saved_searches.sql`** (new table only; nothing existing changes):

| Column | Rule |
|---|---|
| `id` | `ss_` + 24 hex |
| `workspace_id` | FK; every read and write goes through `authorize()` |
| `created_by` | user id |
| `product` | `people` · `companies` · `local` (CHECK) |
| `name` | 1–80 chars; unique per workspace + creator + product among live rows (partial unique index) |
| `visibility` | `private` · `workspace` (same model as lists) |
| `params` | the **normalised** URL query (same parser as the search page, unknown keys dropped), ≤ 2 KB |
| `sort` | allowlisted sort id (§2) |
| `params_version` | for future filter changes; an old save opens with removed filters dropped and a notice |
| `created_at`, `updated_at`, `deleted_at` | soft delete (user-owned data) |

Indexes: `(workspace_id, product, updated_at) WHERE deleted_at IS NULL` for the list view, and the partial unique index on names. Limit: 100 live saved searches per workspace (checked in the service; the count is read in the same batch).

**Ownership:** private = creator only. Workspace = every member can open and rerun; only the creator, owners and admins can rename, change filters, re-share or delete (same as lists). No results, counts or record ids are stored: rerunning always runs the search again, so suppression, publication and permissions apply as of that moment.

**API:** new actions on the existing `POST /api/app/actions`: `saved_search.create`, `.rename`, `.update` (filters/sort from the current URL), `.set_visibility`, `.delete`. Reads in server components. Workspace activity entries with ids and names only.

## 2. Sorting

**The trade-off.** Every new sort order would need its own copy of every filter index (`(filter, sort_column, doc)`), plus a second keyword table, to stay as cheap and consistent as name order. For People that is about 5 more indexes **per sort field**. That multiplies the D1 writes per published record (C-53/C-50 cost rules) and the storage. I don't recommend it.

**Proposed: two levels.**

| Level | Sorts | How | Limits |
|---|---|---|---|
| Always available | Name A–Z, Name Z–A (People, Companies, Local) | The existing indexes read backwards. No new index | None beyond today's |
| When results are narrowed | People: job title, company, seniority, location. Companies: employees (high→low / low→high), founded (newest/oldest), industry, headquarters | The server sorts the matching rows inside the bounded window, then pages with a keyset on `(sort value, name, doc)` so pages stay consistent | Offered only when the **count is exact and ≤ 5,000** matches. Above that the control says "Narrow to under 5,000 results to sort by job title" instead of sorting a sample |

The server takes `sort` only from an allowlist per product (id → column + direction); anything else is `invalid_query`. Ties always break on `(sort_key, doc)`, so ordering is deterministic.

Cost: a bounded sort reads up to 5,000 rows per page request (today a page reads 26 rows plus the window). It goes through the existing per-workspace rate limiter and counts toward the usage guard. The 5,000 threshold gets measured with the 100k–10M synthetic benchmark before staging use, and lowered if needed.

**No new indexes for sorting.**

## 3. Pagination

**Keep keyset paging; don't switch to offset.** With offset, page 40 makes D1 read and bill every row of pages 1–39, and rows can shift between pages while data is published. Keyset reads only the page.

Changes:
- The page's cursor goes **into the URL** (`after=`), so a page survives reload and can be shared. Existing URLs without it still open page 1.
- Page size 25 / 50 / 100 (server max stays 100).
- The pager shows "Page 3 of 12" when the count is exact, "Page 3 of 40+" when it's "at least". Buttons: First, Previous, Next. No "jump to page 37", which keyset can't do without reading everything before it.
- Consistent ordering: already guaranteed by the `(sort_key, doc)` tiebreaker. Tests will check that no record repeats or goes missing across pages, including while new records are published.

No migration.

## 4. Unlocked ("revealed by your workspace") status

- After a page loads, one extra server call for the page's record ids: identity `contact_links` by `owner_ref` (indexed) → contact point ids → `unlocks` by primary key for this workspace. **Two queries per page, not per row.** No decryption: status only.
- Returned per record and field: `email: unlocked | locked | none`, `phone: …`. A field marked unlocked still shows its value only through the existing masked/reveal endpoint, which re-checks suppression and permissions; the status never carries a value.
- Members who can't view credits still see the status (it's workspace data, not spending data). Suppressed or unpublished records show nothing, as today.

No migration.

## 5. Saved status and individual save/remove

**Migration `core/0024_list_items_by_ref.sql`:** `CREATE INDEX list_items_ref ON list_items (entity_ref, list_id)`. Without it, "which of my lists hold these 25 records" probes every list of the workspace for every record (up to 200 lists × 25 records). With it: one indexed lookup per record, joined to the lists the member can see (private lists of others excluded).

Write cost: one more index entry per list item (lists are capped at 10,000 items; small).

Per record (table row, card and profile):
- **Saved state**: "In 2 lists" with the list names on hover/press; the personal "Saved" list shown as a filled bookmark.
- **Save to list…** menu: the member's lists of that kind with checkmarks; toggling adds or removes through the existing `addItems` / `removeItems` (duplicates are already impossible: primary key). "New list…" inline.
- Local businesses keep their restrictions: they can be saved to lists (allowed today), never revealed or exported.

API: the existing list actions, plus a read endpoint `POST /api/app/status` → `{ ref: { lists: [...], unlocked: {...} } }` for up to 100 refs, workspace-checked. One endpoint for §4 and §5, so a page makes one status request, not two.

## 6. Additional columns

Fields that exist in the search index today but aren't returned:

| Product | Field | Show? |
|---|---|---|
| People | `department` | Yes, as an optional column (when the source has it) |
| People | `country` | Yes, merged into Location ("Dubai, UAE") |
| Companies | `founded_year` | Yes, optional column |
| Companies | `annual_revenue` | Yes, optional, labelled "as reported" (the currency isn't in the source; same wording as the filter) |
| Companies | `company_type` | Yes, optional |
| Companies | `hq_country` | Merged into Headquarters |
| Local | `place` (area within the emirate) | Yes, via the existing places table name |

Columns are chosen in a "Columns" menu (default set unchanged; the choice is remembered in this browser). Before release I'll measure fill rates on the synthetic data and, when real data is allowed, on the real files. A column that's empty for nearly every record stays hidden by default. No new indexes; the only change is a wider `SELECT`.

## 7. Two gaps found while testing Habibi's examples

1. **Job title "any of".** "Find CEOs" today becomes *seniority = C-suite*, which also returns CFOs and CTOs (visible in the Habibi screenshot). Keywords need every word to match, so "CEO or Chief Executive" can't be expressed. Proposal: a `title` filter holding up to 5 phrases, matched as **any of**. Each phrase runs on the existing keyword table and the results are merged by name. No migration. Habibi then maps "CEO" to the titles `ceo`, `chief executive`.
2. **Business email.** "Only people with business emails": the identity database already knows the kind of each email (`work_email` vs `personal`), but the search index has one `email` flag. Proposal: a new flag bit `work_email` (no new column or index). Existing published records get it on the next re-index of their batch (synthetic only today). Customers then get "Has business email" as a filter.

Also relevant to Habibi's example "companies with 50–500 employees" for **People**: the People index stores the company's size **band**, not its headcount. 50–500 becomes the bands 51–200 and 201–500, and Habibi says so. Adding the exact headcount to `search_people` (one integer column, checked as a residual filter, no index) would make it exact. It's cheap, but it's a migration, so it's listed here for your decision.

## 8. Migrations, rollback, compatibility

| Migration | What | Rollback |
|---|---|---|
| `core/0023_saved_searches.sql` | New table + 2 indexes | Drop the table (no other table references it). The feature flag is off until approved |
| `core/0024_list_items_by_ref.sql` | One index | Drop the index; queries still work, just slower |
| `b2b/0005_people_employees.sql` (optional, §7) | `ALTER TABLE search_people ADD COLUMN company_employees INTEGER` | Column ignored if code is rolled back; SQLite can drop it later |

All additive: no existing column, CHECK or table changes, so no table rebuilds and no risk to existing rows. Old URLs keep working (new keys are optional). Every change is tested on the real D1 engine (`npm run test:d1`) with data, as CLAUDE.md §7 requires.

## 9. Security and workspace isolation

- Every new read and action goes through `requireCustomerApi` + `authorize()`; the workspace id from the browser is only a hint.
- Saved searches and list status only ever show lists the member can see (private lists of colleagues never appear, not even as a count).
- The status endpoint returns states, never values; reveal permissions, credit rules and suppression are unchanged.
- Sort and page-size values come from allowlists; cursors are validated (as today).
- Tests: isolation between two workspaces and between two members of one workspace (private items), saved-search CRUD and limits, sort correctness and tie order, page consistency, status without values, duplicate prevention, credit integrity unchanged (`test:d1`).

## 10. Performance risks

| Risk | Mitigation |
|---|---|
| Bounded sort reads up to 5,000 rows per page | Only when the exact count ≤ 5,000; rate-limited; benchmarked before enabling; threshold is a setting |
| "Any of" title with 5 phrases reads 5 keyword windows | Same per-phrase window as today; at most 5 |
| Status call adds 2–3 queries per page | Batched by page; skipped when the page is empty |
| Extra columns widen each row | A handful of short fields; no extra reads |

## 11. Decisions asked (answered in §12)

1. Approve the sorting approach: name both ways always, other sorts only when results are exact and ≤ 5,000 (no new sort indexes)?
2. Approve keyset paging with the cursor in the URL and page numbers "of N" (no jump to arbitrary page)?
3. Approve migrations 0023 and 0024?
4. Add exact company headcount to People search (optional migration, §7)?
5. Approve the job title "any of" filter and the "business email" flag (§7)?
6. Saved searches: 100 per workspace; private + workspace sharing as for lists?

## 12. Founder decisions (C-71) and the plan as built

| # | Decision | What is built |
|---|---|---|
| 2 | Sorting approved | Name A–Z / Z–A always (existing indexes read in either direction). Other sorts only when the **exact** count is ≤ 5,000; otherwise the API answers `sort_unavailable` with a message naming the limit, never a sample sorted as if it were everything. Allowlist below |
| 3 | Keyset paging with position in URL | The API already pages by cursor; cursors for name order and for bounded sorts are distinct and validated. "Page N of M" comes from the exact count. URL wiring is UI work (after approval) |
| 4 | Migrations approved, document first | §13 |
| 5 | Exact company headcount on People | `search_people.company_employees`, copied from the company's own `employees` value at publish; **NULL stays NULL** (unknown), never estimated from the size band |
| 6 | Job titles OR + business email | `titles`: up to 5 phrases, a person matches **any** phrase (every word of that phrase). `has: work_email`: set only when the person has an email classified `work_email` by the existing C-54 rule (domain not a free/personal provider); personal emails and people with no email never get it; generic company inboxes are the company's, not the person's |
| 7 | Saved searches | 100 live per workspace; **private by default**, shareable with the workspace; shared ones visible to members with `workspace.view`; only the creator, owners and admins change or delete them |
| — | No popular-search tracking; curated suggestions only; recent activity only from recorded events; keep the Habibi mark; OpenAI/Gemini only; staging only | Nothing in B2 records searches. Saved searches store only what the customer explicitly saves |

**Sort allowlist (server):** People: `name_asc`, `name_desc`, `title`, `company`, `seniority`, `location`, `employees_desc`, `employees_asc`. Companies: `name_asc`, `name_desc`, `employees_desc`, `employees_asc`, `founded_desc`, `founded_asc`, `industry`, `headquarters`, `people_desc`. Local businesses: name only for now (separate engine; no new sort there in B2). Records with an unknown value sort **after** those with one, in either direction. Ties break on name, then id, so pages never repeat or skip.

## 13. Migrations: schema, indexes, rollback

All additive: no existing table, column or CHECK changes, so no rebuilds and every existing row stays as it is. Applied by the build per environment (staging first). Each is tested on the real D1 engine with data (`npm run test:d1`).

**`core/0023_saved_searches.sql`**

```sql
CREATE TABLE saved_searches (
  id             TEXT PRIMARY KEY CHECK (id GLOB 'ss_*'),
  workspace_id   TEXT NOT NULL REFERENCES workspaces(id),
  created_by     TEXT NOT NULL,
  product        TEXT NOT NULL CHECK (product IN ('people','companies','local')),
  name           TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  visibility     TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','workspace')),
  params         TEXT NOT NULL CHECK (length(params) <= 2000),   -- normalised URL query of the search page
  sort           TEXT,                                            -- allowlisted id or NULL (name A–Z)
  params_version INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX saved_searches_ws ON saved_searches (workspace_id, product, updated_at) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX saved_searches_name ON saved_searches (workspace_id, created_by, product, name) WHERE deleted_at IS NULL;
```
The 100 limit is checked inside the insert statement itself (`INSERT … SELECT … WHERE (SELECT COUNT(*) …) < 100`), so two simultaneous saves can't pass it. Rollback: `DROP TABLE saved_searches` (nothing references it); the code path is unused without the table.

**`core/0024_list_items_by_ref.sql`**

```sql
CREATE INDEX list_items_ref ON list_items (entity_ref, list_id);
```
Rollback: `DROP INDEX list_items_ref` (queries still work, slower).

**`b2b/0005_people_company_employees.sql`**

```sql
ALTER TABLE search_people ADD COLUMN company_employees INTEGER;
UPDATE search_people SET company_employees =
  (SELECT c.employees FROM search_companies c WHERE c.company_id = search_people.company_id)
WHERE company_id IS NOT NULL;
```
No index (it's a residual filter and a bounded sort, like other ranges). Rollback: the column is ignored by older code; it can be dropped later. The `work_email` flag needs no migration (a new bit in the existing `flags` integer); existing published batches get it when re-published (Admin → Normalise → Publish again), which recomputes each row.

**Status endpoint** (`POST /api/app/status`, up to 100 refs): lists the member can see that contain each record (`list_items_ref` + lists of the workspace, private lists of others excluded) and, for people and companies, which contact fields the workspace has unlocked (identity `contact_links` by owner → `unlocks` by primary key). States only, never values. Four queries per page at most, none per row.

## 14. Built on staging (B2) and measured

| Capability | API | Status |
|---|---|---|
| Saved searches | Actions `saved_search.list/create/rename/update/set_visibility/delete` on `POST /api/app/actions` | Built + tested (isolation, roles, 100 limit, names, validation) |
| List membership + unlock state | `POST /api/app/status` `{workspaceId, refs[≤100]}` → `{status: {ref: {available, lists[], contact: {email, phone}}}}` | Built + tested; plans verified to use `list_items_ref` and the `unlocks` primary key |
| Individual save / remove | Existing `list.add` / `list.remove` / `item.save` / `item.unsave` with one record | Already supported; duplicates impossible (primary key), tested |
| Sorting | `query.sort` on `/api/app/b2b-search` (allowlist §12); `422 sort_unavailable` above 5,000 exact matches | Built + tested (order, unknown last, page consistency, refusal, cursor tied to its sort) |
| Paging | Cursor per sort; counts unchanged | Built; URL/page-number display is UI work |
| Job titles any-of | `query.titles` (≤ 5) | Built + tested (union equals each phrase's results) |
| People company headcount | `query.employees` on People; hits carry `companyEmployees` | Built (migration b2b/0005) + tested (equals the company's own value, unknown excluded) |
| Business email | `flags.all: ["work_email"]` | Built + tested (only work_email links; personal never) |
| Extra fields | People: `department`, `companyEmployees`; Companies: `foundedYear`, `annualRevenue`, `companyType` | Returned as stored; columns appear in the UI after the redesign is approved |

**Fix found on the way:** keyword queries kept stop words ("of", "and"…) and one-letter words that the index never stores, so "director of sales" matched nobody. Queries now use the index's own rule.

**Rows read on the real D1 engine** (`npm run test:d1`, 2,000 synthetic people, first page): name Z–A 78 · titles any-of (2) 223 · headcount 50–500 258 · business email 80 · bounded sort by company, all 2,000 people 11,118 · bounded sort with a filter 2,330 · companies by employees 7,245 (page 2: 7,220). Name-order searches cost what they did before. A bounded sort reads its window on every page, roughly 5.5 rows per match: about 28,000 rows at the 5,000-match limit, inside the existing per-search guard of 50,000. The real-size benchmark (audit I2) will confirm this before launch.

**Not in B2:** Local business sorting beyond name, the UI controls for all of the above (wait for the redesign approval), Habibi using `titles` / headcount / business email (it will once the UI shows those chips, so no filter is ever applied invisibly).
