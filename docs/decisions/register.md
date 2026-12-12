# Decision register

Last updated: 2026-12-12. Only the founder moves items to **Confirmed**.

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

## Proposed (awaiting founder decision)

| ID | Proposal | Why | Doc |
|---|---|---|---|
| P-01 | **Drop Lemon Squeezy.** Implement Stripe + Dodo Payments; evaluate Stripe Managed Payments (Stripe's MoR) as the replacement MoR | Lemon Squeezy closed new sign-ups on 2026-11-16 and stops processing on 2027-03-31 | [billing](../billing/payments.md) |
| P-02 | Build the billing core + **one** adapter first (the MoR, since it handles tax without a registered entity), then add the second | Three adapters at once triples webhook/refund/tax edge cases before the first customer exists | [billing](../billing/payments.md) |
| P-03 | Provider credentials stay in **Worker secrets**; the admin panel shows status, test connectivity and non-secret config (price IDs, enabled, default) but does not store raw API keys in D1 | Keeping secrets out of the database limits the blast radius of an SQL bug or a leaked backup. Alternative: encrypted-at-rest in D1 with a key in a Worker secret | [billing](../billing/payments.md) |
| P-04 | Environments: production = Worker `uaegtm`; staging = Worker `uaegtm-staging` with its own D1/KV/R2/Queues from branch `staging`; development = per-branch Worker Previews bound to **staging-tier dev resources**, never production | Previews share resources unless bound separately | [environments](../architecture/environments.md) |
| P-05 | Repurpose `uaegtm-db` as **core**; replace provisional migration 0001 (B2B-only, empty) with a core schema; create new `b2b` and `local` DBs once schemas are designed | Avoids mixing tenant data with intelligence data | [current state](../architecture/current-state.md) |
| P-06 | Lock down `/api/health`: public endpoint returns only `ok`; detailed checks require admin auth and do not write on every request | Today anyone can trigger KV/R2/Queue writes | [current state](../architecture/current-state.md) |
| P-07 | Replace landing-page copy that claims capabilities not yet built ("verified", "live hiring signals") | Violates the no-fabrication rule | [current state](../architecture/current-state.md) |
| P-08 | Auth: email magic link + optional Google sign-in, library on D1 (e.g. Better Auth), Turnstile on sign-up | No Cloudflare customer-auth product; passwordless keeps the support load low | — |
| P-09 | Separate semantic error red (e.g. `#B42318`, 6.57:1 on white) from brand red | `#FF0000` is 4.0:1 on white (fails AA body text) and reads as "error" | [brand](../brand/brand.md) |
| P-10 | Vitest for unit tests from Phase 1; Playwright smoke tests against staging from Phase 2 | No tests exist today | [deployment](../operations/deployment.md) |

## Open (need input or evidence)

| ID | Question | Blocks |
|---|---|---|
| O-01 | ~~Sample files~~ Received 2026-12-12 (70 B2B rows, 34 local rows), see [profile](../data/sample-profile-2026-12-12.md). Still needed: full-size files for staging benchmarks | Benchmarks |
| O-02 | How each of the ~50 databases was collected. **Samples indicate Apollo.io exports (B2B) and Google Maps extraction (Local).** Need: the actual tools/sources used and whether any contract grants resale rights | **Blocks publishing any record** (C-09) |
| O-08 | Data strategy if resale rights are missing: (a) obtain a licence; (b) rebuild from permissible sources (own collection, company websites, public registries, open data, licensed providers); (c) use existing files only internally (e.g. as seed lists to re-verify against permissible sources) | Phase 1 schema/import scope |
| O-03 | Pricing: plans, credit costs per action, trial | Billing implementation |
| O-04 | First target customer segment (assumed: agencies) | Onboarding, positioning |
| O-05 | Arabic UI at launch? (assumed: English first, RTL-ready) | Design system |
| O-06 | Creator data source (official APIs vs a licensed provider) | Phase 5 |
| O-07 | Search engine choice if D1 fails benchmarks (Postgres via Hyperdrive vs a dedicated engine) | Decided only after benchmarks |
