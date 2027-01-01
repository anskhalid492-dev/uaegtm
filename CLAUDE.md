# CLAUDE.md — UAEGTM

Permanent source of truth for building **uaegtm.com**. Read this file fully before any work. When a decision changes, update this file (and `docs/decisions/register.md`) **before** writing code.

- **Communication:** English. The founder has limited coding experience, so explain trade-offs plainly. Claude acts as technical co-founder and lead developer.
- **Critical mindset:** if an instruction is technically inefficient, commercially unnecessary or likely to cause problems later, say so **before** implementing, and propose the better option. Don't follow instructions blindly.
- **Honesty:** never fabricate data, statistics, verification results, benchmarks or product capabilities, whether in code, seed data, UI copy or docs. Never create fictional production records.

Detailed documentation lives in [`docs/`](docs/README.md). This file holds the rules; `docs/` holds the detail.

**Admin design (C-149, proposed):** the admin wears `.admin-ui` (globals.css: palette remap, Olive Forest sidebar, panel/table styles via `ui-panel`, `ui-panel-body`, `ui-page-header`, `ui-table` hooks); never restyle shared components for the admin directly. Figures use `KpiStrip`/`MetricPanel` (`src/components/admin/metrics.tsx`) and charts `TrendBars`/`ShareBar` (`charts.tsx`), drawn only from server reads (`src/lib/admin/trends.ts`). List tables may set `DataTable columnsKey` (hide/show columns, remembered per browser, never data). General settings (`src/lib/settings/center.ts`) only reads: each setting is edited through its own page and service; add a new platform setting there with its real source, never a second form.

**Addresses (C-96, ADR-0011):** production `uaegtm.com` = public website, `app.uaegtm.com` = customer app, `admin.uaegtm.com` = admin panel (`admin.uaegtm.com/admin`); staging serves all three from `uaegtm-staging.uaegtm.workers.dev` (`/admin` there). One registry (`src/lib/admin/nav.ts`) drives the sidebar, breadcrumbs, search and planned-section pages. Only implemented sections are marked available; planned ones name their phase. Never show fake data or statistics. Reuse `DataTable`, `StatusBadge`, `EmptyState`/`ErrorState`/`LoadingRows`, `PageHeader` (`src/components/admin/`). Every admin page starts with `getAdminAccess()`; every admin API with `requireAdminApi()`.

---

## 1. Product vision and business objectives

UAEGTM is a UAE-focused sales and market intelligence platform (in the spirit of Apollo.io, Clay and Modash) for sales teams, agencies, recruiters and brands operating across the **seven emirates**.

Objectives:
1. Become the most useful UAE-specific source of B2B, local-business and creator intelligence, winning on **local depth** (emirates, free zones, mainland licences, Arabic names, local signals), not on global breadth.
2. Run as a long-term commercial SaaS: subscriptions + credits, a self-serve product, and an operations team that can manage data quality.
3. Keep infrastructure costs low early and scalable later.

Starting assets: ~1M UAE B2B records and ~50 local business databases, **built by the UAEGTM team**, in Excel/CSV. How each database was collected must be recorded per source (see §8).

## 2. Product architecture

One platform, three intelligence products that **feel distinct** but share one foundation:

| Product | Scope | Status |
|---|---|---|
| **B2B Intelligence** | People and Companies | MVP |
| **Local Business Intelligence** | Local establishments + **Opportunity Finder** (key differentiator, built up gradually) | MVP |
| **Creator Intelligence** | Instagram, TikTok, YouTube creators, via permitted sources only | Later. The architecture must accommodate it from day one |

**Shared platform:** accounts, workspaces, roles, subscriptions, credits ledger, saved lists, exports, admin panel, Data Import Center, data quality management, privacy/removal requests, audit logs, notifications.

MVP scope and status: [`docs/product/requirements.md`](docs/product/requirements.md).

## 3. Technology stack (confirmed)

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router) + TypeScript (strict) + Tailwind v4, on **Cloudflare Workers via OpenNext** (`@opennextjs/cloudflare`) |
| Plan | Cloudflare **Workers Paid** (active since 2026-12-12). Needed for imports: D1 10 GB per DB and 50M rows written/month included; Workflows 30 s CPU per step |
| Database | Cloudflare **D1**: separate databases for core, B2B, local business and (later) creator |
| Files | Cloudflare **R2** (raw imports, exports, snapshots) |
| Cache / rate limits | Cloudflare **KV** (Durable Objects where strong consistency is needed) |
| Background work | Cloudflare **Queues** + **Workflows**; Cron Triggers for schedules |
| AI | Habibi uses **OpenAI or Google Gemini only** (founder decision C-70; Cloudflare AI excluded for it). Any other AI use needs a concrete, approved use case |
| Bot protection | Cloudflare **Turnstile** |
| Email | **Resend** (`send.uaegtm.com`) |
| Payments | Provider-independent billing core + provider adapters (see §10) |
| Email verification | Third-party verification APIs (Phase 3) |

**Rule: Cloudflare-first.** Use a non-Cloudflare service only when Cloudflare has no equivalent; record why in the decision register.
**Rule: don't rebuild working infrastructure** without an approved reason.

