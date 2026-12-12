# Backup & rollback

Status: **Confirmed** · Last reviewed: 2026-12-12 · Plan: Workers **Free** (upgrade to Paid planned before full data import)

## What protects us automatically
| Layer | Protection | Notes |
|---|---|---|
| Code | Git history on GitHub (`main`, `staging`) | Every deploy is a commit |
| Deploys | Failed builds never deploy | `npm run build` runs lint + typecheck + tests first; any failure stops the deploy step |
| Worker versions | Cloudflare keeps previous Worker versions | Rollback in the dashboard (below) |
| D1 | **Time Travel** point-in-time restore | **7 days on Free, 30 days on Paid** (developers.cloudflare.com/d1/platform/limits, checked 2026-12-12) |
| D1 (before migrations) | Each production build logs a Time Travel bookmark (`wrangler d1 time-travel info DB`) **before** applying migrations | Look for it in the build log to restore to just before a bad migration |
| R2 | None by default | Raw import files will be written once and never overwritten (import IDs in the key) |
| KV | None | Holds only caches and health markers, so it's rebuildable |

## Rollback: bad code (no database change involved)
Preferred: **revert the commit and push** (`git revert <sha>` → push to `main`). The normal pipeline runs and the fix is recorded.
Emergency (site down, revert too slow): Cloudflare → Workers & Pages → `uaegtm` → **Deployments** → previous good version → **Rollback**. Then immediately push a revert commit, so the next push doesn't re-deploy the bad code.
> This dashboard rollback is the **only** allowed manual production action, and only in an emergency. Retrying failed builds stays forbidden.

## Rollback: bad migration / data damage
1. Find the bookmark: the production build log line from `wrangler d1 time-travel info DB` (taken just before migrations), or pick a timestamp.
2. Restore **staging first** if you need to rehearse: `npx wrangler d1 time-travel restore uaegtm-staging-db --timestamp=<ISO time> --env staging`.
3. Production: `npx wrangler d1 time-travel restore uaegtm-db --bookmark=<bookmark>`.
   ⚠️ Restoring overwrites the current database state. Founder approval is required.
4. Push a commit that removes or fixes the bad migration, so it isn't re-applied.

## Manual export (extra safety before risky operations)
`npx wrangler d1 export uaegtm-db --remote --output=backup-YYYYMMDD.sql`, then store the file in R2 `uaegtm-files/backups/` (later: automated by a scheduled job; see roadmap).

## Gaps (tracked)
- No automated off-platform D1 export yet → planned scheduled export to R2 (Phase 1B).
- Time Travel is only 7 days on Free → upgrade to Workers Paid before importing real data.
