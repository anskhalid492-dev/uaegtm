-- 0005: database backups to private R2, restore drills and platform settings (Phase 1B.5).

-- One row per backup of one database. The SQL dump lives in PRIVATE R2 under r2_key.
CREATE TABLE backup_runs (
  id          TEXT PRIMARY KEY,
  database    TEXT NOT NULL CHECK (database IN ('core','b2b','local')),
  trigger     TEXT NOT NULL CHECK (trigger IN ('scheduled','manual')),
  status      TEXT NOT NULL CHECK (status IN ('running','succeeded','failed','expired')),
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  r2_key      TEXT UNIQUE,
  size_bytes  INTEGER,
  sha256      TEXT CHECK (sha256 IS NULL OR length(sha256) = 64),
  -- Rows per table, counted from the dump file itself: {"table": n}.
  tables      TEXT CHECK (tables IS NULL OR json_valid(tables)),
  error       TEXT,
  created_by  TEXT NOT NULL
);
CREATE INDEX idx_backup_runs_started ON backup_runs(started_at);
CREATE INDEX idx_backup_runs_db ON backup_runs(database, status, started_at);

-- Proof that backups restore: a backup is imported into an empty drill database
-- and every table's row count is compared with the backup's own counts.
CREATE TABLE restore_drills (
  id          TEXT PRIMARY KEY,
  backup_id   TEXT NOT NULL REFERENCES backup_runs(id),
  status      TEXT NOT NULL CHECK (status IN ('running','passed','failed')),
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  -- Per table: {"table": {"expected": n, "actual": n}}.
  detail      TEXT CHECK (detail IS NULL OR json_valid(detail)),
  error       TEXT,
  created_by  TEXT NOT NULL
);
CREATE INDEX idx_restore_drills_started ON restore_drills(started_at);

-- Platform settings changed from the admin panel (JSON values, validated in code).
CREATE TABLE app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL CHECK (json_valid(value)),
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
