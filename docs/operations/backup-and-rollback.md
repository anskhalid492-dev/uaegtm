# Backup & rollback

Status: **Confirmed** · Last reviewed: 2026-12-13 · Plan: Workers **Paid** · Decision: [ADR-0004](../decisions/ADR-0004-database-backups.md)

## What protects us
| Layer | Protection | Notes |
|---|---|---|
| Code | Git history on GitHub (`main`, `staging`) | Every deploy is a commit |
| Deploys | Failed builds never deploy | `npm run build` runs lint + typecheck + tests first |
| Worker versions | Cloudflare keeps previous versions | Dashboard rollback (below) |
| D1 layer 1 | **Time Travel**: restore any minute of the last **30 days** | Automatic on Paid ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/), checked 2026-12-12). A restore can itself be undone |
| D1 layer 2 | **Scheduled SQL backup files** of core, B2B and local (and identity where it exists) into private R2 | **Daily or monthly** at 02:00 UAE (cron `0 22 * * *` UTC), set in Admin → Backups (C-95). Defaults: production daily / 14 days; staging and development monthly (1st) / 62 days (C-52). SHA-256 + per-table row counts recorded |
| D1 (before migrations) | Production build logs a Time Travel bookmark before migrating | Restore to just before a bad migration |
| R2 | Raw import files are written once, never overwritten | Import IDs in the key |
| KV | None | Caches and limits only; rebuildable |

### Scheduled backups (Admin → Backups)
- Each database is exported with Cloudflare's D1 export API, streamed into R2 at `backups/{env}/{db}/{date}/…sql`, checksummed and its INSERT rows counted per table.
- ⚠️ A database is **unavailable for the few seconds to minutes its export runs** (Cloudflare limitation). That's why it runs at 02:00 UAE.
- **Frequency (C-95):** *Daily* starts a backup every night; *Monthly* only on the 1st (UAE date). One workflow instance per period (`backup-YYYY-MM-DD` or `backup-YYYY-MM`), so a repeated cron tick never starts a second one. The nightly maintenance (auth cleanup, identity checks) runs every night either way.
- **Retention:** 7–365 days, set in Admin → Backups (defaults above). The **2** newest successful backups per database are always kept.
- **Cost:** R2 includes 10 GB-month of storage and 1M Class A operations/month; then $0.015/GB-month (R2 pricing, checked 2026-12-22). Production today: ~70 KB per set, so 14 daily sets ≈ 1 MB. Revisit (monthly or weekly) once a full set nears ~1 GB or before real-data imports scale up.
- **Failure:** admin notification + email to `ADMIN_EMAILS` (production only). A failed export is retried twice.
- **Restore drill:** Admin → Backups → *Restore drill* imports a backup into the empty drill database and compares row counts per table. Run one after setup and then monthly. The drill database is emptied at the start of each drill (incrementally and paced to D1's limits, resumable; release audit H-4/H-5), and each drill also checks that no restored row points at a missing row; it's never a live database (enforced in code).
- **Off-platform copy:** download one backup a month (audit-logged) and keep it offline.

### Setup (one time per environment)
| Item | Where | Value |
|---|---|---|
| `CF_API_TOKEN` | Worker → Settings → Variables and Secrets, type **Secret** | One user API token per environment: `uaegtm-production-backup` / `uaegtm-staging-backup` (UAEGTM account only, **D1 → Edit** only, 1-year expiry, rotated 2026-12-21; the old shared `uaegtm-backup` was deleted). Never share one token between environments |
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
