# Environments

Status: **Confirmed and live** (2026-12-12). Requirement C-04: environments exist before real data is imported.

| | Production | Staging | Development |
|---|---|---|---|
| Worker | `uaegtm` | `uaegtm-staging` | Previews of `uaegtm-staging` (per feature branch) |
| URL | `uaegtm.com`, `www.uaegtm.com` | `uaegtm-staging.uaegtm.workers.dev` | `<branch>-uaegtm-staging.uaegtm.workers.dev` |
| Branch | `main` | `staging` | any other branch |
| Wrangler config | top level of `wrangler.jsonc` | `env.staging` | `env.staging.previews` |
| `APP_ENV` | `production` | `staging` | `development` |
| D1 core (`DB`) | `uaegtm-db` (`b3a7918e…`) | `uaegtm-staging-db` (`18f5f378…`) | `uaegtm-dev-db` (`f6c5fbdc…`) |
| D1 B2B (`B2B_DB`) | `uaegtm-b2b-db` (`1e0f0ec5…`) | `uaegtm-staging-b2b-db` (`6f04217a…`) | `uaegtm-dev-b2b-db` (`3e677142…`) |
| D1 Local (`LOCAL_DB`) | `uaegtm-local-db` (`c51ec3b7…`) | `uaegtm-staging-local-db` (`1d5888ef…`) | `uaegtm-dev-local-db` (`599f83b9…`) |
| Workflow (`IMPORT_WORKFLOW`) | `uaegtm-import` | `uaegtm-staging-import` | `uaegtm-dev-import` (support in Previews unverified) |
| Cron `*/15 * * * *` (credit sweep, C-43) | `uaegtm` | `uaegtm-staging` | none |
| Workflow (`BACKUP_WORKFLOW`) + Cron `0 22 * * *` | `uaegtm-backup` | `uaegtm-staging-backup` | `uaegtm-dev-backup` (no cron; not configured) |
| D1 drill DB (`RESTORE_DRILL_DB`) | `uaegtm-restore-drill-db` (`d8bf3022-…`) | `uaegtm-staging-restore-drill-db` (`aa2cf6e2-…`) | — |
| KV | `uaegtm-kv` (`2322d56f…`) | `uaegtm-staging-kv` (`e37e8f59…`) | `uaegtm-dev-kv` (`98f62821…`) |
| R2 (EU) | `uaegtm-files` | `uaegtm-staging-files` | `uaegtm-dev-files` |
| Queue (EU) | `uaegtm-jobs` → DLQ `uaegtm-jobs-dlq` | `uaegtm-staging-jobs` → DLQ `uaegtm-staging-jobs-dlq` | `uaegtm-dev-jobs` (producer only; Previews have no consumer) |
| Access | `/admin`, `/api/admin` behind app `UAEGTM Admin (production)`; site public | **Whole Worker private** (Worker Access, All traffic) | Private (same Worker Access) |
| Turnstile | Real widget `uaegtm` | Cloudflare **test** keys (always pass) | Test keys |
| Email | Sent via Resend | **Skipped** unless `EMAIL_SEND_IN_NONPROD=true` | Skipped |
| Build variable | `DEPLOY_TARGET=production` | `DEPLOY_TARGET=staging` | `DEPLOY_TARGET=staging` (Previews trigger) |
| Previews toggle | **Off** | **On** (Previews Base: build `npm run build`, preview `npx wrangler preview --env staging`, `DEPLOY_TARGET=staging`) | — |

## How isolation is enforced
1. **Config:** no production identifier appears inside `env.staging` or its `previews` block (audited by script, 2026-12-12). Wrangler `env` bindings are not inherited from the top level.
2. **Build guard** (`scripts/build.mjs` → `scripts/lib/deploy-target.mjs`, unit-tested):
   - production target is allowed **only** for branch `main`; any other branch on the production Worker **fails the build** before anything runs;
   - staging Worker + `staging` → migrates the three staging DBs only;
   - staging Worker + other branch → migrates the three dev DBs only (via `wrangler.preview-migrations.jsonc`);
   - outside Workers Builds (laptop, GitHub Actions) → never touches remote databases.
3. **Runtime:** `APP_ENV` gates behaviour (emails, deep health access).
4. **Promotion:** work lands on `staging` first, is verified, then `staging` is fast-forwarded to `main`.

## Plan limits (Workers Free, checked 2026-12-12)
Workers **Paid** since 2026-12-12: D1 10 GB per database, 30-day Time Travel.
