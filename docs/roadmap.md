# Roadmap & progress tracker

**Tracks (C-61):** progress is reported separately for (1) **backend** (the phases below), (2) **marketing website** (W1), (3) **customer application frontend** (W2) and (4) **admin dashboard frontend** (W3), with W0 as their shared foundation. A backend phase being complete never means the product or its frontend is complete.

Last updated: 2026-12-17 · Legend: ✅ done · 🟡 in progress · ⬜ not started · ⏸ blocked

## Phase 0: Foundation
| # | Item | Status | Notes |
|---|---|---|---|
| 0.1 | Domain on Cloudflare DNS (moved from Hostinger) | ✅ | `uaegtm.com`, `www` |
| 0.2 | Next.js 16 + OpenNext on Workers; deploy on push to `main` | ✅ | Workers Builds |
| 0.3 | Bindings: D1, KV, R2 (EU), Queues + DLQ (EU), Turnstile, Resend | ✅ | Verified via `/api/health`, 2026-12-12 |
| 0.4 | CLAUDE.md, docs structure, decision register, roadmap | ✅ | This change |
| 0.5 | Audit of the existing implementation | ✅ | [current-state.md](architecture/current-state.md) |

## Phase 1A: Environments & safety ✅ (2026-12-12) · Phase 1B: Data platform & admin (next)
| # | Item | Status | Notes |
|---|---|---|---|
| 1.1 | Staging Worker + staging D1/KV/R2/Queues (EU); dev resources for Previews | ✅ | C-19; staging deep health all ok |
| 1.2 | Environment-scoped migrations + build guard | ✅ | C-20; 10 guard tests |
| 1.3 | Lock down `/api/health`; fix landing-page claims | ✅ | C-21 |
| 1.4 | Vitest + lint + typecheck gate every build; GitHub Actions CI (checks only) | ✅ | 30 tests |
| 1.4a | Backup & rollback runbook; secrets/bindings review | ✅ | docs/operations |
| 1.4b | Verify a development Preview end-to-end | ✅ | `dev-smoke` preview: env=development, dev D1/KV/R2/Queue, all checks ok |
| 1.4c | Upgrade to Workers Paid | ⬜ | Before full data import (C-23) |
| 1.5 | Review founder's sample files → data profile report | ✅ | [profile](data/sample-profile-2026-12-12.md) |
| 1.6 | Source registry with a per-source publish-permission flag (blocks publishing until set) | ⬜ | C-22 |
| 1.7 | Schema design (core, b2b, local) from real samples → ADR | ⬜ | After 1.5 |
| 1.8 | Import pipeline v1 (raw → staging → normalized) on **staging** | ⬜ | |
| 1.9 | Dedup / entity resolution v1 | ⬜ | |
| 1.10 | Search service layer + benchmark on the real dataset (staging) | ⬜ | C-07 |

## Phase 1B: Data platform & admin (in progress)
| # | Milestone | Status | Notes |
|---|---|---|---|
| 1B.1 | Dev preview verification, admin authentication, admin application foundation | ✅ | Staging (Access) and production (password + authenticator, C-29) both verified by the founder 2026-12-12, incl. System health checks |
| 1B.2 | Core data-operations schema, data sources, import job architecture | ✅ | Verified on staging (founder) and production (build `be5654b`, migration 0002 applied, admin secrets survived deploy). Admin: Data sources, Background jobs, Audit logs, Geographic management |
| 1B.3 | File uploads, file analysis, column mapping | ✅ | Verified on staging by the founder (mapping saved); promoted to production (`7ef9528`) |
| 1B.4 | Profiling, validation, preview, async import processing | ✅ | C-32, ADR-0003. Staging import verified by the founder (error report); Records view + audited CSV export. **In production 2026-12-13** (`ee48778`, `/api/health` checked) |
| 1B.5 | Import reports, backup management, security review, automated testing | 🟡 | **In production 2026-12-13** (`ee48778`). Verified on staging: backups of all 3 DBs succeeded; restore drill passed (local DB). Open: first production backup, production drill DB + drill. [Security review](security/review-2026-12-13.md): roll `CF_API_TOKEN` and Turnstile secret before launch. Browser e2e tests in CI |

