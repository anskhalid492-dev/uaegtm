# CLAUDE.md — uaegtm.com

Guidance for Claude (and humans) working in this repository. Keep this file current: when a decision changes, update it here first.

---

## 1. What we're building

**uaegtm.com** is a sales intelligence platform for B2B go-to-market teams selling into the **United Arab Emirates**. It gives sales, marketing, and agency users verified, filterable lists of UAE companies and decision-makers, plus the signals that tell them who to contact and when.

**Core promise:** the most accurate, UAE-specific B2B data available — better local coverage than global tools (Apollo, ZoomInfo, Lusha) that treat the UAE as an afterthought.

### Target users
- Outbound sales teams and SDRs selling into the UAE (local and international)
- Lead-gen and cold email agencies serving GCC clients
- Founders and marketers entering the UAE market
- Recruiters and partnership teams (a secondary audience)

### Core product surfaces (v1)
1. **Company search**: filter by emirate, free zone or mainland, industry, size, license activity, founding year, tech stack, and hiring signals.
2. **People search**: decision-makers by title, seniority, department, and company filters.
3. **List builder**: save, dedupe, tag, and export lists (CSV, plus CRM push later).
4. **Enrichment**: upload a CSV of domains or names and get back enriched records.
5. **Signals**: new trade licenses, free zone registrations, hiring spikes, funding, leadership changes, and tender wins.
6. **Credits and billing**: credit-based reveals and exports, with subscription tiers.

---

## 2. UAE domain knowledge (read before touching data code)

### Geography
- 7 emirates: **Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah, Fujairah**. Store each as an enum, not free text.
- Every company is either **mainland** (licensed by an emirate's DED or economic department) or registered in a **free zone**. This is a first-class field.
- Common free zones include DMCC, JAFZA, DIFC, ADGM, DAFZA, Dubai South, DSO, Dubai Internet City, Dubai Media City, IFZA, Meydan FZ, RAKEZ, RAK ICC, SAIF Zone, SHAMS, Ajman FZ, Fujairah Creative City, Masdar City, KEZAD, and twofour54. Keep the master list in `data/reference/free_zones` with an `emirate` column, and never hardcode it in components.
- An **offshore** entity (e.g. RAK ICC, JAFZA Offshore) is a separate type from a free zone company. Don't merge them.

### Identifiers
- **Trade license number**: its format varies by issuing authority, so store it as a string plus `issuing_authority`.
- **TRN** (VAT tax registration number): 15 digits. Validate the length only.
- **Phone**: normalise to E.164 (`+971…`). Mobile prefixes are 50, 52, 54, 55, 56, and 58. Landline area codes are 2 (AUH), 3 (Al Ain), 4 (DXB), 6 (SHJ/AJM/UAQ), 7 (RAK), and 9 (FUJ). Use `libphonenumber`.
- **Domains**: many companies use `.ae` domains, but plenty use `.com`. Don't treat `.ae` as a requirement.

### Names and language
- Company and person names often exist in both **Arabic and English**. Store `name_en`, `name_ar`, and `name_normalized` for matching.
- Arabic transliteration varies widely (Mohammed, Muhammad, Mohamed, and so on). Matching and dedupe must use normalisation plus fuzzy matching, never exact string equality.
- Legal suffixes to strip for matching include LLC, L.L.C, FZE, FZ-LLC, FZCO, DMCC, Est., Establishment, PJSC, PSC, and Sole Proprietorship.
- The UI is English-first. Build with i18n and RTL support from day one, even if Arabic ships later.

### Business context
- The working week is **Monday to Friday** (the UAE moved to a Sat–Sun weekend in 2022). Send-time and "best time to call" logic must use the `Asia/Dubai` timezone (UTC+4, no DST).
- Currency is AED, pegged to USD at about 3.6725. Store money in minor units with a currency code.
- Big buyer segments to model well include government and semi-government entities, family conglomerates, real estate, construction, logistics, hospitality, fintech, and oil & gas.

---

## 3. Compliance — non-negotiable

We handle personal data about people in the UAE. Treat compliance as a product feature, not a legal afterthought.

- **UAE PDPL** (Federal Decree-Law No. 45 of 2021) applies to mainland and most free zones.
- **DIFC** (Data Protection Law No. 5 of 2020) and **ADGM** (Data Protection Regulations 2021) have their own regimes. Records tied to these zones may need different handling.
- **GDPR** applies if we serve EU customers or process data on EU residents.
- Before acting on any of the above, check the current status of implementing regulations. They have been evolving, and this file is not legal advice.

Engineering rules that follow from this:
1. Every person record keeps a **source and lawful-basis trail**: `source`, `collected_at`, `lawful_basis`, `last_verified_at`.
2. Build a **suppression list and opt-out flow** before launch. An opted-out person must never reappear through re-ingestion.
3. A **data subject request** flow (access, deletion) must be implementable end-to-end.
4. Never scrape sources whose terms forbid it, and never bypass logins, paywalls, CAPTCHAs, or rate limits. New data sources need a written note in `docs/data-sources.md` covering the source, terms, method, and refresh cadence.
5. Mask personal contact details (email, mobile) until they are revealed with a credit, and log every reveal and export with the user, timestamp, and record IDs.
6. Store no special-category data (religion, health, nationality used for targeting, and so on).

---

## 4. Tech stack

**Deploys:** there is no localhost workflow. The Cloudflare Worker `uaegtm` is connected to the GitHub repo (`anskhalid492-dev/uaegtm`) through **Cloudflare Workers Builds**: every push to `main` is built and deployed by Cloudflare and served on `uaegtm.com`. There is no GitHub Actions deploy — don't add one, or deploys will run twice. DNS for the domain is on Cloudflare (moved from Hostinger). Keep `main` deployable: run `npm run lint`, `npx tsc --noEmit` and `npm run build:cf` before every push.

Next.js runs on Cloudflare through the **OpenNext adapter** (`@opennextjs/cloudflare`), configured in `wrangler.jsonc` and `open-next.config.ts`. `npm run build` runs the OpenNext build (`opennextjs-cloudflare build`), which in turn calls `npm run build:next` (plain `next build`, set via `buildCommand` in `open-next.config.ts`). So Cloudflare's build command can be either `npm run build` or `npx opennextjs-cloudflare build`; the deploy command is `npx wrangler deploy` or `npx opennextjs-cloudflare deploy`. Never point the `build` script at `next build` again — the deploy fails with "Could not find compiled Open Next config".

The Next.js version is newer than most training data, so read `AGENTS.md` and `node_modules/next/dist/docs/` before using unfamiliar APIs. Cache Components is deliberately off, because OpenNext doesn't fully support it yet.

**Rule: Cloudflare for everything.** Prefer a Cloudflare product for every layer. Bring in a non-Cloudflare service only when Cloudflare has no equivalent, and record why in `docs/decisions/`.

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router) + TypeScript + Tailwind v4 — **live** |
| Hosting | Cloudflare Workers via OpenNext — **live** |
| Backend/API | Next.js route handlers / server actions on the same Worker |
| Database | **Cloudflare D1** (SQLite). No `pg_trgm`: use SQLite FTS5 for text search and our own normalised columns for fuzzy name matching |
| File storage | **Cloudflare R2** (CSV uploads, exports, raw source snapshots) |
| Cache / sessions / rate limits | **Cloudflare KV** (and Durable Objects where strong consistency is needed) |
| Jobs / pipelines | **Cloudflare Queues** + **Cloudflare Workflows** for ingestion, enrichment, verification |
| Scheduled jobs | Workers Cron Triggers |
| Semantic search (later) | Workers AI + Vectorize |
| Secrets | Worker secrets (`wrangler secret put` or dashboard → Settings → Variables and Secrets). Never in the repo |
| Auth | Library on D1 (e.g. Better Auth) — Cloudflare has no customer-login product; Cloudflare Access only for internal/admin pages |
| Billing | Stripe (no Cloudflare equivalent) |
| Transactional email | Resend (no Cloudflare equivalent for sending to any inbox) |
| Email verification | Third-party verifier via API — never send probe emails ourselves |
| Analytics | Cloudflare Web Analytics + Workers Analytics Engine |

