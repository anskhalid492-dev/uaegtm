# ADR-0004: Database backups

Status: **Confirmed** (founder, 2026-12-13) · Phase 1B.5

## Context
D1 Time Travel restores any minute of the last 30 days (Workers Paid), but it lives inside D1 itself: it doesn't help with damage noticed after 30 days, a deleted database, or a need for an offline copy. Backups must be checked, not assumed: a backup nobody has restored is unproven.

## Decision
1. **Two layers.** Time Travel for recent mistakes; nightly SQL exports of core, B2B and local DBs into private R2 for everything else.
2. **Export path:** the Cloudflare D1 export REST API, called from a Workflow (`BACKUP_WORKFLOW`), authenticated with an account API token limited to **D1 Edit** (`CF_API_TOKEN`, Worker Secret). The Workers D1 binding can't export. Edit (not Read) is needed because the API's export and import endpoints both require it.
3. **Integrity:** the dump streams into R2 while its SHA-256 and per-table row counts are computed; size is checked against R2.
4. **Retention:** configurable 7–365 days (default 62 since 2026-12-16, i.e. two monthly files); the 2 newest successful backups per database are always kept.
5. **Restore drills:** a dedicated, always-empty drill database per environment. A drill imports a backup with the D1 import API and compares row counts per table. Code refuses to use a live database as the drill target.
6. **Schedule:** monthly, on the 1st at 02:00 UAE (founder, 2026-12-16; was daily). Time Travel gives 30-day point-in-time recovery on top. The nightly maintenance on the same Cron Trigger (privacy sweep, retention, reconciliation, auth cleanup) still runs every night. Failures alert admins (notification + email in production). Reason: uncompressed daily exports kept 30 days were projected at 60–90 GB of R2 at 600k records (10 GB included).

## Consequences
- During its export a database is briefly unavailable (Cloudflare limitation), hence the night-time schedule.
- A leaked `CF_API_TOKEN` could alter databases. Mitigation: Secret-only storage, single use site, Time Travel recovery, yearly rotation (security review O2).
- Backups stay in the same Cloudflare account; an offline monthly download covers account-level loss.

## Alternatives considered
- **`wrangler d1 export` in GitHub Actions:** needs the same token in GitHub, runs outside our audit log, and CI must never touch production (deployment rules). Rejected.
- **Exporting row by row through the binding:** slow for 1M+ rows, costs reads and doesn't produce a restorable schema. Rejected.
- **Time Travel only:** no protection beyond 30 days or for a deleted database. Rejected.