## Phase 2: Core platform (in progress, started 2026-12-13)
Admin panel and admin audit log already exist (1B) and are extended, not rebuilt.
| # | Milestone | Status | Notes |
|---|---|---|---|
| 2.1 | Design system v1: tokens, type, buttons, forms, tables, states; English UI, logical CSS | 🟡 | Built on staging: `src/components/ui`, admin moved onto it, reference page, contrast tests, axe accessibility checks in e2e. Logo C-37 (Hoist Monogram) approved 2026-12-13; custom lowercase wordmark C-42 approved on staging by the founder 2026-12-13: full SVG/PNG asset set in `public/brand`, in admin, admin sign-in, homepage, favicon/app icons, Open Graph |
| 2.2 | Customer sign-up / sign-in: email magic link + Google, Turnstile, sessions, sign out everywhere | ✅ | C-38, ADR-0005. Built on staging: `/sign-in`, `/app`, `/app/account`; 18 unit + 3 browser tests. Magic-link sign-in verified on staging by the founder 2026-12-13. Launch controls (C-39) + linking policy (C-40) built and tested (unit + browser, incl. direct-API bypass, mobile, accessibility). **Verified on staging by the founder 2026-12-13 with real Google and email:** Google registration (new account from Google), account linking magic link → Google on one Gmail address (same account, no duplicate), sessions and sign-out. Other linking direction, unverified-email refusal, launch-control bypass, isolation, mobile and accessibility covered by automated tests. **In production 2026-12-13 (`9f1d45c`) with customer sign-in closed** (Launch controls pre-launch; `/sign-in` shows closed). Follow-up: fill an empty name from Google on linking |
| 2.3 | Workspaces and roles (owner / admin / member), email invites, `workspace_id` on customer rows | 🟡 | C-41, ADR-0006. Built, on staging for review: onboarding (`/onboarding`), invitations (`/invite/[token]`, workspace + private-beta, single-use, 7 days, address-bound, rate-limited), sidebar switcher, `/app/workspaces/new`, `/app/settings`, `/app/settings/team`; one authorization layer (`src/lib/workspaces/authz.ts`); last-owner rule in DB triggers; Admin → Customers, Workspaces (suspend/reactivate, notes, activity), technical limits, beta invitations on Launch controls. Unit tests incl. cross-workspace isolation and concurrency, 5 browser tests incl. direct-API isolation, suspension, mobile and accessibility. **Verified on staging by the founder 2026-12-13** (workspace flow). Awaiting production approval |
| 2.4 | Credits ledger (double-entry, idempotent, no negative balances) + admin adjustments with reason | ✅ | C-43, [ADR-0007](decisions/ADR-0007-credits-ledger.md). Built, on staging for review: credit service (`src/lib/credits/`), migration 0009, 15-minute sweep cron, admin Credit management (balances, workspace page, transactions, versioned prices, reserved, failures, reconciliation, promotions, trials, allocation rules), customer balance + Credits & usage page. 28 unit tests + 9 tests on the real D1 engine (`npm run test:d1`, in CI) + 4 browser tests. **Verified on staging by the founder 2026-12-14** (admin grant → 200 credits shown in the customer sidebar of workspace LeadsMunch). **In production 2026-12-14 (`497607a`)**, customer sign-in still closed. Follow-up the same day (**in production as `768fe1d`**, 2026-12-14): member monthly limits enforced by the database (0010, regression tests on SQLite + real D1) and a Pre-launch safeguards panel in Admin → System health (migrations, sign-in closed, cleanup schedule last run, prices disabled test values, trials off, reconciliation). Nothing spends credits until Phase 3; prices are disabled test values; trials off. Production customer sign-in stays closed |
| 2.5 | Billing core + one provider adapter, **test mode only** | ⬜ | Needs P-02 and **O-03 pricing** to finish |
| 2.6 | Privacy / removal requests: public form, email verification, admin review, suppression everywhere, audit trail | 🟡 | Plan [ADR-0008](decisions/ADR-0008-privacy-and-suppression.md) (P-13). **2.6a in production 2026-12-14 (`5bd9086`)** with the founder's safeguards (reconcile-before-read, fail closed, acknowledge only when durable in DB + R2; ADR-0008 §8.1) and General settings (contact email). L4/L6/L7/L10 approved (C-45). Next: 2.6b–f ([scope](product/phase-3-architecture.md#11a-phase-26-remaining-sub-phases-practical-scope)). Open: L1, L3 (launch blockers) |

### Later credit work (from C-43, not in 2.4)
- Owner screens for per-member spending on/off and monthly limits (the service already enforces them), low-balance notifications, limits on expensive bulk operations.
- Customer cost-preview UI for bulk unlocks and the reveal/export endpoints (Phase 3, using `quoteUnlock`/`confirmUnlock`).
- Record availability check for unlocks (deleted, suppressed, restricted) once the intelligence schemas exist (Phase 3).
- Billing calls `grant()` for subscriptions (monthly allocations for annual plans) and purchases; chargebacks from provider webhooks (2.5).

## Phase 3: Intelligence MVP

Architecture based on the real UAE Fitness Centers file: [phase-3-architecture.md](product/phase-3-architecture.md) (approved in principle with P3-D1–D8, C-47).

| Step | Scope | Status | Notes |
|---|---|---|---|
| 3.0 | Geography reference, taxonomy + source-term mappings, field classes, dataset checks + review queue, Data management admin (overview, profiling, review, taxonomy, geography, field-mapping details) | ✅ | Accepted 2026-12-14 (C-48), subject to the geographic files and manual review items |
| 3.1 | Identity DB, normalised local schema, normalise/match/publish pipeline, provenance, retention | ✅ staging (2026-12-15) | Identity + dev identity DBs bound; schemas identity 0001–0003, local 0002–0004, core 0015–0016; rule set v1; encryption + de-duplication keys; Normalise workflow; Duplicates & branches review with undo; Local businesses records with field history and corrections; privacy sweep, retention, reconciliation (nightly + on demand); publication readiness + Publish (blocked: synthetic data, L3, C-09); C-49 real/synthetic guard; synthetic 83-column dataset. Report: [phase-3.1-report.md](product/phase-3.1-report.md) | Real data not normalised (C-49). Production unchanged on `5bd9086` |
People, Companies and Local Business search with advanced filters and counts; profiles; saved lists; contact unlocking; CSV export; Data Import Center UI; data quality and verification management; email verification provider; Opportunity Finder v1.

