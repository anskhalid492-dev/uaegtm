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
| `suppression_registry` (0011, replaced `suppressions`) | Global suppressions: kind (email / phone / linkedin / identity / contact_id / source_record), HMAC hash + key version (or record reference), optional field list, effect (suppress / restrict until a date), basis, status (active / lifted / superseded). Old rows kept as `sha256-legacy` | Read only through `src/lib/privacy/suppression.ts`. No edits or deletes (triggers); status only moves forward. Journalled to R2 |
| `suppression_events` (0011) | Append-only history: applied, lifted, superseded, migrated, replayed | Triggers reject UPDATE/DELETE |
| `privacy_guard` (0011) | Always empty. A charge batch inserts one computed row; the trigger aborts the batch if it touches a suppressed field | See ADR-0008 §8 |
| `admin_audit_log` | Append-only admin actions and sign-in attempts | IDs and field names only. Failed sign-ins are logged as `anonymous` (no typed email/password) |

## Customer authentication (0006, C-38)
Tables required by Better Auth 1.7.30, named by the library (camelCase, singular `user`); `src/lib/auth/schema.test.ts` fails if they drift from what the library expects. Customer sign-in only; admin sign-in uses none of them.

| Table | Holds | Notes |
|---|---|---|
| `user` | Customer: email (lower-case, unique), name, Google picture URL, `emailVerified` | Deleting a user deletes its sessions and accounts (cascade) |
| `session` | One row per signed-in device: token, expiry, IP, user agent | 30 days, refreshed daily; expired rows deleted nightly |
| `account` | Sign-in methods linked to a user (e.g. Google) | OAuth tokens encrypted at rest; no passwords |
| `verification` | Pending magic links | Token stored hashed; 15 min, single use; deleted nightly |
| `rateLimit` | Request counters per client IP and endpoint | Rows older than a day deleted nightly |

## Workspaces (0008, C-41, ADR-0006)
| Table | What it holds | Rules |
|---|---|---|
| `workspaces` | Name, slug, optional website/industry/size, main use, `status` active / suspended / deleted (+ reason, who, when) | Deleted is a soft delete: members lose access, pending invitations are revoked. Suspension reason is internal |
| `workspace_members` | (workspace, user) → role owner / admin / member | Triggers raise `last_owner` if a change would leave an active workspace without an owner, so concurrent requests can't bypass the rule |
| `invitations` | `kind` workspace (with role) or platform (private beta); email, `token_hash` (SHA-256 of a 32-byte random token), status pending / accepted / revoked / expired, 7-day expiry, send count | One pending invitation per (kind, workspace, email). Accepting is a conditional update, so a token works once |
| `customer_profiles` | Onboarding time, last workspace used | The last workspace is a preference only; membership is re-checked on every request |
| `workspace_events` | Workspace activity: who did what, to which target | Shown to admins; not shown to customers yet |
| `admin_notes` | Internal notes on customers and workspaces | Admin only; the audit log records that a note was added, not its text |

Future customer resources (subscription, credits, lists, saved searches, unlocks, exports, usage, API keys) carry `workspace_id` and are checked through `authorize()` in `src/lib/workspaces/service.ts`.

## Credits (0009, C-43, ADR-0007)
Invariants (checked by Admin → Credit management → Reconciliation): `credit_accounts.balance` = SUM(`credit_ledger.amount`) = SUM(active `credit_lots.remaining`); `credit_accounts.held` = SUM(`held_change`) = SUM(open `credit_holds.amount`).

| Table | What it holds | Rules |
|---|---|---|
| `credit_accounts` | Cached available balance and reserved credits per workspace; spending block and review flag | `CHECK (balance >= 0 AND held >= 0)` |
| `credit_lots` | Allocations: source (trial, monthly, annual, purchase, promotional, referral, admin grant, refund), granted, remaining, own `expires_at`, campaign, billing reference | Remaining never below 0 or above granted; a closed lot (expired/revoked) holds nothing and never reopens; expiry changes only while active (triggers) |
| `credit_ledger` | Append-only history: type, change to available (`amount`) and reserved (`held_change`), credits used (`charged`), balance after, actor, product, action, price version used, resource, reason, idempotency key + request hash, related entry, hold, lot, detail | `UNIQUE (workspace_id, idempotency_key)`; one refund/reversal per entry; UPDATE/DELETE rejected by triggers |
| `credit_lot_moves` | Which lots each entry took from or returned to | Append-only; lets releases and refunds go back to the original lots |
| `credit_holds` | Reservations for slow jobs with a heartbeat `deadline` | Closes once (trigger `hold_closed`); cleanup releases only past deadline + grace |
| `credit_actions` / `credit_prices` | Billable actions and their **versioned** prices (credits, description, enabled, test flag, effective date, reason, author) | Prices append-only; current = highest version already effective; seeded as disabled test values |
| `unlocks` | Workspace entitlements to an entity's field | Primary key (workspace, product, record type, record id, field): charged once, even under concurrency |
| `credit_member_limits` | Per-member spending on/off and monthly limit (foundation; owner screens later) | Enforced by the credit service |
| `credit_member_usage` | Per member, per UAE month: credits charged plus currently reserved (0010) | Triggers refuse increases past the member's monthly limit or while spending is off, so concurrent charges can't pass it |
| `credit_shortfalls` | Credits a chargeback couldn't recover | Never a negative balance; resolved by an admin with a note |
| `credit_failures` | Refused attempts (codes and IDs only) | Kept 90 days |
| `trial_attempts` | Every trial decision (granted, override, denied and why) | One automatic trial per person (unique partial index) |

Settings in `app_settings`: `credit_policies` (expiry rule per source, annual monthly drip, hold minutes, grace, max unlock fields) and `trial_settings` (off by default).

## Import job columns added in 0004
`workflow_instance` (running Workflow), `profile` (validation result, aggregates only), `report` (final import report), `progress` (live progress of the running step).

## Product databases (`B2B_DB`, `LOCAL_DB`)
Migrations `migrations/b2b`, `migrations/local` (0001_intake, identical for now):
- `staged_records`: one row per unique record per source (`UNIQUE(source_id, record_key)`), normalised `fields`, `extra` (unmapped columns, original headers), `content_hash` (tells updated from unchanged), `status = 'staged'` only (publishing is a later, explicit step).
- `import_checkpoints`: per job, run and file; written in the same transaction as the chunk's data.
- `job_keys`, `job_value_counts`: validation scratch data (exact duplicate counts and distributions), cleared after the import.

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
