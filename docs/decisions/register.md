# Decision register

Last updated: 2026-12-13 (Phase 2 start). Only the founder moves items to **Confirmed**.

## Confirmed

| ID | Decision | Date |
|---|---|---|
| C-01 | Long-term commercial SaaS; three products (B2B: People + Companies; Local Business; Creator) on one shared platform | 2026-12-12 |
| C-02 | Cloudflare-first on **Workers Paid**; keep the existing Next.js 16 + OpenNext + Workers setup, no rebuild | 2026-12-12 |
| C-03 | Production deploys via push to `main` → Cloudflare Workers Builds (GitHub repo connected in Cloudflare). No GitHub Actions deploy | 2026-12-11 |
| C-04 | Separate dev, staging and production environments **before** importing real data | 2026-12-12 |
| C-05 | Separate D1 databases: core, B2B, local business, creator (later) | 2026-12-12 |
| C-06 | Intelligence schemas designed only after inspecting real sample files; no fictional production records | 2026-12-12 |
| C-07 | Search is an independent service layer, swappable to PostgreSQL or a search engine; counts must be accurate for combined filters; benchmark on the real dataset | 2026-12-12 |
| C-08 | MVP includes People, Companies, Local Business, advanced filters, profiles, saved lists, contact unlocking, credits + subscriptions, CSV export, admin panel, Data Import Center, data quality management, privacy/removal requests | 2026-12-12 |
| C-09 | Only publish records with appropriate data-usage permission | 2026-12-12 |
| C-10 | Opportunity Finder is a major differentiator, built up gradually | 2026-12-12 |
| C-11 | Brand colours: white dominant, green `#00843D` primary interactive, black `#171717` type, red `#FF0000` selective accent | 2026-12-12 |
| C-12 | Provider-independent billing core with a unified subscription/payment/credit ledger; admin-switchable default provider; existing subscriptions stay on their provider; idempotent webhooks; test mode until explicitly approved | 2026-12-12 |
| C-13 | Data was built by the UAEGTM team; files are Excel/CSV; email verification via third-party APIs | 2026-12-12 |
| C-14 | Transactional email via Resend on `send.uaegtm.com` (EU region) | 2026-12-11 |
| C-15 | All resources new for this project, EU jurisdiction where offered | 2026-12-11 |
| C-16 | Communication in English; company registration and commercial activation are out of scope unless they block implementation | 2026-12-12 |
| C-17 | Payment providers: **Stripe + Dodo Payments**; modular for more later. Lemon Squeezy excluded (shutdown confirmed: CEO announcement 2026-11-16, payments stop 2027-03-31) | 2026-12-12 |
| C-18 | Separate darker red for errors and accessibility-sensitive text; brand red `#FF0000` only as a selective accent | 2026-12-12 |
| C-19 | Environments live: production `uaegtm`/`main`, staging `uaegtm-staging`/`staging`, development = Previews of staging bound to `uaegtm-dev-*` (supersedes P-04) | 2026-12-12 |
| C-20 | Build guard + environment-scoped migrations; checks (lint, typecheck, tests) gate every deploy; GitHub Actions checks only | 2026-12-12 |
| C-21 | Public `/api/health` is read-only; `/api/health/deep` token-protected in production (supersedes P-06) | 2026-12-12 |
| C-22 | Data provenance/licensing is handled by the founder outside development; development treats publish permission as a per-source flag that blocks publishing until set (supersedes O-02, O-08) | 2026-12-12 |
| C-23 | Workers Free for now; upgrade to Workers Paid before importing full datasets. **Done 2026-12-12** (founder upgraded for 1B.4) | 2026-12-12 |
| C-24 | Admin auth = Cloudflare Access + in-code JWT/email verification on every admin page and API (fail closed). Staging and previews fully private. Supersedes C-21's production token: detailed health is admin-only. **Production part superseded by C-29** | 2026-12-12 |
| C-25 | Admin email: `support@munchreach.com` only. Access team domain `uaegtm.cloudflareaccess.com` | 2026-12-12 |
| C-26 | Admin is a full application (sidebar, top bar, search and notification architectures, reusable tables/states); planned sections are visible but clearly unavailable | 2026-12-12 |
| C-27 | Typeface: IBM Plex Sans (self-hosted; pairs with Plex Sans Arabic for future RTL); Plex Mono only for identifiers. Brand red only as the hoist band and marks | 2026-12-12 |
| C-29 | Production admin sign-in = password + authenticator app (TOTP), our own code, replacing Cloudflare Access in production (Access login kept refusing the allowed email; root cause not found). Staging and previews keep Cloudflare Access. See [ADR-0001](ADR-0001-production-admin-sign-in.md) | 2026-12-12 |
| C-43 | **Credits ledger** ([ADR-0007](ADR-0007-credits-ledger.md), was P-12): workspace-owned universal credits; lots with their own expiry, soonest-expiring first and non-expiring last; append-only ledger with idempotency keys and request hashes; database-enforced guards in one atomic D1 batch; hold / settle / release with heartbeat deadlines; versioned admin-editable prices (test values); permanent per-workspace unlocks of entity + field, never served for unavailable records; configurable trials (off); chargeback recovery without negative balances; billing calls the same service. Recommendations D4–D11 approved | 2026-12-14 |
| C-42 | **Wordmark: custom lowercase `uaegtm`** (replaces the IBM Plex uppercase wordmark of C-37): the founder's drawing rebuilt as vector paths in `scripts/brand/wordmark.py`; uae ink, gtm green, red triangle in the open a. The Hoist symbol, favicon and app icons are unchanged. Founder approved ("use this and finalize") 2026-12-13 and confirmed it on staging the same day | 2026-12-13 |
| C-41 | **Workspaces (Phase 2.3)**, founder-approved: our own workspace system (not Better Auth's organization plugin); customers can belong to several workspaces; a workspace is required after first sign-in (create, or join by invitation); commercial seat limits undecided until pricing (O-03), configurable technical limits instead. Workspace owns all future customer resources. Roles owner/admin/member through one authorization layer; last-owner rule enforced by database triggers; invitations single-use, 7-day, rate-limited, verified-email-bound; launch controls always win. See [ADR-0006](ADR-0006-workspaces-and-authorization.md) | 2026-12-13 |
| C-40 | **One account per verified email.** Google joins an existing account only if Google reports the address verified **and** our account's address is verified; no provider is trusted blindly (`trustedProviders: []`); unverified Google addresses can't register either; different addresses never link; one Google account can't belong to two customers. Magic-link limit 10 per 5 min per IP (offices share an address) | 2026-12-13 |
| C-39 | **Launch controls** (founder request): one backend-enforced control set per environment in core `app_settings` (status preset, customer sign-in, registration closed/invite-only/open, Google, magic link, private beta, maintenance) plus a `customer_access` list. Enforced at the `/api/auth` route, inside Better Auth (`validateUserInfo`, session-create hook) and when reading sessions. Production defaults closed; staging/previews open. Admin → System → Launch controls, audit-logged; opening production needs confirmation. Phase 2.3 invitations add to the same access list. Missing secrets are not the launch switch | 2026-12-13 |
| C-38 | **Customer auth: Better Auth** pinned 1.7.x on core D1 (ADR-0005): magic link (15 min, single use) + Google, Turnstile on magic link and Google start, D1 rate limits by `CF-Connecting-IP`, 30-day sessions refreshed daily, sign out everywhere, separate from admin. Staging/previews email only `ADMIN_EMAILS` | 2026-12-13 |
| C-37 | **Logo: Hoist Monogram** (round-2 variation 3): a U of a red hoist stem, green base and ink stem with a rising cut; ink turns white on dark. Wordmark IBM Plex Sans SemiBold, uppercase, +0.02em, one colour (wordmark superseded by C-42). IBM Plex Sans stays the typeface. Assets generated by `scripts/brand/` into `public/brand/`. Trademark search before registration or print | 2026-12-13 |
| C-36 | **Customer UI is English only.** No translations or Arabic UI planned. Arabic *data* (names, addresses) still displays, sorts and matches correctly, and layouts use logical CSS (start/end, not left/right) since it costs nothing; an i18n framework is not added (supersedes O-05's "RTL-ready" assumption) | 2026-12-13 |
| C-35 | Error/destructive red is `#B42318` (6.57:1 on white), separate from brand red `#FF0000` (was P-11) | 2026-12-13 |
| C-34 | Customer sign-in: **email magic link + Google**, no passwords. Turnstile on sign-up/sign-in; library and session design verified against official docs and Workers/D1 before use, recorded in an ADR. Separate from admin sign-in (C-29) (was P-08) | 2026-12-13 |
| C-33 | Backups (1B.5): Time Travel (30 days) + **nightly SQL exports** of core/B2B/local DBs into private R2 via the D1 export API (Workflow, 02:00 UAE), with SHA-256, per-table row counts, retention 7–365 days (default 30, newest 3 always kept), failure alerts and **restore drills** into an empty drill DB. `CF_API_TOKEN` (D1 Edit) as a Worker Secret. Security headers on every response. Browser e2e tests in CI. See [ADR-0004](ADR-0004-database-backups.md) | 2026-12-13 |
| C-32 | Import processing (1B.4): Cloudflare **Workflows** run validation (dry run + profile + preview + error report) and import, 1 MiB chunks, each chunk's data + checkpoint in one D1 transaction (exactly-once; resumable). Records go to **staged, unpublished** intake tables in new per-product D1 DBs (`B2B_DB`, `LOCAL_DB`); final schemas after full-file profiling (Phase 3). Source-scoped duplicate keys; suppression list stores SHA-256 hashes only. **Workers Paid active.** See [ADR-0003](ADR-0003-import-processing.md) | 2026-12-12 |
| C-31 | Import Center (1B.3): files uploaded in 10 MB parts to private R2 (resumable, retried, cancellable); limits 1 GB CSV / 100 MB XLSX (founder-approved); XLSX converted to CSV **in the browser** (original + CSV both kept); analysis runs in the browser and stores aggregates only; mapping against a versioned field catalogue, unmapped columns kept as extra fields; templates versioned. See [ADR-0002](ADR-0002-import-center-uploads-and-analysis.md) | 2026-12-12 |
| C-30 | `uaegtm-db` is the **core** DB. Migration 0002 drops the unused provisional B2B tables and adds data sources, import jobs/files/events, mapping templates, admin audit log and emirates. Intelligence records get separate DBs after profiling (supersedes P-05). See [core schema](../data/core-schema.md) | 2026-12-12 |
| C-28 | Import Center scope for Phase 1B: CSV + XLSX first; XLS, TXT, ZIP later. Browser-side Excel conversion in Web Workers with size limits, plus a documented local-convert-to-CSV fallback; server-side conversion evaluated later | 2026-12-12 |

## Proposed (awaiting founder decision)

| ID | Proposal | Why | Doc |
|---|---|---|---|
| P-02 | Build the billing core + **one** adapter first (the MoR, since it handles tax without a registered entity), then add the second | Three adapters at once triples webhook/refund/tax edge cases before the first customer exists | [billing](../billing/payments.md) |
| P-03 | Provider credentials stay in **Worker secrets**; the admin panel shows status, test connectivity and non-secret config (price IDs, enabled, default) but does not store raw API keys in D1 | Keeping secrets out of the database limits the blast radius of an SQL bug or a leaked backup. Alternative: encrypted-at-rest in D1 with a key in a Worker secret | [billing](../billing/payments.md) |
| P-10 | Playwright smoke tests against staging from Phase 2 (Vitest unit tests are live) | Catch UI regressions before production | [deployment](../operations/deployment.md) |
| P-13 | (2.6a approved for staging 2026-12-14 and built, synthetic data only; L2/L5/L8/L9 decided, see ADR; L4/L6/L7/L10 options in ADR §6b) **Privacy Center, privacy requests and global suppression (Phase 2.6):** one server-side suppression service for every data path; keyed-hash suppression registry with an R2 journal that survives restores; email-verified public requests without enumeration; configurable deadlines; admin Privacy & Compliance; credits integration (refused reveals never charged) | PDPL/DIFC/ADGM rights; executive regulations still unissued, so deadlines and rules are configurable. Decisions L1–L10 needed, legal ones need counsel | [ADR-0008](ADR-0008-privacy-and-suppression.md) |
| P-14 | **Phase 3 Intelligence MVP plan:** normalize/match/publish pipeline with reversible merges and per-field provenance; `SearchService` on D1 with a benchmark gate before choosing an engine; masked previews; reveals, lists, bulk actions and CSV/XLSX exports through the credit and privacy services; admin data management. Sub-phases 3.0–3.7 | Not approved; real data blocked by L3 (O-10). Decisions P3-D1–D6 in the plan | [phase-3-plan.md](../product/phase-3-plan.md) |

## Open (need input or evidence)

| ID | Question | Blocks |
|---|---|---|
| O-09 | **L1 Company jurisdiction** (mainland emirate / DIFC / ADGM / other free zone): decides the applicable data protection regime | Privacy policy, deadlines, regulator; until then all regimes stay configurable |
| O-10 | **L3 Legal basis for collecting and commercially distributing B2B contact data. MANDATORY LAUNCH BLOCKER**: qualified UAE legal review. No real personal data processing, customer reveals or exports before it | Phase 3 go-live, launch |
| O-11 | L4 response deadline, L6 retention periods, L7 notifying workspaces that exported removed data, L10 policy text review (see ADR-0008 §6b) | 2.6b–f |
| O-01 | ~~Sample files~~ Received 2026-12-12 (70 B2B rows, 34 local rows), see [profile](../data/sample-profile-2026-12-12.md). Still needed: full-size files for staging benchmarks | Benchmarks |
| O-03 | Pricing: plans, credit costs per action, trial. Still open from [ADR-0007](ADR-0007-credits-ledger.md): D1 real costs, D2 expiry periods, D3 rollover, D7 bad-data refunds (D4–D11 otherwise approved 2026-12-14) | Billing implementation; costs can stay test values until then |
| O-04 | First target customer segment (assumed: agencies) | Onboarding, positioning |
| O-06 | Creator data source (official APIs vs a licensed provider) | Phase 5 |
| O-07 | Search engine choice if D1 fails benchmarks (Postgres via Hyperdrive vs a dedicated engine) | Decided only after benchmarks |