The Next.js version is newer than most training data, so read `AGENTS.md` and `node_modules/next/dist/docs/` before using unfamiliar APIs. **Cache Components is off** (OpenNext doesn't fully support it).

## 4. Cloudflare infrastructure

Three isolated environments (live since 2026-12-12). Detail: [`docs/architecture/environments.md`](docs/architecture/environments.md) · secrets: [`docs/operations/secrets-and-bindings.md`](docs/operations/secrets-and-bindings.md).

| Env | Worker | Branch | Config | Resources |
|---|---|---|---|---|
| Production | `uaegtm` (`uaegtm.com`) | `main` | top level of `wrangler.jsonc` | `uaegtm-db`, `uaegtm-kv`, `uaegtm-files`, `uaegtm-jobs`(+dlq) |
| Staging | `uaegtm-staging` (`uaegtm-staging.uaegtm.workers.dev`) | `staging` | `env.staging` | `uaegtm-staging-*` |
| Development | Previews of `uaegtm-staging` | feature branches | `env.staging.previews` | `uaegtm-dev-*` |

Production resources:

| Resource | Binding | Notes |
|---|---|---|
| Worker `uaegtm` | — | Serves `uaegtm.com` + `www`, `app.uaegtm.com` and `admin.uaegtm.com` (custom domains, routed by address in `worker.ts`, C-96). `main` entry is `worker.ts` (wraps OpenNext fetch + Queue consumer) |
| D1 `uaegtm-db` | `DB` | id `b3a7918e-b6ca-45c6-bd61-77080a6e51da`. The **core** DB (C-30): data sources, import jobs, mapping templates, admin audit log, emirates. Schema: [`docs/data/core-schema.md`](docs/data/core-schema.md) |
| D1 `uaegtm-b2b-db` / `uaegtm-local-db` | `B2B_DB` / `LOCAL_DB` | ids `1e0f0ec5-…` / `c51ec3b7-…`. Staged (unpublished) intake records + import bookkeeping. Final schemas after profiling (Phase 3) |
| Workflow `uaegtm-import` | `IMPORT_WORKFLOW` | Class `ImportWorkflow` (`src/workflows/`), exported from `worker.ts`. Runs validation and import chunk by chunk |
| Workflow `uaegtm-backup` + Cron `0 22 * * *` | `BACKUP_WORKFLOW` | Class `BackupWorkflow`. SQL exports of core/B2B/local to R2 `backups/` at 02:00 UAE, **daily or monthly (1st) as set in Admin → Backups** (C-95; defaults: production daily / 14 days, staging and development monthly / 62 days, C-52), 2 newest always kept, alerts, restore drills (ADR-0004). The same nightly cron still runs maintenance (auth cleanup, identity checks). Needs secret `CF_API_TOKEN` (D1 Edit), vars `CF_ACCOUNT_ID`, `D1_DATABASE_IDS`, and the empty `RESTORE_DRILL_DB`. Runbook: [`docs/operations/backup-and-rollback.md`](docs/operations/backup-and-rollback.md) |
| Cron `*/15 * * * *` | — | Credit sweep (C-43): expires due allocations, releases holds past deadline + grace; plus suppression journal replay (ADR-0008). Same Worker `scheduled()` handler, told apart by `controller.cron` |
| KV `uaegtm-kv` | `KV` | id `2322d56f47724a87a24c4f924665833f` |
| R2 `uaegtm-files` | `FILES` | EU jurisdiction |
| Queue `uaegtm-jobs` + DLQ `uaegtm-jobs-dlq` | `JOBS` | Both EU. A DLQ must share its queue's jurisdiction |
| Turnstile widget `uaegtm` | var `TURNSTILE_SITE_KEY`, secret `TURNSTILE_SECRET_KEY` | Helper: `src/lib/turnstile.ts` |
| Resend `send.uaegtm.com` | secret `RESEND_API_KEY` | Helper: `src/lib/email.ts`. App mail comes from `noreply@send.uaegtm.com`; never send as root `uaegtm.com` (DMARC `p=reject`) |
| Contact address | app setting `contact_email` | Official support + privacy address, default **hello@uaegtm.com**, edited in Admin → General settings (`src/lib/settings/contact.ts`). Never hardcode it. Mailbox on Hostinger Mail (MX/SPF/DKIM in Cloudflare DNS): [`docs/operations/contact-email.md`](docs/operations/contact-email.md) |

Rules:
- Every new resource is created **new for this project** (never reuse another project's) and, where the option exists, in the **EU jurisdiction**, so everything stays consistent.
- Bindings are declared in `wrangler.jsonc`. After changing them run `npm run cf-typegen`. Read them via `getCloudflareContext()`.
- Secrets live only in Worker secrets (dashboard → Settings → Variables and Secrets). **Never** in the repo, in chat or in logs.
- **Never reference a production resource from `env.staging` or its `previews`.** Bindings are not inherited between Wrangler environments, so every env lists all of its own.
- **Addresses (C-96, `src/lib/hosts.ts`):** `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`, `PUBLIC_ADMIN_URL` say where the website, customer app and admin live; `worker.ts` routes by address only when all three differ (production). Wrong-address pages redirect; other methods get 421, never a redirect. New customer routes go under an app prefix and new admin routes under `/admin` or `/api/admin` (`surfaceOf`); new public files need a file extension or a shared prefix. Never hardcode an address: build links from these variables, and Turnstile hostnames with `turnstileHostnames()`. Sessions are per address; never share cookies across them.
- `APP_ENV` (`production` | `staging` | `development`) gates runtime behaviour, e.g. emails are only sent in production.
- **Admin access** (`ADMIN_AUTH_MODE`, fail closed everywhere): **production** = password + authenticator code (TOTP) at `/admin/login`, signed `__Host-` session cookie, Turnstile, attempt limits; **staging and previews** = Cloudflare Access at the edge **plus** JWT + email verification in code. Either way, **every** admin page and `/api/admin/*` route checks access itself, and state-changing admin requests must be same-origin. Admin secrets (`ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `ADMIN_SESSION_SECRET`) are created on `/admin/setup` in the browser and live only in Worker secrets. Runbook: [`docs/operations/admin-access.md`](docs/operations/admin-access.md).
- **Customer sign-in** (C-38, ADR-0005): Better Auth (pinned) on the core DB, `/api/auth/*`, pages `/sign-in` and `/app/*`; magic link + Google, Turnstile, D1 rate limits; staging emails only `ADMIN_EMAILS`. Configuration lives in `src/lib/auth/options.ts` (one builder for Worker and tests). Never mix customer and admin sessions. One account per verified email (C-40).
- **Launch controls** (C-39, `src/lib/launch/`): who may register, sign in and use the customer app, per environment, in Admin → System → Launch controls. Enforce every control on the server (route gate + library hooks + session reader); never only by hiding UI. Production defaults closed. New customer-facing entry points must go through these checks.
- **Workspaces** (C-41, ADR-0006, `src/lib/workspaces/`): every customer resource belongs to a workspace. Check access only through `authorize(core, actor, workspaceId, permission)`; a workspace id from the browser is a hint, never trusted. Customer pages inside `/app` that show workspace data call `requireActiveWorkspacePage()` themselves (layouts and pages render in parallel). Customer changes go through `POST /api/app/actions` (same-origin, session, launch controls). Invitations never bypass launch controls. No customer impersonation.
- **Credits** (C-43, ADR-0007, `src/lib/credits/`): workspace-owned. **Every** credit change goes through the credit service (`ledger.ts`: grant, spend, hold/extend/settle/release, refund, adminDebit, revokeLot, changeExpiry); never write credit tables directly. Each operation is one atomic D1 batch whose guards are database constraints (CHECK/UNIQUE/triggers), so stale or duplicate requests fail as a whole. Every call carries an idempotency key. Ledger, lot moves and prices are append-only. Prices are versioned in the admin (test values until O-03). Unlocks are entity + field per workspace and never shown for unavailable (deleted, suppressed, restricted) records. Before any bulk charge the customer sees a quote; confirming with a stale quote fails with `quote_changed`. Payment providers never touch balances; billing calls `grant()`. Member monthly limits are enforced by the database (`credit_member_usage` + triggers, 0010). `npm run test:d1` runs the integrity tests on the real D1 engine (also in CI). **Status: Phase 2.4 complete, in production since 2026-12-14** (sign-in closed, prices disabled test values, trials off). Admin → System health shows these pre-launch safeguards live.
- **Spending limits** (C-129, `src/lib/credits/spending-limits.ts`, core/0037): the owner's monthly workspace limit sits beside the admin cap and the lower applies; both, and member limits, are enforced only by database triggers on the usage counters, never by a read-then-write check. Change limits only through `setOwnerLimit` / `setMemberSpending` (history row + event in one batch); `credit_limit_history` is append-only. Limits never buy, grant or move credits.
- **Team usage reports** (C-130, `src/lib/credits/usage-report.ts`): every figure is read from `credit_ledger` (`SUM(charged)`, refunds attributed through `related_entry_id`); never a second count or a browser-side calculation. Members only ever get their own usage (forced on the server); the CSV needs `usage.export` and holds no contact values.
- **Workspace management** (C-89, `src/lib/workspaces/admin-manage.ts`, `restrictions.ts`, `core/0032`): **Restricted** blocks reveals, every export (re-downloads too), credit purchases and invitations; check it at each such action's service boundary with `restrictionBlock()` / `context.workspace.restricted_at` (never only in UI); the ledger and a `credit_ledger` trigger refuse customer charges while restricted or not active. The **workspace monthly cap** counts customer charges + reservations per UAE month in `credit_workspace_usage` (written by `usageUp/usageDown` with the member counter; trigger-enforced). Admin workspace changes need a reason, go through `admin-manage.ts`, start with an `admin_change_guard` row and write audit + workspace event in one batch.
- **Privacy & suppression** (2.6a, ADR-0008, `src/lib/privacy/`): one global suppression service for every workspace and data path. **Every** read, reveal, export, enrichment and import of personal data asks it on the server (`checkSubjects` / `unlockPrivacy` / `suppressedIdentifiers`); never query `suppression_registry` directly from features. Identifiers are stored only as HMAC hashes (secrets `PRIVACY_HASH_KEY_1`, `_2`…, highest = current; generate on Admin → System health; never delete an old version). Missing key = fail closed. Registry rows can't be edited or deleted; lifting needs a documented basis. Every change is journalled to R2 and replayed by the 15-minute cron, so restores can't undo a removal. Charge batches include the `privacy_guard` statement so a reveal can't beat a removal. Audit logs carry ids and hashes only. Real data allowed by founder decision C-148 (2026-12-27). **Every privacy check first reconciles the database with the R2 journal head and fails closed (`PrivacyUnavailable`) if it can't** (no window after a restore). **Status: 2.6a in production since 2026-12-14 (`5bd9086`)**, with `PRIVACY_HASH_KEY_1` set separately on staging and production. A suppression is acknowledged only when durable in both the database and the R2 journal (`not_durable` otherwise).
- **Data management** (Phase 3.0, `src/lib/reference/`, `src/lib/datamgmt/`): geography (places inside the 7 emirates, aliases incl. Arabic, imported only from recorded, licensed reference lists or added by an admin; never guessed), taxonomy (industries → categories, source-term mappings) and column classes are **data in the core DB**, edited in Admin → Data management; never hardcode places or categories. "Run checks" maps every staged record to a place and a category or puts it in the review queue; review items never store personal values. Duplicate/branch signals are never merged automatically. Admin views and exports of staged records mask contact values.
- **Shared search rate limits** (C-51, ADR-0010, `src/lib/search/limiter.ts`): one Durable Object per workspace (`SEARCH_LIMITER`, staging first), memory only, leases; limits in `SEARCH_LIMITS`. Strict across instances (verified 20/60 blocked). Never a single global object; never storage or alarms in it. DO requests are a required metric in the usage guard.
- **Global identity** (Phase 3.1, ADR-0009, P3-D9): organisations, people and contact points have stable global ids in the separate identity database (`IDENTITY_DB`, `migrations/identity`); product databases hold records that point at them. **D1 has no cross-database transactions**: write identity → product → search, each step idempotent with deterministic ids, drafts until a whole batch is published, reconciliation for orphans. A shared phone, domain or similar name never merges entities: it joins a review **group** (strong signals make a pair; ADR-0009 §10). Product and identity rows store the **compact source key** (first 8 characters, `src/lib/sources/key.ts`); suppression checks pass both ref forms (`sourceRefForms`); location/organisation ids still derive from the full source id. **Standalone local businesses have no organisation**: create one only via `ensureOrganization()` (chain decision, B2B link). No `entity_links` row for a business's own first source. Per-field provenance detail lives in private R2 (`provenance-store.ts`), written before the D1 rows that point to it. Contact reveals unlock the contact point (`product = 'identity'`), so the same value is never charged twice in one workspace across products.
- **B2B pipeline** (Phase 3.3, C-54, `src/lib/normalize/b2b*.ts`, schema `docs/architecture/b2b-schema.md`): contacts and companies in `B2B_DB` (each company once), contact points in the identity database with a **kind of link** (`work_email`, `generic_email`, `personal`, `direct_phone`, `switchboard`); a company number is never shown as someone's direct phone. Derived values carry `*_method` (`source`/`rule`); source email status is a claim, never our verification. Observation dates (`first_seen_at`, `last_seen_at`, `role_seen_from`, history `seen_from/seen_until`) are when our files showed a fact, never hire/leave dates; an older file never replaces newer values. Never merge on a name: same LinkedIn profile or work email **plus** a similar name joins; anything weaker is a review group. Keyword/technology ids are small dictionary ids (`tags`); no filter index until approved.
- **Import cleaning (C-153, `src/lib/imports/normalize.ts`):** `cleanText` repairs garbled UTF-8 only when the repair is exact (`repairMojibake`), placeholders ("-", "N/A") in text fields are no value; B2B publishing runs as a background workflow (`publish_b2b`), never one long request; scans of identity links use index ranges, never `LIKE`. Local Business records whose source names another country are skipped in Normalise (`skippedOutsideUae`, C-157), never published. Contact emails go through `contactEmail()` (placeholder, test, disposable and junk addresses left out, C-158; synthetic sources keep reserved test domains); `email()` is format-only so suppression accepts every address.
- **Normalise writes in bulk** (C-53 §4): one statement per table per chunk (rows as a JSON list via `json_each`), independent reads in parallel, chunks of 250. Never add per-row statements to a Normalise chunk; the cost test (`npm run test:d1`, `b2b-cost.d1.test.ts`) guards writes (≤ 30 per record) and round trips.
- **Reveals and exports** (Phase 3.4, C-56, `docs/product/phase-3.4-proposal.md` §9): contact values are masked **on the server**; a full value is sent only for fields the workspace has unlocked. **Never store a generated export file** (not in R2, D1, KV, logs, temporary or external storage): exports stream to the browser in bounded batches with backpressure, suppression re-checked before every batch; keep audit metadata only (ids, counts, field names, record identifiers, status), never values or content hashes. Never log contact values or CSV content. Escape CSV and neutralise formula injection. **Excel (C-154, `src/lib/exports/xlsx.ts`):** the same rows as a styled workbook, chosen per download (`?format=xlsx`), streamed and never stored; inline strings and numbers only, never formulas; brand palette only. **Settlement (C-57):** confirming an export charges for and permanently unlocks the selected fields for the workspace; the same export re-downloads free for 7 days from its stored record ids only (owning workspace and creator only; ids deleted after 7 days; records and fields fixed; suppression re-checked per batch and per attempt); a partial download stays `interrupted`; a later export is free for already unlocked fields. Every switch and limit is server-side; real data and production allowed by C-148, each admin switch starts off.
- **Habibi AI copilot** (C-70, `src/lib/ai/`, `src/lib/habibi/`, `/api/app/habibi`): OpenAI and Google Gemini **only** (never Cloudflare AI); one active provider, no fallback. Keys are entered in Admin → AI integrations and stored only AES-GCM encrypted in `app_settings` (`AI_CONFIG_KEY_n`); never returned, shown or logged. Habibi returns a **filter state only**, validated server-side against the values the searches accept (`interpret.ts`); the browser runs it through the existing search APIs. Habibi never sees records or contact values and never reveals, exports, spends credits or changes settings. Data to the provider: the message, recent turns of this session, current filters and allowed values, nothing else. Admin-set daily limits per person/workspace (KV counters). Tests use the mock provider (`src/lib/ai/mock.ts`, local e2e only): never spend paid API credits in tests.
- **Habibi research** (C-131, `src/lib/habibi/research*.ts`, core/0038): suggestions only, labelled as hypotheses; every category, industry, emirate and role value is re-validated against the live vocabulary (unknown categories become keyword searches); it shares Habibi's provider, key and limits; searches run only when the customer opens them; saved research is private to its author and never mixed with lists.
- **MCP server** (C-90, `src/lib/mcp/`, `docs/operations/mcp.md`): Claude/ChatGPT connect through OAuth 2.1 + PKCE handled **only in `worker.ts`** (the OAuth library imports `cloudflare:workers`; app routes get its helpers as `env.MCP_OAUTH` on `OAUTH_HELPER_PATHS` only). The verified identity reaches `/api/mcp-internal` through a single-use hand-off; that header is stripped from every incoming request. Every tool goes through `gate()` (switch, live connection row, allowed tool, scope, launch controls, membership, rate limit) and reuses existing services (never duplicate search, credit, reveal or export logic). Paid actions are always preview → explicit confirm with the quote token and a deterministic idempotency key. Revealed values leave UAEGTM only when Admin → MCP "Return revealed contact values" is on (**off; founder keeps it off**); exports return a reference, never CSV content. Never log arguments, values or tokens. Off by default (admin switch); allowed in staging, development and production (`mcpEnvironmentAllowed()`, `MCP_PRODUCTION_APPROVED`, C-134) in the tool gate and client registration; any other `APP_ENV` fails closed. Paid tools still follow the production reveal/export lock.
- **Google Sheets exports** (C-91, `src/lib/integrations/google/`): per member + workspace Google connection; scopes `drive.file openid email` only; refresh tokens encrypted, never sent to the browser or logged; Google calls only on the server. Sheets is a destination of the existing export (never a second export engine or credit path): preflight the write before `confirmExport`, deliver on the queue in fixed-range chunks, re-check suppression/restriction per chunk, never store sheet contents. Global switch off by default; production allowed by `SHEETS_PRODUCTION_APPROVED` (C-134), deliveries still need production exports.
- **Exact B2B counts (C-156, b2b/0007):** `search_counts` is kept only by triggers on `search_people`/`search_companies` (never written by code; triggers use upserts because a trigger's OR IGNORE takes the outer statement's policy). `runCounts` reads it only for no filter or one counted filter with chosen values; anything else scans. A new counted column needs a new migration (triggers + backfill). Test: `search-counts.d1.test.ts`.
- **People typed filters** (C-101, `d1-b2b.ts`): Industry, Location and Technologies are typed keywords matched **exactly** (normalised industry; emirate name or reference place/alias via `resolvePlaceIds`; technology tag name). Unknown keyword = no results, never a partial match. Employer technologies live in `search_people.tech` (published by `b2b-publish.ts`); no index on it without approval.
- **Local Business counts (C-160, local/0007):** exact precomputed counts are refreshed by the `local_counts` workflow after every local publish and in maintenance; never call `refreshCounts` from a request.
- **Maintenance runs in slices (C-159, C-161):** the local privacy sweep and reconciliation run page by page across Workflow steps (`*Begin/Step/End/Fail`, ~4-minute budget, JSON cursor); never put a whole-database scan in one step. Identity link scans use index ranges, never `LIKE`. A whole run shares one call budget (`limits.subrequests`, 100,000 since C-162); watch it as the data grows.
- **Full exports and typed search words (C-163):** exports tick email + phone by default and always hold every record field; local business exports include charged email/phone through the same contact-point unlocks as reveals (C-91 A "basic only" is replaced). Local Business and Opportunity Finder take sidebar keywords (`kw`, all must match, same index) and custom categories (`category_text`, resolved on the server in `D1LocalSearch.expand()` to matching categories, any of them; unmatched phrases become keywords). Never add a second export engine or a per-row keyword table for this.
- **Opportunity Finder** (C-92, C-93, `/app/opportunities`): the Local Business search (`opportunity` mode of `LocalSearch`) with `has_not` ("doesn't have") and rating/review minimums, never a separate data path. Only search-index facts and source-stated ratings/review counts (C-09 cleared, C-93); never business size, `location_signals` or invented values. Contact values only through the reveal service.
- **Support** (C-94, `src/lib/support/`, core/0035): every customer call re-checks membership in the support service (requester sees own; `support.view_all` sees the workspace's); internal notes never reach customers; attachments are sniffed, private R2, only via the permission-checked routes; emails carry links, never message text; admin actions audited with ids only.
- **Brand voice and copy (C-103):** every public page's H1, tagline, body, CTA, SEO title and meta live in `src/lib/marketing/inventory.ts` (review copy `docs/marketing/content-inventory.md`, regenerate with `node --experimental-strip-types scripts/marketing/inventory-md.ts`). Write new copy there first, as part of the whole collection; `inventory.test.ts` refuses repeats and clichés. Voice: a sharp UAE GTM operator, honest claims only.
- **Log in / sign up** (C-103, refined C-104, `src/app/sign-in/`, `src/app/sign-up/`): one secure email-link / Google flow for both; `AuthShell` remaps the app colour variables to the approved palette on these pages only. Registration states come from launch controls on the server; the page only words them. **Terms (C-152, `src/lib/legal/acceptance.ts`, core/0050):** sign-up needs the Terms/Privacy checkbox; the acceptance is recorded on the server (`/onboarding?terms=<version>` for the signed-in person, or step 1 of setup, enforced in `saveProfileStep`); `terms_acceptances` is append-only; never record an acceptance from anything but the person's own tick. No prices on the sign-up panel (founder, 2026-12-28).
- **Marketing landing pages** (C-105): pages listed in `src/lib/marketing/site-map.ts` (`live` only when the route exists; nav, footer, related links and sitemap read it). Frame `site-shell.tsx`, parts `kit.tsx`, product template `product-page.tsx` + `products.ts`, industry/professional templates `industry-page.tsx` / `professional-page.tsx` and the emirate template `location-page.tsx` + `locations.ts` / `location-pages.ts` (product pages theme, C-137) (routes `/industries/[industry]`, `/professionals/[role]`, `/uae/[emirate]`, unknown slugs 404). Show only real fields and filters, fictional labelled samples, no contact values, no counts. Email/contacts database pages are held until L3. **Product pages (C-106, C-107):** pages with content in `funnel.ts` render `funnel-page.tsx`, modelled on the homepage (eight sections, homepage FAQ cards via the shared `FaqList`); delivery and pricing are labelled by real status (pre-launch), never shown as open. **C-111:** no pricing card, no "Not available yet" line. **Hero (C-113):** one layout on every product page (`product-hero.tsx`): centred headline and buttons above the tabbed app screenshot (`app-shot.tsx`) opening on the page's own record type; never decorative diagrams, floating cards or number badges. **Highlights are always the Olive Forest `<Mark>` (cream text), never sage, cream or coloured text; on dark sections use `<Mark dark>`.**
- **Industry pages (C-115, `industry-page.tsx`, data `industries.ts` + `industry-pages.ts`):** filters shown on these pages use only the app's own filter names (`FILTER_NAMES`, test-enforced); market segments link to real keyword searches, never to category filters that don't exist; one centred hero with the full-width app screenshot (C-117); ten FAQs per page via `industryFaqs()` under "FAQs about the UAE {Industry} Database" and the homepage `HowItWorks` walkthrough (C-118); no counts or prices; closing section is `HomeClosing`.
- **Professional pages (C-119, `professional-page.tsx`, data `professionals.ts` + `professional-pages.ts`):** built like the industry pages (shared `CentredHero`, `MarketExplorer`, `NarrowDemo`, `HowItWorks`, `HomeClosing`); explorer tabs are real People searches with the role's titles and an industry; ten FAQs via `roleFaqs()`; real filter names only (test-enforced); a detailed masked sample of eight fictional people with a CSV download (`roleSampleCsv()`, `sample-sheet.tsx`, C-121): contact cells are masked shapes on example domains or "not on file", never values.
- **Opportunity Finder page (C-120, `/opportunity-finder`, `opportunity-page.tsx`, `opportunity.ts`):** every opportunity type links to a real `/app/opportunities` search; the demo follows the app's rules (every "has" channel on file, no "doesn't have" channel); never show reasons columns, scores or ratings the app doesn't have; "not on file" means not in our record. **C-122:** the hero uses the product hero layout (centred, the app's Opportunity Finder screen below); the emirate explorer (`opportunity-parts.tsx`) links only to real searches.
- **Pricing (C-127, redesign C-128, `/pricing`, `pricing-page.tsx`, `pricing-configurator.tsx`, route `renderPricing`):** every price, add-on, expiry rule, reveal cost and the trial state is read from the database at request time (`force-dynamic`), never written into the page; trial off → "Free trial currently unavailable." and no activation button; checkout closed → no buy links. **Add-on credits** are top-up packs chosen on a main pack and paid in the same order (`startCheckout` `addonPackId`, `core/0036`): the server prices both from `billing_prices`, the provider must confirm the exact total (P4-1), the grant is one purchase lot, and a repeated idempotency key with a different pack or add-on fails `order_mismatch`. Expiry mode `months` (calendar months, `addMonths`). Display maths only in `src/lib/billing/quote.ts`.
- **Integrations pages (C-132, `/integrations`, `/integrations/mcp`, data `integrations.ts`):** every status comes from `integrations.ts` and must change with the code (C-134: "At launch" until the switch is on and customers can sign in, never "Available" before); never a marketing page at `/mcp` (the MCP server); no reproduced third-party logos, no connect buttons, no published MCP address until production.
- **Help Center (C-133, `src/lib/help/`, `/help`, Admin → Help Center):** articles are data in the core DB, never React bodies; write in the Markdown subset (`markdown.ts`), rendered as React elements only (never `dangerouslySetInnerHTML`); prices, reveal costs, trial and expiry only as live values (`{{price:pack_x|fallback}}`…), never typed figures; public reads go through `service.ts` (published or due scheduled, visible category, Help open); every admin change through `service.ts` (revision + audit in one batch). Seed content lives in `content/help` and becomes a new `0040+` migration per batch (`npx jiti scripts/help/seed-sql.ts`); never edit a shipped seed migration. Articles describe only implemented behaviour, use synthetic examples and never say UAEGTM doesn't contact anyone.
- **Comparison pages (C-136, `/compare/[competitor]`, `compare-page.tsx`, data `compare.ts`):** exactly the competitors in `compare.ts`; every competitor fact from its own site, recorded with its source and date in `sources`/`checked` and the research notes (never as dated or "read on" lines on the page, founder 2026-12-25); re-check them before each release; UAEGTM rows say only what the app does (no counts, ratings, "most accurate"); UAEGTM prices only live via `loadPricing`; competitor logos only from the founder-supplied files in `public/brand/compare/` (never redrawn); no ratings in structured data. Research notes: `docs/marketing/competitor-research.md`.
- **Legal pages (C-138, `src/lib/legal/`, `src/components/legal/`, `/api/contact`):** text only in `content/*.ts` (Markdown, live values for prices, expiry and the contact address, never typed figures); describe only implemented behaviour; never invent company name, jurisdiction, address, governing law, DPO, EU representative or certifications (`LEGAL_DETAILS` stays null until the founder confirms; null fields are left out); `noindex` and out of the sitemap while `LEGAL_REVIEWED` is false; forms report success only when Resend accepted the email and store nothing. Open items: `docs/legal/launch-checklist.md`.
- **Blog (C-141, `src/lib/blog/`, `/blog`, Admin → Content → Blog, core/0045):** every change goes through `service.ts` (validated, version-checked: a save on an older `version` fails 409, never overwrites; audited in the same batch). A published article's edits live in `draft` until "Publish changes"; readers only ever see published (or due scheduled) articles. Article text is the Help Markdown subset with `{ blog: true }` blocks, rendered as React elements (never `dangerouslySetInnerHTML`); product boxes only from `ctas.ts` (live pages); images only uploaded raster files (`image.ts` sniffs bytes, reads size; never SVG). A slug change on a once-public article leaves a one-hop redirect. Scheduled publishing is the server's (cron + read-time), never a browser timer. SEO checks report facts, never a score or ranking promise. No newsletter signup and no invented authors, credentials, statistics or metrics.
- **SEO (C-142, `src/lib/seo/`, Admin → Marketing → SEO, core/0046):** one authoritative value per field: Blog articles' SEO lives on the article (change it only through `blog.updateSeo`/the editor), every other page's in `seo_overrides`, applied by the Worker (`seo/edge.ts`) to public site paths only; overrides may add noindex/nofollow, never remove them. Redirects only to pages on this site, loops refused (`seo/redirects.ts`). Audits render real pages through the Worker on the queue and never change the site. No invented traffic, rankings, volumes, scores or "indexed" claims: Search Console figures only from Google (labelled), GA4 not installed without founder approval. Never let an admin block the whole site without the confirmation step.
- **Press & Media Kit (C-144, `src/lib/press/`, `/press`, Admin → Marketing → Press & Media Kit, core/0047):** every change goes through `service.ts` (version-checked, audited); only **published** rows reach the page, `/press/files/[id]` and the ZIP; any edit of a non-draft item, fact, product area or result sends it back to draft; company texts keep their published version live until a reviewed draft is published. Screenshots are real app screens on synthetic data only; no invented history, figures, founders, addresses, social profiles, press logos or results; results need a source (and a period for a metric). Availability and the press contact are live values, never typed. Uploads are sniffed by bytes (`files.ts`); SVG only for brand marks, sandboxed when served. The ZIP is built on the queue from published files only; never replace the published package until a new one is built and published. Brand rules shown come only from confirmed decisions (`brand.ts`).
- **Stripe keys in the admin (C-147, `src/lib/billing/credentials.ts`):** the secret key and webhook secret may be entered in Admin → Billing (encrypted under `AI_CONFIG_KEY_n`, never returned or logged) or set as Worker secrets; an admin key wins. Every billing entry point must read keys through `withStoredStripe()`, never `env.STRIPE_*` directly. Live keys stay refused until `BILLING_LIVE_APPROVED`.
- **Data sources are internal (C-147, audit `docs/compliance/data-source-audit-2026-12-26.md`):** never name the platforms data was collected from in marketing, product, press or sales copy; record them in the source registry, provenance and compliance docs only. Public legal documents describe source *categories* accurately. Never publish a statement about how data is collected (consent, scraping, sources) that isn't verified against evidence (O-12).
- **System emails (C-140, `src/lib/email/`, Admin → Communications → System emails):** every email is a template in `templates.ts` and is sent only through `sendSystem()` from a backend event (never from a browser button, never `sendEmail()` directly for customer mail); required variables must be present or nothing is sent; one dedupe key per event; never log links, tokens, bodies or full addresses (masked only); admins edit content only (no HTML, known variables, link variables or UAEGTM paths); required emails (sign-in, invitations, account status, payments, privacy) can't be switched off; a failed email never reverses the event. Inventory and unsupported events: `docs/email/inventory.md`.
- **Use case pages (C-126, `/use-cases`, `use-case-page.tsx`, data `use-cases.ts`):** one commercial job per page; only the app's own filter names and real keyword searches (test-enforced); never claim UAEGTM contacts anyone, holds patient, project, shipment or sales data, or estimates market share; FAQs and closing lines are written per page, never shared.
- **Website menu (C-114, C-124, `site-header.tsx`, built in `site-shell.tsx` from the site map):** each top item (Platform, Industries, Professionals, Locations, Resources) opens its own mega panel (`Panel`: introduction, columns, banner); never one shared panel; held pages (Business Email Database) are left out of the menu until they ship (founder, 2026-12-24). "View all" links go to the index pages `/industries`, `/professionals`, `/uae` (`index-pages.tsx`). The final call to action on the homepage, the index pages and every industry page is the shared `HomeClosing` (kit.tsx); never write a page-specific one.
- **Public homepage** (C-97, look C-100, palette and highlight C-102, `src/components/marketing/`, content in `src/lib/marketing/home.ts`; Outfit inside `.site`, approved palette, `.pill` buttons and `<Mark>` highlight boxes in Olive Forest with cream text (every highlight, headlines only; not red), website only): links only to sections of the page or real app routes (add a page to `src/app/sitemap.ts` when it ships); previews use fictional companies/people and say "Sample data"; no invented counts, logos, testimonials or metrics; pricing is information only until billing launches; never say "ready-made" (pay as you go; shortcuts are "searches"); Habibi on the website is a preview that opens sign-in. **How UAEGTM works (C-145, replaced C-110/C-112):** four stages (`how-it-works.tsx`, text in `WALKTHROUGH`: one line, an "Instead of…" line, three details, real example searches, a button) beside **real app screens captured on synthetic data** (`public/marketing/how`, recapture when the app changes); missing channels are listing gaps, never proof of need; no credit prices until O-03 (crop or remove any price shown in a capture). The same stages are also their own page, `/how-it-works` (C-146, `how-page.tsx`), which the menu and footer link to. `e2e/site-home.spec.ts` checks every link, one H1 and accessibility.
- Real data is imported into **staging** first; production gets data only via an approved, verified import.
- **Real vs synthetic (C-49, C-148):** every data source has a fixed `data_kind`. Real data is allowed by founder decision C-148 (`REAL_DATA_PROCESSING_APPROVED` in `src/lib/normalize/batch.ts`, and `PRODUCTION_ACTIVATION_APPROVED` for production reveals/exports, whose admin switches start off); each real source still needs approved usage + publishing before it is published. Synthetic data uses reserved example domains and fictional phone values, never real values. The real Fitness file is used only for in-memory, aggregate profiling.
- **Cost discipline (C-50):** stay within the Workers Paid included allowances; no new paid services or unapproved charges. Any remote benchmark or bulk load first computes the real remaining account-wide allowance and pauses (fail closed) if usage can't be read; 20% safety margin; never resumes into a new billing cycle without approval. Measure billable writes (`meta.rows_written`, index writes included), reads and storage per business before and after pipeline changes (`npm run test:d1` cost test). D1 holds searchable and operational data; private R2 holds originals, archives, snapshots and detailed history.
- **Autonomy (C-49):** decide minor, reversible technical matters within the approved architecture and document significant ones; ask the founder for major architecture changes, new paid infrastructure, production deploys, pricing/commercial policy, legal/privacy decisions, real personal data processing and changes to approved product functionality.

## 5. Brand identity and design principles

Full guide: [`docs/brand/brand.md`](docs/brand/brand.md).

| Role | Colour | Rule |
|---|---|---|
| Background (dominant) | White `#FFFFFF` | — |
| Primary interactive | Green `#00843D` | 4.81:1 on white, so it passes WCAG AA for text and buttons |
| Typography | Black `#171717` | 17.93:1 on white |
| Selective brand accent | Red `#FF0000` | **4.0:1 on white fails AA for normal text.** Use only for large display text, brand marks and decorative accents, never for body text or small labels |

- **Approved brand palette (C-102, single source of truth for website and logo):** Olive Forest `#244B3B`, Sage `#DCE5D5`, Warm Charcoal `#30342D`, Cream `#F5EFE3`, White. The app/admin table above is the older system until they are moved over (open follow-up).
- **Logo (C-102, symbol C-143):** the Gateway symbol + the founder's custom lowercase `uaegtm` wordmark (C-42 letters, never change them), `uae` Warm Charcoal and `gtm` + the a's triangle Olive Forest. Use `<Logo>`/`<LogoSymbol>` or `public/brand/` files; shapes come only from `scripts/brand/` (never retype the wordmark in a font). The symbol everywhere (site, app, admin, emails, app icons, favicons) is the "Gateway" (C-139, C-143: three receding arches on a superellipse tile); the old single-arch symbol is retired.
- Feel: premium, modern, internationally competitive SaaS built for the UAE. **Not** a government site, not an email-list vendor, not a generic AI dashboard.
- One design system across the marketing site, dashboard, admin, emails and future products.
- Error/destructive states use a **separate** semantic red, so the brand accent is never confused with "something went wrong" (proposed; see the brand doc).
- Data tables are a core product surface: dense, keyboard-friendly, sortable, with sticky headers and clear empty and loading states.

## 6. Engineering standards

- TypeScript **strict**; no `any` without a comment explaining why.
- Validate every external input at the boundary (request bodies, CSV rows, webhooks, query params).
- Server-side authorization on every data access; never trust the client.
- Small, focused modules. Domain logic lives in `src/lib/**`, not in route handlers or components.
- No dead code, no speculative abstractions. **Exception:** the search layer and the billing provider layer are deliberately abstracted (§9, §10).
- Conventional commits (`feat:`, `fix:`, `data:`, `docs:`, `chore:`, `ci:`).
- Never log full personal records or secrets; log IDs only.

## 7. Database architecture principles

- **Separate D1 databases:** `core` (accounts, workspaces, billing, credits ledger, lists, audit, privacy requests), `b2b`, `local`, `creator` (later). Each stays well under D1's 10 GB per-database limit.
- **Do not finalize intelligence schemas on assumptions.** Inspect the founder's real sample files first (columns, types, completeness, relationships), then design.
- Schemas must support: multiple sources per record, flexible column mapping, enrichment, duplicate management (merge/unmerge), continuous refreshes, and per-field provenance where it matters.
- Changes go through migrations only: `migrations/core`, `migrations/b2b`, `migrations/local`, `migrations/identity` (one folder per D1 binding: `DB`, `B2B_DB`, `LOCAL_DB`, `IDENTITY_DB`). The build applies them per environment (`DATABASES` in `scripts/lib/deploy-target.mjs`; identity in every environment since C-151). Never edit a shipped migration; add a new one.
- **Table rebuilds** (SQLite can't alter a CHECK): `DROP TABLE` on a table other rows reference fails once those rows exist, even with `defer_foreign_keys`. Rebuild the referencing tables too (new child pointing at the new parent, drop child, drop parent, rename both), and test the upgrade **with data** on real D1 (`src/lib/backups/upgrade.d1.test.ts`). Empty-database tests don't catch this.
- Timestamps are ISO-8601 UTC. Convert to `Asia/Dubai` only in the UI.
- Multi-tenancy: every customer-owned row carries `workspace_id`; access is checked in code (D1 has no row-level security).
- Money is stored as integer minor units plus a currency code.

## 8. Data management requirements

Detail: [`docs/data/data-platform.md`](docs/data/data-platform.md) · registry: [`docs/data/data-sources.md`](docs/data/data-sources.md)

1. Every source is registered **before** import: name, owner, collection method, date, licence/usage permission, refresh cadence.
2. Raw files are stored unchanged in R2. Imports are repeatable from raw.
3. Pipeline: raw → staging → normalized → deduplicated → published.
4. **Only publish records with appropriate data-usage permission.** Unpublished records are never searchable or exportable.
5. Suppression (opt-out / removal) is applied on every import, search and export. A removed person never reappears.
6. Data quality is measured, not claimed: completeness, verification status and last-verified date per record.

### UAE domain knowledge (read before touching data code)
- **7 emirates:** Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah, Fujairah. Store each as an enum.
- **Jurisdiction:** `mainland` | `free_zone` | `offshore`, a first-class field. Keep the free zone master list in reference data with an emirate column, never hardcoded.
- **Trade licence numbers:** format varies by authority, so store the string plus `issuing_authority`. **TRN:** 15 digits.
- **Phones:** E.164 `+971…`; mobile prefixes 50/52/54/55/56/58; landline codes 2, 3, 4, 6, 7, 9. Use `libphonenumber`.
- **Names:** Arabic/English variants and many transliterations (Mohammed/Muhammad/Mohamed). Match with normalization plus fuzzy logic, never exact equality. Strip legal suffixes (LLC, L.L.C, FZE, FZ-LLC, FZCO, DMCC, Est., PJSC, PSC…) for matching only.
- **Week:** Monday to Friday. **Timezone:** `Asia/Dubai` (UTC+4, no DST). **Currency:** AED.

## 9. Search architecture principles

Detail: [`docs/architecture/search.md`](docs/architecture/search.md)

- Search is an **independent service layer** (`SearchService` interface). The app never queries intelligence tables directly for search, so D1 can later be swapped for PostgreSQL (via Hyperdrive) or a dedicated search engine without rebuilding the app.
- Must support: multi-select filters, include/exclude, ranges, full-text, pagination (cursor-based), sorting and **filter counts**.
- **Counts must be correct for the combination of filters the user selected.** Precomputed counts may only be shown where they exactly match the active filter set; otherwise compute live, or show an explicitly approximate count that is labelled as such.
- Final performance decisions require **benchmarks on the real dataset**. No assumed numbers.

## 10. Payment and billing architecture

Detail: [`docs/billing/payments.md`](docs/billing/payments.md)

- A **provider-independent billing core**: plans, prices, subscriptions, invoices/receipts, and a **double-entry-style credits ledger**, all owned by UAEGTM. Providers are adapters.
- Admins can switch the default provider for **new** purchases without code changes. Existing subscriptions stay on their original provider unless migrated through a defined process.
- Idempotency everywhere: webhook events are processed exactly once (stored by provider event ID), and credits are never granted twice.
- Model the differences between a payment processor (Stripe) and a Merchant of Record (e.g. Dodo Payments), covering tax, invoices and refunds.
- Verify each provider's **official API docs** before implementing it.
- **Test mode only** until the founder explicitly approves going live.
- Confirmed providers: **Stripe** and **Dodo Payments**; the architecture stays modular for more. **Lemon Squeezy is excluded:** its CEO announced on 2026-11-16 that it closed new sign-ups and stops processing payments on 2027-03-31.

## 11. Security and privacy requirements

Detail: [`docs/security/security-privacy.md`](docs/security/security-privacy.md)

- Least privilege; role-based access (workspace owner/admin/member; platform admin separate).
- Rate limiting, export limits, audit logs of every reveal/export. **Never insert fake or altered records into customer exports** (founder, 2026-12-14); detect redistribution with export IDs, server-side metadata (record identifiers, never values), per-export tie order, download history and activity monitoring instead. No stored export files and no content fingerprints (C-56).
- Turnstile on every public form.
- Personal contact data is masked until unlocked; unlocks cost credits and are logged.
- Privacy/removal request flow, end-to-end, with a suppression list.
- UAE PDPL (Federal Decree-Law 45/2021), plus the DIFC and ADGM regimes, and GDPR where applicable. Build as if fully enforced.
- Payment provider credentials and webhook secrets are stored server-side only, never returned to the browser.

## 12. Testing and deployment rules

Runbook: [`docs/operations/deployment.md`](docs/operations/deployment.md)

- Flow: work → `staging` branch (verify on staging) → fast-forward `main` (production). Deploys happen **only** through Cloudflare Workers Builds; GitHub Actions runs checks and **never deploys**.
- `npm run build` = `scripts/build.mjs`: **build guard** (refuses unsafe branch/target combinations) → `npm run check` (lint, `next typegen && tsc`, Vitest) → OpenNext build → D1 migrations **for that environment only** (production logs a Time Travel bookmark first). Any failure means no deploy.
- **Never** point `build` at plain `next build`. Never turn on Previews for the production Worker. `npm run deploy`/`upload` are disabled on purpose.
- Backups & rollback: [`docs/operations/backup-and-rollback.md`](docs/operations/backup-and-rollback.md). Emergency dashboard rollback is the only allowed manual production action.
- **Never use Retry** on a failed Cloudflare build, and never do manual dashboard/Wrangler deploys to fix things: both can put stale code live. Push a new commit.
- Before every push: `npm run check` and `npm run build:cf`.
- Every feature ships with tests for its domain logic. Billing, credits, permissions, suppression and import logic require tests.
- Verify after deploy: public `/api/health` build stamp (`build.commit` must match the pushed commit), plus the changed feature. Detailed checks: Admin → System health. Report what was verified, not what is assumed.
- Tests live next to the code (`*.test.ts`) or in `scripts/**/*.test.mjs`; run with `npm test`.
- Browser end-to-end tests: `e2e/` (Playwright), run with `npm run e2e` after `npm run build:cf`. Local Worker, fresh local DBs, throwaway secrets, **synthetic fixtures only** (never founder data). Runs in CI.
- Every response carries security headers (`src/lib/security-headers.ts`, applied in `worker.ts`).

## 13. Development workflow

1. Read this file and the relevant `docs/`.
2. For non-trivial work: state the plan, the risks and any disagreement; get approval.
3. Work in small, reviewable commits.
4. Update `docs/roadmap.md` (progress tracker) and the decision register as work lands.
5. The founder prefers **one step at a time** for anything they must do in a dashboard. Give one clear step, then wait.

## 14. Development phases

Tracked in [`docs/roadmap.md`](docs/roadmap.md): **0 Foundation → 1 Environments & data platform → 2 Core platform → 3 Intelligence MVP → 4 Commercial launch → 5 Creator Intelligence → 6 Scale.**

## 15. Documentation standards

- `docs/` is organized by area (see `docs/README.md`). Keep docs short, factual and current. Delete what's wrong rather than leave it.
- Every doc states its **status**: Confirmed, Proposed or Draft.
- External facts (limits, prices, API behavior) carry a source link and the date checked.

## 16. Architectural decision-making rules

- All decisions live in [`docs/decisions/register.md`](docs/decisions/register.md), split into **Confirmed**, **Proposed** and **Open**.
- Only the founder can move a decision to Confirmed. Claude proposes, with options, trade-offs and a recommendation.
- Significant decisions get a short ADR (`docs/decisions/ADR-NNNN-title.md`, template in `docs/decisions/README.md`).
- Reversing a Confirmed decision requires a new entry that explains why.
