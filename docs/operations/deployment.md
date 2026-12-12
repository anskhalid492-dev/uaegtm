# Deployment runbook

Status: **Confirmed** for production. Staging/dev pending P-04.

## How production deploys
1. Push to `main` on GitHub (`anskhalid492-dev/uaegtm`).
2. Cloudflare Workers Builds runs `npm run build` (= `wrangler d1 migrations apply DB --remote` + OpenNext build), then deploys the `uaegtm` Worker.
3. Verify: `https://uaegtm.com/api/health` + the changed feature.

## Before every push
`npm run lint` · `npx tsc --noEmit` · `npm run build:cf` · tests (once they exist).

## Never
- **Retry** a failed build (it rebuilds the old commit).
- Deploy manually from the dashboard or with Wrangler to "fix" production (can put stale code live). Push a new commit instead.
- Point `build` at plain `next build`.
- Put secrets in the repo.

## Secrets (per environment)
Set in Cloudflare → Workers & Pages → `<worker>` → Settings → Variables and Secrets → Type **Secret**. Current production secrets: `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`.

## Troubleshooting
| Symptom | Likely cause |
|---|---|
| Push doesn't start a build | Cloudflare GitHub app lost repo access (Settings → Build shows "disconnected") |
| "Could not find compiled Open Next config" | Build command ran plain `next build` |
| "Trigger configuration … partially updated" | Queue/DLQ config mismatch (e.g. different jurisdictions) |
| Site serves old code | A retry or manual deploy happened; push a new commit |
