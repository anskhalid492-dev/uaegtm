# Backup & rollback

Status: **Confirmed** · Last reviewed: 2026-12-13 · Plan: Workers **Paid** · Decision: [ADR-0004](../decisions/ADR-0004-database-backups.md)

## What protects us
| Layer | Protection | Notes |
|---|---|---|
| Code | Git history on GitHub (`main`, `staging`) | Every deploy is a commit |
| Deploys | Failed builds never deploy | `npm run build` runs lint + typecheck + tests first |
| Worker versions | Cloudflare keeps previous versions | Dashboard rollback (below) |
| D1 layer 1 | **Time Travel**: restore any minute of the last **30 days** | Automatic on Paid ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/), checked 2026-12-12). A restore can itself be undone |
| D1 layer 2 | **Nightly SQL backups** of core, B2B and local DBs into private R2 | 02:00 UAE (cron `0 22 * * *` UTC). Admin → Backups. SHA-256 + per-table row counts recorded |
| D1 (before migrations) | Production build logs a Time Travel bookmark before migrating | Restore to just before a bad migration |
| R2 | Raw import files are written once, never overwritten | Import IDs in the key |
| KV | None | Caches and limits only; rebuildable |

### Nightly backups (Admin → Backups)
- Each database is exported with Cloudflare's D1 export API, streamed into R2 at `backups/{env}/{db}/{date}/…sql`, checksummed and its INSERT rows counted per table.
- ⚠️ A database is **unavailable for the few seconds to minutes its export runs** (Cloudflare limitation). That's why it runs at 02:00 UAE.
- **Retention:** default 30 days (7–365, set in Admin → Backups). The 3 newest successful backups per database are always kept.
- **Failure:** admin notification + email to `ADMIN_EMAILS` (production only). A failed export is retried twice.
- **Restore drill:** Admin → Backups → *Restore drill* imports a backup into the empty drill database and compares row counts per table. Run one after setup and then monthly. The drill database is wiped at the start of each drill; it's never a live database (enforced in code).
- **Off-platform copy:** download one backup a month (audit-logged) and keep it offline.

### Setup (one time per environment)
| Item | Where | Value |
|---|---|---|
| `CF_API_TOKEN` | Worker → Settings → Variables and Secrets, type **Secret** | Account API token `uaegtm-backups`, permission **Account → D1 → Edit** only |
| `CF_ACCOUNT_ID` | `wrangler.jsonc` var | Cloudflare account ID |
| `D1_DATABASE_IDS` | `wrangler.jsonc` var | Already set per environment |
| `RESTORE_DRILL_DB` + `RESTORE_DRILL_DB_ID` | `wrangler.jsonc` binding + var | `uaegtm-restore-drill-db` / `uaegtm-staging-restore-drill-db` (EU, empty, no migrations) |

Until everything is set, Admin → Backups lists what's missing and "Back up now" is disabled. Time Travel works regardless.

## Rollback: bad code (no database change)
Preferred: **revert the commit and push** (`git revert <sha>` → staging → `main`).
Emergency (site down): Cloudflare → Workers & Pages → `uaegtm` → **Deployments** → previous good version → **Rollback**, then immediately push a revert commit.
> This dashboard rollback is the **only** allowed manual production action, and only in an emergency. Never Retry a failed build.

## After any core-database restore: privacy suppressions (ADR-0008)
A restore puts the database back to an earlier moment, which could bring back people removed since then. Every suppression change is also kept in R2 (`privacy/suppression-journal/`) and the 15-minute cron re-applies anything the database is missing.
1. Before restoring, make sure customer sign-in is closed (Admin → System → Launch controls).
2. After restoring, wait for the next 15-minute run (or up to 15 minutes), then check the Worker log for "suppression journal replay" and Admin → System health → Suppression list.
3. Only then reopen sign-in.

## Restore: data damage, option A (Time Travel, preferred within 30 days)
1. Pick the moment: the build log bookmark (before a bad migration) or an ISO timestamp just before the damage.
2. Rehearse on staging if possible: `npx wrangler d1 time-travel restore uaegtm-staging-db --timestamp=<ISO> --env staging`.
3. Production (**founder approval required**; overwrites current state): `npx wrangler d1 time-travel restore uaegtm-db --bookmark=<bookmark>`. Same for `uaegtm-b2b-db` / `uaegtm-local-db` if affected.
4. The command prints the previous bookmark: keep it, it undoes the restore.
5. Push a commit that fixes the cause (e.g. removes the bad migration).

## Restore: option B (SQL backup, older than 30 days or a whole database lost)
Never import a backup into a live database. Restore into a **new** database, check it, then switch.
1. Admin → Backups → **Download** the backup. Check its SHA-256 matches the one shown (`shasum -a 256 file.sql`).
2. Create a new EU D1 database, e.g. `uaegtm-db-restored-YYYYMMDD`.
3. `npx wrangler d1 execute uaegtm-db-restored-YYYYMMDD --remote --file=file.sql`
4. Compare row counts against the backup's table counts in Admin → Backups.
5. **Founder approval**, then point the binding's `database_id` in `wrangler.jsonc` at the new database and push via staging → `main`. Keep the old database until the new one is verified in production.

## Manual export (before a risky one-off operation)
Admin → Backups → **Back up now**. It runs the same checked export as the nightly job.
