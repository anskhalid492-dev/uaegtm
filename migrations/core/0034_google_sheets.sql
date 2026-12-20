-- Google Sheets exports (C-91).
-- 1. exports: new destination format 'google_sheets', new kind 'businesses' (local business details, no
--    contact columns) and an admin refund marker. SQLite can't alter a CHECK, so the table is rebuilt;
--    export_downloads references it and is rebuilt too (child first, pointing at the new table), so no
--    reference is ever broken, even with existing history. Rows, ids and history are kept unchanged.
-- 2. google_connections: one Google account per member per workspace. The refresh token is stored only
--    AES-GCM encrypted (AI_CONFIG_KEY_n family, like the Slack webhook); access tokens are never stored.
-- 3. export_deliveries: where a confirmed export goes in Google Sheets and how far the background
--    delivery got. Ids, names and counts only: no cell values are ever stored.

PRAGMA defer_foreign_keys = true;

CREATE TABLE exports_v2 (
  id              TEXT PRIMARY KEY CHECK (id GLOB 'exp_*'),
  workspace_id    TEXT NOT NULL REFERENCES workspaces (id),
  user_id         TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  format          TEXT NOT NULL CHECK (format IN ('csv','google_sheets')),
  kind            TEXT NOT NULL CHECK (kind IN ('people','companies','businesses')),
  source          TEXT NOT NULL,                -- "list:lst_…", "selection" or "search"
  fields          TEXT NOT NULL CHECK (json_valid(fields)),
  records_requested INTEGER NOT NULL CHECK (records_requested BETWEEN 0 AND 100000),
  records_included  INTEGER NOT NULL CHECK (records_included BETWEEN 0 AND 100000),
  records_excluded  INTEGER NOT NULL DEFAULT 0,
  record_ids      TEXT CHECK (record_ids IS NULL OR json_valid(record_ids)),
  order_seed      INTEGER NOT NULL,
  credits_charged INTEGER NOT NULL DEFAULT 0,
  ledger_entry_id TEXT,
  status          TEXT NOT NULL CHECK (status IN ('confirmed','downloaded','expired')),
  created_at      TEXT NOT NULL,
  valid_until     TEXT NOT NULL,
  refunded_at     TEXT,                         -- set when an admin refunded the charge (ledger refund)
  UNIQUE (workspace_id, idempotency_key)
);
INSERT INTO exports_v2 (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, records_excluded, record_ids, order_seed, credits_charged, ledger_entry_id, status, created_at, valid_until)
  SELECT id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, records_excluded, record_ids, order_seed, credits_charged, ledger_entry_id, status, created_at, valid_until FROM exports;

CREATE TABLE export_downloads_v2 (
  id            TEXT PRIMARY KEY,
  export_id     TEXT NOT NULL REFERENCES exports_v2 (id),
  workspace_id  TEXT NOT NULL,
  user_id       TEXT NOT NULL,
  started_at    TEXT NOT NULL,
  lease_until   TEXT NOT NULL,
  ended_at      TEXT,
  rows_written  INTEGER NOT NULL DEFAULT 0,
  rows_suppressed INTEGER NOT NULL DEFAULT 0,
  outcome       TEXT NOT NULL DEFAULT 'streaming' CHECK (outcome IN ('streaming','completed','interrupted','failed'))
);
INSERT INTO export_downloads_v2 SELECT id, export_id, workspace_id, user_id, started_at, lease_until, ended_at, rows_written, rows_suppressed, outcome FROM export_downloads;

DROP TABLE export_downloads;
DROP TABLE exports;
-- Renaming updates export_downloads_v2's reference to point at exports.
ALTER TABLE exports_v2 RENAME TO exports;
ALTER TABLE export_downloads_v2 RENAME TO export_downloads;

CREATE INDEX exports_workspace ON exports (workspace_id, created_at);
CREATE INDEX exports_user ON exports (user_id, created_at);
CREATE INDEX exports_valid_until ON exports (valid_until) WHERE status <> 'expired';
CREATE INDEX export_downloads_export ON export_downloads (export_id, started_at);
CREATE INDEX export_downloads_active ON export_downloads (workspace_id, lease_until) WHERE outcome = 'streaming';
CREATE INDEX export_downloads_user_active ON export_downloads (user_id, lease_until) WHERE outcome = 'streaming';

CREATE TABLE google_connections (
  id                TEXT PRIMARY KEY CHECK (id GLOB 'gc_*'),
  workspace_id      TEXT NOT NULL REFERENCES workspaces (id),
  user_id           TEXT NOT NULL,
  google_sub        TEXT NOT NULL,              -- Google's stable account id
  google_email      TEXT,
  scopes            TEXT NOT NULL CHECK (json_valid(scopes)),
  refresh_token_enc TEXT,                       -- NULL once disconnected or found invalid
  key_version       INTEGER,
  status            TEXT NOT NULL CHECK (status IN ('active','invalid','disconnected')),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  last_ok_at        TEXT,
  last_error        TEXT,                       -- a short code, never a token or a Google response body
  ended_at          TEXT,
  ended_by          TEXT,                       -- "customer:<user>", "admin:<email>", "system:revoked"
  CHECK ((status = 'active') = (refresh_token_enc IS NOT NULL))
);
CREATE UNIQUE INDEX google_connections_one_active ON google_connections (workspace_id, user_id) WHERE status = 'active';
CREATE INDEX google_connections_sub ON google_connections (google_sub) WHERE status = 'active';
CREATE INDEX google_connections_workspace ON google_connections (workspace_id, updated_at);

CREATE TABLE export_deliveries (
  id                TEXT PRIMARY KEY CHECK (id GLOB 'dlv_*'),
  export_id         TEXT NOT NULL UNIQUE REFERENCES exports (id),
  workspace_id      TEXT NOT NULL,
  user_id           TEXT NOT NULL,
  connection_id     TEXT NOT NULL REFERENCES google_connections (id),
  mode              TEXT NOT NULL CHECK (mode IN ('new_spreadsheet','new_sheet','append','replace')),
  spreadsheet_id    TEXT,                       -- set once known (created, or picked by the customer)
  spreadsheet_title TEXT NOT NULL,
  sheet_title       TEXT NOT NULL,
  sheet_id          INTEGER,
  start_row         INTEGER,                    -- first row this export writes (1-based); fixed once set
  header            INTEGER NOT NULL DEFAULT 1 CHECK (header IN (0,1)), -- whether row start_row is the header
  next_index        INTEGER NOT NULL DEFAULT 0, -- records processed so far
  next_row          INTEGER,                    -- next row to write
  rows_written      INTEGER NOT NULL DEFAULT 0,
  rows_left_out     INTEGER NOT NULL DEFAULT 0, -- became unavailable (suppressed, withdrawn) meanwhile
  status            TEXT NOT NULL CHECK (status IN ('queued','writing','delivered','failed')),
  attempts          INTEGER NOT NULL DEFAULT 0,
  next_attempt_at   TEXT,
  lease_until       TEXT,
  last_error        TEXT,                       -- a short code (see src/lib/integrations/google/delivery.ts)
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  delivered_at      TEXT
);
CREATE INDEX export_deliveries_pending ON export_deliveries (status, next_attempt_at) WHERE status IN ('queued','writing');
CREATE INDEX export_deliveries_workspace ON export_deliveries (workspace_id, created_at);