**Connected resources** (all newly created for this project; never reuse resources from other projects):
- D1 `uaegtm-db` → binding `DB` (id `b3a7918e-b6ca-45c6-bd61-77080a6e51da`)
- KV `uaegtm-kv` → binding `KV` (id `2322d56f47724a87a24c4f924665833f`)
- R2 `uaegtm-files` (EU jurisdiction) → binding `FILES`
- Queue `uaegtm-jobs` (EU) → producer binding `JOBS`; consumed by this same Worker (`queue` handler in `worker.ts` → `src/lib/jobs/consumer.ts`), 3 retries, then DLQ `uaegtm-jobs-dlq` (EU — a DLQ must be in the same jurisdiction as its queue)
- Turnstile widget `uaegtm` → public var `TURNSTILE_SITE_KEY` (in `wrangler.jsonc`), secret `TURNSTILE_SECRET_KEY` (Worker secret, set in the dashboard). Verify tokens server-side with `verifyTurnstile()` in `src/lib/turnstile.ts` on every public form (signup, login, contact)
- Resend (outbound email; no Cloudflare equivalent) → domain `send.uaegtm.com` (eu-west-1), DNS records on Cloudflare (DNS only), secret `RESEND_API_KEY` (Worker secret). Send with `sendEmail()` in `src/lib/email.ts`, from `noreply@send.uaegtm.com`. Root `uaegtm.com` keeps its null MX / `-all` SPF — don't send from the root domain
- Queues are on the Workers plan the user has; Workers Paid upgrade is deferred

