# Current implementation: audit

Audit date: 2026-12-12 · Commit: `f2d0442` · Status: factual record.

## What is working (verified)
Verified with `GET https://uaegtm.com/api/health` on 2026-12-12, all checks `ok: true`:

| Component | Evidence |
|---|---|
| Deploy pipeline | Push to `main` → Cloudflare Workers Builds → `uaegtm` Worker. Build = `npm run build` (D1 migrations + OpenNext) |
| Domains | `uaegtm.com`, `www.uaegtm.com` serve the Worker (coming-soon page) |
| D1 `uaegtm-db` | Migration `0001_init` applied (13 tables + `d1_migrations`), **no data** |
| KV `uaegtm-kv` | Read/write ok |
| R2 `uaegtm-files` (EU) | Read/write ok |
| Queue `uaegtm-jobs` (EU) + DLQ | Producer + consumer working (`worker.ts` → `src/lib/jobs/consumer.ts`); 3 retries → DLQ |
| Turnstile | Site key in `wrangler.jsonc`; secret set; helper `src/lib/turnstile.ts` (not used by any form yet) |
| Resend | Domain `send.uaegtm.com` verified; key set; helper `src/lib/email.ts` (not used yet) |

## Code inventory
| Path | Purpose |
|---|---|
| `worker.ts` | Custom Worker entry: OpenNext fetch + Queue consumer |
| `wrangler.jsonc` | Bindings, queue consumer config |
| `open-next.config.ts` | OpenNext config; `buildCommand: npm run build:next` |
| `migrations/0001_init.sql` | Provisional B2B-only schema (to be replaced) |
| `src/app/page.tsx` | Coming-soon landing page |
| `src/app/api/health/route.ts` | Binding health checks |
| `src/lib/turnstile.ts`, `src/lib/email.ts`, `src/lib/jobs/*` | Helpers |

## What needs to change
| # | Issue | Risk | Fix | Phase |
|---|---|---|---|---|
| 1 | **No staging/dev environment.** Every push goes straight to production | High once real data exists | Staging Worker + resources; Previews bound to non-production resources (P-04) | 1 |
| 2 | **`npm run build` migrates whatever `DB` points to.** If branch Previews were enabled with the current config, a preview build would apply migrations to **production** D1 | High | Environment-aware migration step; previews bound to non-production D1 | 1 |
| 3 | **`/api/health` is public and writes** to KV, R2 and Queues on every request | Cost/abuse; leaks infrastructure detail | Public `ok` only; detailed + write checks behind admin auth (P-06) | 1 |
| 4 | **Migration 0001 is a provisional B2B schema** in what should be the core DB | Wrong shape for 3 products | Redesign after samples; repurpose `uaegtm-db` as core (P-05) | 1 |
| 5 | **Landing page claims unbuilt capabilities** ("verified", "live hiring signals") | Breaks the no-fabrication rule | Neutral copy until real (P-07) | 1 |
| 6 | **No tests** | Regressions in billing/credits later | Vitest now (P-10) | 1 |
| 7 | `npm run deploy` script exists | Manual deploy bypasses the pipeline | Keep for emergencies only; documented in the runbook | — |
| 8 | Free zone list not yet in reference data | — | Add with the schema work | 1 |
| 9 | Queue health marker shares a KV key | Fixed in `f2d0442` (one write per batch) | — | ✅ |

## Incidents so far (lessons)
- Retrying failed builds and a manual Wrangler deploy put **stale code live** (2026-12-12). Rule: never retry; push a new commit.
- A DLQ in a different jurisdiction from its queue fails the deploy's trigger update. Rule: create all resources in the EU.
- The Cloudflare GitHub app lost access to the repo, so pushes didn't trigger builds. Check Settings → Build if pushes stop deploying.