### Phase 3.2: search, capacity, storage (done 2026-12-16)
Bounded D1 search with precomputed and labelled counts, protections and strict shared rate limits (ADR-0010), Worker placed next to its data, keyword index in name order; storage 16.3 → 2.85 KB per local business and 48.7 → 43.4 writes per business (ADR-0009 §10); monthly backups (C-52). Verified on staging (100 users, 0 errors; 20/60 rate-limited). Report: [phase-3.2-benchmark-report.md](product/phase-3.2-benchmark-report.md). Benchmark databases deleted; D1 total ≈ 3.6 MB. Production unchanged (search, identity and rate limits reach production with Phase 3 after approval).

### Phase 3.3: B2B pipeline, throughput, profiles and lists ✅ (approved complete 2026-12-16, C-55)
1. ✅ B2B sample profiling (in memory, aggregates only) → 2. ✅ schema approved (C-54) → 3. ✅ B2B normaliser on synthetic data (matching, contact kinds, employment history, recycled emails; staging-only, real data refused until L3) → 4. ✅ throughput on the local D1 engine: Local Business 17 → 319 records/s, B2B 319 records/s; writes 23.1 per business, 17.4 per B2B contact; **staging: 10,000 B2B rows in ≈ 1 minute (≈ 150–200 records/s)** → 5. ✅ storage and cost projections ([report](product/phase-3.3-b2b-pipeline-report.md)) → 6a. ✅ B2B publish (staging preview for synthetic data) + People and Companies search (bounded, counts labelled) on `/app/people` and `/app/companies` (staging: 10,000 synthetic people / 7,692 companies published as preview and tried by the founder, 2026-12-16) → 6b. ✅ contact, company and local business profiles (contact details shown only as "on file · locked"; derived values labelled; earlier roles with observation dates; other people at the company) → 6c. ✅ saved items and lists: a private "Saved" list per person and kind, private or workspace lists, bulk add from People/Companies results, add from any profile; workspace access checked on the server; limits enforced by the database (10,000 records per list, 200 lists per workspace); items are references, so removed or suppressed records show as unavailable. Browser test `e2e/b2b.spec.ts` covers import → normalise → preview publish → search → profiles → save → lists. Reveals and exports stay off until L3.

### Phase 3.4: reveals and exports behind the launch gates + B2B data integrity (complete, C-58)
[Proposal and final design](product/phase-3.4-proposal.md) §9. Staging only; production locked in code (`PRODUCTION_ACTIVATION_APPROVED = false`).
- [x] B2B nightly consistency checks (reconcile, privacy sweep, retention) and batch withdrawal with reason, audit-logged
- [x] Server-side masking; single and bulk reveals per contact point through the credit ledger (quote, price-change refusal, suppression recheck, idempotent, workspace-only); profile and search-selection controls
- [x] Admin → Reveals & exports: switches, limits, usage counts, settings history (audit-logged)
- [x] Tests: unit (masking, switches, production lock, credits, suppression, real-data refusal), D1 engine (double-click concurrency, cross-workspace isolation, 0019 upgrade with data)
- [x] Streamed CSV exports (C-57 settlement): list or selection, preview and quote, atomic charge + unlocks + export row, batches of 250 with suppression per batch, leases, free re-downloads for 7 days, id lists deleted after 7 days, Exports page, admin monitoring
- [x] Performance at 100/1k/5k/10k on the real D1 engine ([§9.7](product/phase-3.4-proposal.md)); browser tests for reveals and exports
- [x] Founder's staging verification (2026-12-16): reveal, profile value, export, download, free re-download ([report](product/phase-3.4-report.md))
- [x] Founder's approval of Phase 3.4 as complete (2026-12-16, C-58). Production unchanged: reveals and exports locked in code; real data refused until L3

### Post-launch improvements (recorded 2026-12-16, C-51)
- Faster combined-filter and keyword counts (measured 662–865 ms server p95 at 1M; results never wait for them). Must stay bounded, labelled and rate limited meanwhile.
- Cold starts beyond the straightforward reductions, if real customer usage shows a need.
- Technology and keyword filters for B2B companies (data already stored structured, C-54).
- Precomputed counts for People and Companies (exact facet counts at 100k+ records; until then labelled "N+").

## Phase 4: Commercial launch
**4.1 Billing and payments (test mode, staging only):** scope C-61, C-62, C-64 ([proposal](product/phase-4-proposal.md), [checklist](product/phase-4.1-checklist.md)). Backend completion here is backend only: it is not product or frontend completion. Production has no billing code.

