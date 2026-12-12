# Deployment runbook

Status: **Confirmed** · Last reviewed: 2026-12-12 · See also [environments](../architecture/environments.md), [backup & rollback](backup-and-rollback.md), [secrets & bindings](secrets-and-bindings.md)

## Flow
```
feature branch ──(optional Preview: dev resources)──▶ staging branch ──▶ main
                                                     uaegtm-staging      uaegtm (production)
```
1. Push work to `staging` → Cloudflare builds `uaegtm-staging` → verify at `https://uaegtm-staging.uaegtm.workers.dev/api/health/deep`.
2. When it's good, fast-forward `main` to `staging` → Cloudflare builds production → verify `https://uaegtm.com/api/health`.

## Build pipeline (both Workers)
Build command `npm run build` → `scripts/build.mjs`:
1. resolve the target from `WORKERS_CI_BRANCH` + `DEPLOY_TARGET` (refuse anything unsafe)
2. `npm run check` = ESLint + `next typegen && tsc --noEmit` + Vitest
3. `opennextjs-cloudflare build [--env staging]`
4. production only: log a D1 Time Travel bookmark
5. `wrangler d1 migrations apply` **for this environment's database only**

Any failure exits non-zero, so Cloudflare does **not** run the deploy command and the previous version stays live.

| Worker | Build cmd | Deploy cmd | Preview cmd | Build vars |
|---|---|---|---|---|
| `uaegtm` | `npm run build` | `npx wrangler deploy` (delegates to OpenNext) | — (Previews **off**) | `DEPLOY_TARGET=production` |
| `uaegtm-staging` | `npm run build` | `npx opennextjs-cloudflare deploy --env staging` | `npx wrangler preview --env staging` | `DEPLOY_TARGET=staging` |

## GitHub Actions
`.github/workflows/ci.yml` runs the same checks plus an OpenNext build on every push/PR. It **never deploys**.

## Before pushing
`npm run check` and `npm run build:cf` must pass.

## Never
- **Retry** a failed build (it rebuilds the old commit).
- Deploy manually (`npm run deploy`/`upload` are disabled on purpose). The only exception is the emergency dashboard rollback in [backup-and-rollback.md](backup-and-rollback.md).
- Point the `build` script at plain `next build`.
- Turn on Previews for the production Worker.

## Verification endpoints
| Endpoint | Production | Staging / dev |
|---|---|---|
| `/api/health` | Public, read-only: `{ok, env, build:{target, branch, commit}}` | same |
| `/api/health/deep` | Needs `Authorization: Bearer <HEALTH_CHECK_TOKEN>`; 404 without it (and disabled until the secret is set) | Open; round-trips D1, KV, R2, Queue |

## Verifying what is live
Compare `build.commit` from `/api/health` with `git rev-parse --short HEAD` of the branch you pushed. `build.target` must be `production` on uaegtm.com and `staging` on the staging URL.

## Troubleshooting
| Symptom | Likely cause |
|---|---|
| Push doesn't start a build | Cloudflare GitHub app lost repo access (Settings → Build shows "disconnected") |
| "Refusing to build branch … on the production Worker" | Previews were switched on for `uaegtm`; switch them off |
| "Refusing to build branch … without a DEPLOY_TARGET" | Build variable missing on that Worker/trigger |
| "Could not find compiled Open Next config" | Build command ran plain `next build` |
| `Cannot find name 'LayoutProps'` | Typecheck ran without `next typegen` |
| "Trigger configuration … partially updated" | Queue/DLQ jurisdiction mismatch |
| Site serves old code | A retry or manual deploy happened, or the build failed (check `build.commit`); push a new commit |
| Staging shows `build.branch: main` | Staging Worker's production branch isn't `staging` (Settings → Build → Branch control) |