**Custom Worker entry:** `wrangler.jsonc` `main` is `worker.ts`, which wraps OpenNext's generated `.open-next/worker.js` (fetch) and adds the Queue consumer. Add new non-HTTP handlers (queue, scheduled) there. Job message types live in `src/lib/jobs/types.ts`; messages carry IDs only.

**Database migrations:** SQL files in `/migrations` (`NNNN_name.sql`, never edit one that has shipped — add a new file). `npm run build` runs `npm run db:migrate` (`wrangler d1 migrations apply DB --remote`) before the OpenNext build, so every push to `main` applies new migrations. `GET /api/health` reports which bindings are connected.

Bindings (D1, R2, KV, Queues) are declared in `wrangler.jsonc`; after changing them run `npm run cf-typegen` and read them in Next.js via `getCloudflareContext()` from `@opennextjs/cloudflare`.

**Data residency is an open decision.** Some UAE customers (especially government and regulated sectors) may require in-country hosting. Note this before choosing a DB region.

---

## 5. Data model (starting point)

```
organizations        -- our customers (tenants)
users                -- belong to organizations
companies            -- UAE target companies
  id, name_en, name_ar, name_normalized, domain, website,
  emirate, jurisdiction_type (mainland|free_zone|offshore),
  free_zone_id, license_number, issuing_authority, trn,
  industry_code, employee_range, founded_year, linkedin_url,
  phone_e164, address, sources[], last_verified_at
people
  id, full_name_en, full_name_ar, name_normalized, title,
  seniority, department, company_id, linkedin_url,
  email, email_status, phone_e164, phone_status,
  source, lawful_basis, collected_at, last_verified_at
signals              -- typed events tied to company/person
lists, list_items    -- user-saved lists
reveals, exports     -- audit log of credit usage
suppressions         -- opt-outs; checked on every ingest + export
data_sources         -- registry of where data came from
```

Rules:
- Multi-tenant: every customer-owned row carries an `organization_id`, enforced with row-level security.
- Soft delete user-owned data. Hard delete personal data when we receive a deletion request.
- All timestamps are `timestamptz` in UTC. Convert to `Asia/Dubai` only in the UI.

---

## 6. Repo layout

A single Next.js app at the repo root for now. Split into a monorepo only when a separate worker service actually exists.

```
/src/app             Next.js App Router pages and route handlers
/src/lib/uae         UAE helpers: emirates, free zones, phone, name normalisation (planned)
/data/reference      static reference tables (free zones, industries, authorities) (planned)
/docs                data-sources.md, compliance.md, decisions/ (ADRs) (planned)
wrangler.jsonc       Cloudflare Worker config
open-next.config.ts  OpenNext adapter config
```

All UAE-specific logic lives in `src/lib/uae` and is unit-tested heavily. That code is our moat.

---

## 7. Working conventions

- **TypeScript strict mode.** Avoid `any` without a comment explaining why.
- **Migrations only.** Never edit the database schema by hand.
- **Tests:** unit tests for everything in `packages/uae` and for billing and credit logic. Integration tests for import, export, and suppression.
- **Secrets:** use `.env.local`, which is never committed. Keep `.env.example` up to date.
- **Commits:** conventional commits (`feat:`, `fix:`, `data:`, `chore:`).
- **Decisions:** record anything non-obvious as a short ADR in `docs/decisions/`.
- Before writing an ingestion job, add the source to `docs/data-sources.md`.
- Never log full personal records. Log IDs only.

### Commands
```
npm run lint        # ESLint
npx tsc --noEmit    # type check
npm run build:cf    # build for Cloudflare (same as the deploy build)
npm run cf-typegen  # regenerate Cloudflare binding types after editing wrangler.jsonc
```
Deploying = pushing to `main`. Don't run `npm run deploy` by hand unless asked. Never use **Retry** on a failed Cloudflare build or a manual dashboard/Wrangler deploy to fix things: retry rebuilds the old commit and can put stale code live. Push a new commit instead.

---

## 8. Positioning and copy guidelines

- Lead with **UAE depth**: free zone coverage, mainland license data, Arabic name matching, and local signals.
- Be specific and verifiable in claims. Never write "the most accurate data" without a number behind it.
- The audience is practitioners (SDRs, agencies, founders), so keep the tone direct with no fluff.

---

## 9. Open questions

- [x] Database and infra: all Cloudflare (D1, R2, KV, Queues, Workflows)
- [ ] Auth library on D1
- [ ] Data residency: UAE region, or EU/US?
- [ ] Initial data sources and acquisition strategy
- [ ] Pricing model: per seat, per credit, or a hybrid
- [ ] v1 scope: search plus export only, or enrichment and signals too?
- [ ] Arabic UI at launch, or later?
- [ ] CRM integrations order (HubSpot, Salesforce, Pipedrive, Zoho — Zoho is popular in the UAE)