| | Backend (4.1) | Status |
|---|---|---|
| 4.1a | Billing core (orders, webhooks, verification, reconciliation incl. missed refunds/disputes, review queue, decisions trail, partial take-back) | ✅ staging (C-62) |
| 4.1b | Stripe adapter (one-time AED test packs) | ✅ staging, test mode ([report](product/phase-4.1b-report.md)) |
| 4.1e | Hardening and verification of the 10 Stripe points; defect D-1 fixed | ✅ staging ([verification](product/phase-4.1-stripe-verification.md)) |
| 4.1c | Dodo adapter | ⏸ deferred by founder (C-64); architecture ready ([spec](billing/dodo-adapter-spec.md)) |
| 4.1f | Order-status and purchase-history read endpoints for the billing screens | ⬜ with 4.1d ([requirements](product/billing-frontend-requirements.md) §5) |

| | Frontend | Status |
|---|---|---|
| W0 | Shared design foundation (extends design system v1) | ✅ approved by the founder 2026-12-17 (C-65), staging `52b5d69` ([report](frontend/w0-implementation-report.md)) |
| W2 | Customer application frontend on W0 | ✅ complete on staging (C-66): W2.0 ✅ W2.1 ✅ W2.2 ✅ W2.3 ✅ W2.4 ✅ W2.5 ✅ W2.6 ✅ W2.7 ✅ W2.8 ✅ W2.9 ✅ W2.10 ✅: all phases on staging, awaiting founder review ([progress](frontend/w2-progress.md), [plan](frontend/w2-customer-app-plan.md)) |
| W3 | Admin dashboard on W0 | ✅ complete on staging (C-67): W3.0–W3.8 all on staging, awaiting founder review ([progress](frontend/w3-progress.md), [plan](frontend/w3-admin-plan.md)) |
| W4 | Customer app redesign | ✅ complete on staging (C-69): W4.0–W4.6, awaiting founder review ([progress](frontend/w4-progress.md), [handoff](frontend/w4-implementation-handoff.md)); saved searches proposed separately ([proposal](product/saved-searches-proposal.md)) |
| Habibi | AI search copilot on Home (C-70) | ✅ built on staging: OpenAI/Gemini admin integration (encrypted keys), natural language → existing People/Company/Local filters, multi-turn, Home redesign; needs `AI_CONFIG_KEY_1` + a provider key on staging to switch on ([filters](product/habibi-filters.md)) |
| B1 | Review, UI prototypes, audit | ✅ proposals on staging; UI direction awaiting founder approval of previews ([UI](frontend/b1-ui-redesign-proposal.md), [audit](security/production-readiness-audit-2026-12-18.md)) |
| B2 | Search backend (C-71) | ✅ on staging: saved searches, record status (lists + unlocked), sorting (name both ways; bounded ≤ 5,000), job titles any-of, People company headcount, business-email flag, extra fields; migrations core/0023–0024, b2b/0005. UI waits for the redesign approval ([proposal §12–14](product/b2-search-capabilities-proposal.md)) |
| Home v2 | Concept Home dashboard (C-72) | ✅ on staging: hero with Habibi mascot, search-type toggle, recent activity from recorded workspace events only, 6 curated "Suggested searches" (no search tracking), quick links, gateway banner, credits pill + account in the top bar; sidebar unchanged. Other screens (B3) still to follow |
| Lists v2 | Lists page redesign + new hero, sidebar and header (C-74) | ✅ on staging: approved previews implemented; existing list actions and permissions unchanged |
| Search v2 | People, Companies, Local businesses redesign (C-75) | ✅ on staging: toolbar with saved searches, Habibi, save, sort, columns; new People filters (titles, headcount, business email); list tags and revealed state on rows; page size and Page N of M. B2 search features now in the UI |
| 4.1d | Customer billing (credits page, packs, payment states, purchase history); admin Billing section | Admin Billing section ✅ in W3.6; customer billing screens ⏸ not authorised ([requirements](product/billing-frontend-requirements.md)) |

**Blocked on founder decisions** ([launch readiness](security/phase-4-launch-readiness.md) §5):
- prices O-03, AED-only vs Adaptive Pricing, the live Stripe account, VAT, terms and refund policy, who can buy;
- admin identity, secret rotation, go-live approvals.

Later in Phase 4: subscriptions (after O-03, deferred); pricing page (W1); transactional emails; load and security review; explicit go-live approval for payments.

