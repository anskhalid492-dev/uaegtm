# Core database schema

Status: **Confirmed** (2026-12-12, Phases 1B.2–1B.3) · Migrations: [`0002_core_data_operations.sql`](../../migrations/0002_core_data_operations.sql), [`0003_import_uploads.sql`](../../migrations/0003_import_uploads.sql) · Decisions: C-30, C-31

`uaegtm-db` (binding `DB`) is the **core** database: platform data, never intelligence records. B2B and local business records get their own databases once their schemas are designed from real file profiling (Phase 1B.4).

Migration 0002 removed the 13 provisional B2B tables from 0001. They had never held data in any environment.

## Tables
| Table | Purpose | Notes |
|---|---|---|
| `emirates` | The 7 emirates (EN/AR names, ISO 3166-2:AE code) | Seeded by the migration. Free zones and areas are added later from official lists, with their source recorded |
| `data_sources` | Every database we import: owner, collection method, date, usage permission, refresh cadence | `publish_allowed` can only be 1 when `usage_permission = 'approved'`, enforced by a CHECK constraint. Name unique (case-insensitive). Product fixed after creation. Saves are compare-and-set on `version` |
| `mapping_templates` | Saved column mappings, versioned (new version = new row) | Used from 1B.3 |
| `import_jobs` | One import run: status, counts, timestamps, working `mapping` (JSON) | State machine below. Compare-and-set on `version`; `op_id` ties history rows to the exact change |
| `import_files` | Files of a job; the bytes live in **private** R2 under `imports/<job>/<file>/<kind>.<format>` | Never served from a public URL. `kind` = original or converted (CSV made from an XLSX, linked by `derived_from`). Upload state (`upload_id`, `part_size`), SHA-256 from the browser, `analysis` (aggregates only, validated on the server) |
| `import_file_parts` | One row per stored part of an in-progress multipart upload | Lets uploads resume; deleted when the file completes |
| `import_job_events` | Append-only status history per job | Written in the same transaction as the change, only if it applied |
| `admin_audit_log` | Append-only admin actions and sign-in attempts | IDs and field names only. Failed sign-ins are logged as `anonymous` (no typed email/password) |

## Import job states
```
draft → uploaded → analyzing → mapping → validating → ready → processing → completed
validating → mapping · ready → mapping · failed → ready (retry)
any unfinished state → failed | cancelled
```
Code: `src/lib/imports/state.ts` (rules), `src/lib/imports/repo.ts` (compare-and-set). Two simultaneous attempts to make the same change (such as a duplicate queue delivery) produce exactly one winner. Queue-driven processing is wired up in 1B.4, when there is real processing to run.

## Conventions
- IDs: UUID v4 text. `admin_audit_log` and `import_job_events` use integer ids (append-only, ordered).
- Timestamps: ISO-8601 UTC text. The admin shows UAE time (Asia/Dubai).
- Enums: CHECK constraints in SQL plus matching TypeScript unions.
- JSON columns: `json_valid` CHECK; parsed and validated in code.
- Tests run the real migrations on SQLite (`src/lib/db/sqlite-d1.testutil.ts`), so constraints are tested, not mocked.