### Launch checklist: customer sign-in in production (from Phase 2.2)
Google project `UAEGTM Production` and its sign-in screen exist (2026-12-13, separate from staging as Google requires). Still to do, in order:
- [ ] Homepage that describes the product (not only a sign-in page), linking the privacy policy
- [ ] Privacy policy and terms of service pages on uaegtm.com (wording from the founder or a lawyer; must cover Google user data)
- [ ] Verify uaegtm.com in Google Search Console
- [ ] Google OAuth client `UAEGTM production` (origin `https://uaegtm.com`, redirect `https://uaegtm.com/api/auth/callback/google`)
- [ ] Production Worker secrets: `BETTER_AUTH_SECRET` (new, not staging's), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (type Secret)
- [ ] Submit brand verification (2-3 business days), then publish the Google app
- [ ] Private beta test on uaegtm.com: Launch controls → Private beta with only founder addresses on the access list
- [ ] Rotate `CF_API_TOKEN` and the Turnstile secret (security review O1/O2)
- [ ] Open sign-in in Launch controls when approved

## Frontend workstreams (separate from the phases and from backend completion)
The current screens are working interfaces for building and testing; the finished product needs its own design and build. Each workstream gets its own proposal and is tracked separately from backend completion: a phase can be backend-complete while its screens wait for the frontend workstream. Features built in the phases (search, profiles, lists, reveals, exports, credits, billing) keep their logic in `src/lib/**` and use the shared components, so these workstreams restyle and reorganise them without changing business logic.
- **W0 Frontend foundation** (proposal in preparation, C-61; no implementation before approval): design direction, tokens, layout system and base components shared by W1–W3; starting point possibly design system v1 (awaiting founder review). Required before the billing UI (4.1d).
- **W1 Marketing website** (`uaegtm.com`): product pages, pricing, about, legal pages (privacy, terms), sign-up entry, SEO. Needed before launch (also for the Google sign-in verification in the launch checklist).
- **W2 Customer application frontend:** app shell and navigation, dashboard, onboarding, search and profile experiences, lists, reveals and exports, credits and billing, settings and team, on the final design system.
- **W3 Admin frontend:** admin shell and navigation, the operational screens (data management, imports, privacy, credits, billing, health) on the same design system.
- Design system v1 (Phase 2.1) awaits your review; W1–W3 start from it.

## Phase 5: Creator Intelligence
Data source decision (O-06), schema, discovery UI.

## Phase 6: Scale
Search engine migration if benchmarks require it; Opportunity Finder advanced signals; CRM integrations; Arabic UI.

## Change log

- 2026-12-25: SEO command centre (C-142) on staging: metadata overrides at the edge, redirects, robots.txt, audits on the queue, Search Console connection, keywords, links, structured data, content and reports.
- 2026-12-25: Blog and CMS (C-141) on staging: public /blog with topics, search, articles, sitemap and feed; Admin → Content → Blog with editor, autosave, previews, scheduling, revisions, SEO checks, media, authors and redirects.
- 2026-12-25: System emails (C-140) on staging: one registry, branded design, sending service with dedupe and retries, Admin → Communications → System emails.
- 2026-12-25: Legal and trust pages (C-138) and the Gateway app icon / favicon (C-139) on staging.
- 2026-12-26: Stripe keys in Admin → Billing (C-147) and the internal data-source compliance audit. Staging.
- 2026-12-27: Real data unrestricted by the founder (C-148): real normalise/publish, reveals and exports allowed; production reveals/exports follow their admin switches (start off). Production identity database still to be created. Staging.
- 2026-12-28: Admin redesign (C-149) stages 1–2 on staging: design language, sidebar and top bar, dashboard command centre with activity charts, General settings centre.
- 2026-12-28: Onboarding redesign and Terms/Privacy acceptance (C-152) on staging: full-width five-step setup with an olive step rail, sign-up panel rebuilt around the seven emirates, required Terms and Privacy Policy checkbox, acceptances recorded in `terms_acceptances` (core/0050).
- 2026-12-29: First real B2B data (150,775 people, 35,579 companies) imported, normalised and published on staging; import fixes C-153 (garbled text repair, placeholders, index-range reconciliation, background B2B publishing).
- 2027-01-01: Source read (C-164): every original column for exports, the files' own categories (about 3,900 terms), email-type filter; people/companies show city, revenue, technologies and people-with-email counts.
- 2027-01-01: Fifth and sixth (last) batches of local business files loaded (batch 5: 28,887 new; batch 6: 6,587 new; 167,039 published). Full exports (email + phone ticked by default, every field; local business exports with contacts), Keywords filter and custom categories in Local Business and Opportunity Finder (C-163).
- 2026-12-31: Third and fourth batches of local business files loaded (third: 19,601 new businesses, 106,100 published). Worker per-run call limit raised (C-162) after maintenance hit the 10,000-call default.
- 2026-12-31: Second 10 local business files in production (69,428 rows; 43,991 new businesses, 86,499 published in total). Local reconciliation made sliced (C-161) before the next, larger batches.
- 2026-12-30: First 10 local business files in production: 49,258 rows imported, 42,508 businesses normalised (5,333 joined an existing business by Google place, 1,414 outside the UAE skipped). Privacy sweep made sliced (C-159) so publishing can pass its checks at this size.
- 2026-12-30: Local business loading safeguards: non-UAE records skipped (C-157); placeholder/test/junk emails left out (C-158). Mapping template "Local businesses (83 columns)" on staging; Acupuncture (182) test run on staging: 149 businesses, 33 non-UAE skipped.
- 2026-12-30: Storage freed (founder): benchmark databases deleted (1.62 GB); staging B2B and identity databases replaced with empty `uaegtm-staging-b2b-v2` / `uaegtm-staging-identity-v2` (EU), removing staging's copy of the People & Companies data (0.94 GB). Production unchanged.
- 2026-12-29: Exact search counts (C-156): People and Companies totals with no filter or one filter are exact and instant, from running totals kept by the database.
- 2026-12-29: Export a chosen number of records (C-155); Habibi Gemini fix (response format enum).
- 2026-12-29: Styled Excel exports (C-154): every export downloads as CSV or as a branded Excel workbook (header, filters, frozen row, widths), chosen per download.
- 2026-12-28: Admin redesign (C-149) stages 3–5 on staging: column chooser on list tables, review queue by issue type with reviewer, Import center totals and row columns, data source summary, workspace credit breakdown, filter toolbars.
- 2026-12-28: Admin redesign (C-149) stage 6 on staging: credits across all workspaces (spendable by origin, reserved, used, expired), billing activity chart, stat-card rows as one band on every admin page.
- 2026-12-28: Admin redesign (C-149) released to production at the founder's request (`b1cdae5`, health stamp verified).
- 2026-12-26: `/how-it-works` page (C-146). Staging.
- 2026-12-26: How UAEGTM works redesigned (C-145): four stages on real app screens. Staging.
- 2026-12-26: Press & Media Kit (C-144): public `/press` and Admin → Marketing → Press & Media Kit with workflow, uploads, facts, product areas, results and the ZIP package. Staging.
- 2026-12-26: Gateway is the site-wide symbol (C-143): every lockup, `<Logo>`/`<LogoSymbol>`, emails and the stacked lockup; old single-arch symbol retired. Staging.
- 2026-12-26: Comparison pages (C-136) released to production; emirate pages rebuilt in the product pages' theme (C-137).
- 2026-12-25: Competitor comparison pages (C-136) on staging: Lusha, Apollo, Cognism, Adapt and GulfLeads, with a dated, sourced research file and live UAEGTM pricing.
- 2026-12-25: Help Center (C-133) on staging: public pages, search, votes, admin CMS, FAQ replaced, in-app help merged; all 80 starter articles (core/0040-0043, generated from content/help). Habibi research redesigned. MCP and Google Sheets approved for production behind their admin switches (C-134).
- 2026-12-21: Restore-drill cleanup fix (release audit H-2): drill database emptied triggers/views first, tables children-first; drills check references (foreign_key_check). Staging backup token rotated to `uaegtm-staging-backup` (founder pasted the value).
- 2026-12-21: Repeat restore drills of the same backup fixed (release audit H-3): Cloudflare's already-uploaded import file is used only when Cloudflare confirms the import started.
- 2026-12-21: Drill database emptied incrementally (release audit H-4): bounded chunks per call, resumable after interruption.
- 2026-12-21: Drill cleanup size-aware and paced within D1's 10 s window, with overload backoff (release audit H-5).
- 2026-12-22: Homepage v3 (C-100) on staging: pipecorn.com-style structure in cream, olive, black and sage; Outfit; five-step timeline with product cards; Opportunity Finder feature card; industry × emirate picker; olive pricing card. Replaces v2.
- 2026-12-23: Company, Local Business and Decision-Maker pages use the B2B hero layout (C-113), on staging.
- 2026-12-23: Mega menu (five columns + Habibi banner) and the /industries, /professionals and /uae index pages (C-114), on staging.
- 2026-12-23: All 12 industry pages redesigned (C-115), on staging.
- 2026-12-24: Resources mega panel and menu spacing (C-116), on staging.
- 2026-12-24: Industry pages use one centred hero (C-117), on staging.
- 2026-12-24: Industry page FAQs (10 each), homepage-style How it works and related industry cards (C-118), on staging.
- 2026-12-24: Professional pages redesigned like the industry pages, and menu list columns tidied (C-119), on staging.
- 2026-12-24: Opportunity Finder marketing page at /opportunity-finder (C-120), on staging.
- 2026-12-24: Detailed masked samples (eight people, CSV download) on every professional page (C-121), on staging.
- 2026-12-24: Opportunity Finder page redesign: product-style hero and six reworked sections (C-122), on staging.
- 2026-12-24: Tick-box filters in the People, Companies and Local business searches (C-123), on staging.
- 2026-12-24: One menu panel per item (C-124) and thin-line sections on industry and professional pages (C-125), on staging.
- 2026-12-24: Use case pages: index and twelve pages (C-126), on staging.
- 2026-12-24: Public pricing page, add-on credits at checkout (core/0036) and calendar-month expiry (C-127), on staging; staging admin values to be set next.
- 2026-12-24: Staging admin values set (packs 3,500 / 10,000 / 50,000, six add-ons on, 12-month expiry). Pricing page redesigned (C-128), on staging.
- 2026-12-23: "How UAEGTM works" shortened with button links and app-page screens (C-112), on staging. Product page refinements (C-111) released (`c870b85`).
- 2026-12-23: Product pages refined (C-111): tabbed app screenshot on the B2B hero, chip-based fields, redesigned search, sample and markets sections, pricing card removed; app filter helper lines removed. Homepage walkthrough released (`f8b847a`).
- 2026-12-23: Homepage "How UAEGTM works" rebuilt as a five-step editorial walkthrough (C-110), on staging. Product pages, highlights and heroes (C-106 to C-109) released to production on founder approval (`24f58a9`).
- 2026-12-23: Four distinct product heroes (C-109): B2B prospecting, company research, local by area, people-first.
- 2026-12-23: Product page heroes rebuilt as product previews (C-108): each of the four pages shows its own part of the real search screen.
- 2026-12-23: Company, local business and decision-maker pages rebuilt in the same homepage style (C-107), each with its own copy, demo, sample CSV and FAQs.
- 2026-12-23: B2B page reworked in the homepage style (C-107): eight sections, homepage FAQ cards on every landing page, every highlight Olive Forest. Released C-106 version first on founder approval.
- 2026-12-23: Full-funnel landing pages step 1 (C-106) on staging: `/uae-b2b-database` rebuilt as 16 sections (fields by availability, step-through search, sample CSV, use cases, pricing as information, comparison). Next: founder review, then roll out to the other product pages.
- 2026-12-23: Landing pages phases 4-5 (C-105): seven emirate pages, navigation and internal linking finished, full website QA on desktop and phone. Released with phases 1-3 on founder approval.
- 2026-12-23: Landing pages phases 2-3 (C-105) on staging: 12 industry and 15 professional pages, menus and footer linking to them, all in sitemap.xml. Next: the seven emirate pages, then navigation/SEO QA.
- 2026-12-23: Landing pages phase 1 (C-105) on staging: four core product pages on a shared template, shared site frame, site map driving navigation and sitemap.xml. Next: industries, professionals, emirates, navigation QA.
- 2026-12-23: Released to production (`d9de9c1`, founder approval): typed People filters, homepage v3 with the approved palette, Arch logo, animated hero route, content inventory, new log in and sign up. Premium sign-up refinement (C-104) on staging.
- 2026-12-22: Brand voice and content inventory for 25 pages (C-103); animated "route to a buyer" hero; log in and new sign-up page in the website look. Staging only.
- 2026-12-22: Approved brand palette (C-102) on the website; new logo (Arch symbol, original wordmark letters recoloured) in all versions; hero headline "The UAE is your market. Let's find your buyers.", wavy Olive Forest highlights, Marhaba card, UAE skyline and creek scene. Staging only.
- 2026-12-22: People search typed filters (C-101): Industry, Location and new Technologies are typed keywords matched exactly; employer technologies in `search_people.tech` (b2b 0006). Homepage v3 amended: hero stage rebuilt, emirates rail, scroll-drawn How it works line, detailed steps, no "ready-made" wording. Staging only.
- 2026-12-22: Homepage v2 (C-98, C-99) on staging (superseded): Fraunces headlines with painted highlights, warm ivory/sand/deep-green palette, tactile buttons, hero search, Habibi preview, ready-made starting searches, data preview, industry × emirate picker, included/not included, one-time pricing.
- 2026-12-22: Public homepage v1 (C-97) on staging: full marketing page (hero with product preview, three product showcases, sample search demo, industries, emirates, decision-makers, how it works, use cases, capabilities, pricing preview, FAQ), robots.txt and sitemap. Production after release approval. Not yet built: product, pricing, industry, location, blog and legal pages.
- 2026-12-22: Separate addresses (C-96, ADR-0011): `uaegtm.com` website, `app.uaegtm.com` customer app, `admin.uaegtm.com` admin; one Worker routed by address; staging unchanged on one address. On staging; production after release approval ([release checklist](operations/release-domains.md)).
- 2026-12-22: Backup frequency setting, daily or monthly (C-95); production defaults to daily / 14 days. Rollback of `5bd9086` on the release schema rehearsed. Release plan step 3 corrected: privacy encryption/de-duplication keys not needed for this release.
- 2026-12-20: Release audit staging → main ([release doc](operations/release-2026-12-20.md)): production-upgrade rehearsal on real D1 with data in every production table (passes); production rate limits; MCP locked to staging in code; Sheets picker membership check; record-correction field check. Release PR prepared, **not merged** (merging deploys production; waits for founder approval). Staging prices: email 1, phone 2.
- 2026-12-20: Support requests on staging (C-94, migration core/0035): customer Support page (sidebar, account menu, docs link), new request with files, conversation, resolve/reopen; Admin → Support with filters, replies, internal notes, status, priority and assignment; link-only emails; audited.
- 2026-12-20: Local business sorts on staging (C-71 bounded, up to 5,000 results): Best match (with keywords), Highest rated, Most reviews; name A–Z stays the default; exports keep name order. Phone reveal test price enabled on staging (1 credit per field, founder approval).
- 2026-12-20: Opportunity Finder redesign + local business upgrades on staging (C-93, migration local/0012): founder's page layout (whole page scrolls, toolbar with Habibi/Saved searches/Export, filters beside results); ratings and review counts stored, shown and filterable in Local business search, Opportunity Finder and Habibi (C-09 cleared by the founder); email/phone Reveal for local businesses through the existing reveal service and prices; actual website shown; local business and company profiles in the People layout. Production unchanged.
- 2026-12-20: Staging preview publishing for SYNTHETIC local business batches (as B2B already had; migration local/0011): staging/development only, recorded on the batch and audited, never production. Real data still blocked by L3/C-09. For trying Opportunity Finder with 1,000 synthetic businesses.
- 2026-12-20: Opportunity Finder v1 on staging (C-92): six opportunities including Custom, "doesn't have" filters (also in Local business search and Habibi), reasons and factual on-file counts instead of a score; saving through Lists; no reveals, exports or credits. Empty until local business data is published (L3).
- 2026-12-20: Google Sheets exports built on staging (C-91, migration core/0034 verified on real D1 with existing export history): per-member Google connection (drive.file), Sheets as an export destination with preflight before any charge, queued delivery with retry and free CSV fallback, whole-result exports (frozen at quote) for CSV and Sheets, local business exports (basic details, free), Admin → Google Sheets, new Settings → Integrations layout. Off by default; waiting for staging Google OAuth credentials. Next: Opportunity Finder (approved).
- 2026-12-20: Staging Access bypass for the MCP/OAuth machine paths applied and verified; MCP switched on in staging (values return off). Next: first real Claude and ChatGPT connections.
- 2026-12-20: MCP server on staging (C-90): OAuth 2.1 + PKCE, 16 tools, Admin → MCP, Settings → Integrations; off by default; revealed values withheld until L3. Waiting for the staging Access bypass before testing Claude and ChatGPT. Production unchanged.
- 2026-12-17: W2 plan approved (C-66). W2.0 on staging: grouped navigation with icons, shared feature states, paused-spending banner on every page, breadcrumbs.
- 2026-12-17: W0 approved (C-65). W2 customer application plan prepared for review; no implementation yet.
- 2026-12-17: W0 shared design system built on staging (Lucide icons, overlays, toasts, figures, navigation, app shell, page templates); customer app shell, credits figures and admin breadcrumbs moved onto it; full test suite green; [report](frontend/w0-implementation-report.md). Awaiting founder review; billing screens (4.1d) still wait.
- 2026-12-17: Stripe backend verified on staging (10 points); defect D-1 fixed (switching off new purchases no longer stops handling existing payments); Dodo deferred, architecture-ready spec, Dodo locked as not connected (C-64); W0 proposal and component preview; billing frontend requirements; launch-readiness review. Frontend still not built.
- 2026-12-17: 4.1b Stripe complete on staging: purchase, refund review, dispute block and review verified; hardening (audit display, 10-character reasons, return links); [report](product/phase-4.1b-report.md). Backend only; billing screens wait for W0.
- 2026-12-17: Phase 4.1b on staging (C-63): Stripe sandbox connected; first AED test purchase credited after verification; webhook Access bypass applied and checked; refund/review test in progress. Frontend: no billing UI (waits for W0).
- 2026-12-16: Phase 4 pre-start review approved with conditions (C-62); 4.1a billing backend built from the retained draft and tested locally (unit, real D1, end to end). Not committed, not deployed; Access unchanged. Frontend: no billing UI (waits for W0).
- 2026-12-16: Phase 4.1 scope confirmed (C-61): backend on staging; Access rule not applied; W0 proposal in preparation; roadmap tracked as backend + marketing + customer app + admin frontend.
- 2026-12-16: Phase 4.1 proposal v3 (C-60): billing UI built only inside the shared frontend design system (4.1d after W0); exact staging Access rule documented, not applied; awaiting final confirmation.
- 2026-12-16: Phase 4.1 proposal revised after founder review (C-59): one-time purchases first, admin-approved credit deductions, no stored payloads; frontend workstreams W1–W3 added to the roadmap.
- 2026-12-16: Phase 3.4 complete on staging (C-58): reveals, streamed exports (C-57 settlement), B2B integrity checks; production unchanged. Phase 4 proposal in preparation.
- 2026-12-13: Phase 2.2 complete: customer sign-in (magic link + Google), launch controls (C-39), account-linking policy (C-40); promoted with customer sign-in closed.
- 2026-12-13: Logo approved (C-37, Hoist Monogram); brand assets and design system updated.
- 2026-12-13: Phase 1B complete in production (backups verified, restore drill passed on staging). Phase 2 planned; C-34 (magic link + Google), C-35 (error red), C-36 (English-only UI).
- 2026-12-12: Foundation docs created; Phase 0 complete; Phase 1 proposed.
- 2026-12-12: Sample files profiled (1.5).
- 2026-12-12: Phase 1B.1: admin foundation + Cloudflare Access (staging private).
- 2026-12-12: Production admin sign-in switched to password + authenticator (C-29); staging stays on Access. Phase 1B.1 complete.
- 2026-12-12: Phase 1B.2 complete: core DB (C-30), data sources, import job engine, audit log.
- 2026-12-12: Phase 1B.3 built: Import Center uploads, analysis, mapping, templates (C-31). Verified and promoted.
- 2026-12-12: Workers Paid activated; 6 product D1 databases created. Phase 1B.4 built: profiling, validation, preview, Workflow-based import, reports (C-32).
- 2026-12-12: Phase 1A closed (incl. dev preview verified via build stamp). Phase 1A complete: staging + dev environments, build guard, private deep health, tests/CI, backup & rollback runbook.
