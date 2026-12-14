-- Phase 3.1 (ADR-0009): nightly backups also cover the identity database where it exists.
-- SQLite can't alter a CHECK, so the table is rebuilt. restore_drills references it, so it is rebuilt
-- too (child first pointing at the new table) so no reference is ever broken, even with existing
-- history. Rows, ids and history are kept unchanged.

PRAGMA defer_foreign_keys = true;

CREATE TABLE backup_runs_v2 (
  id          TEXT PRIMARY KEY,
  database    TEXT NOT NULL CHECK (database IN ('core','b2b','local','identity')),
  trigger     TEXT NOT NULL CHECK (trigger IN ('scheduled','manual')),
  status      TEXT NOT NULL CHECK (status IN ('running','succeeded','failed','expired')),
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  r2_key      TEXT UNIQUE,
  size_bytes  INTEGER,
  sha256      TEXT CHECK (sha256 IS NULL OR length(sha256) = 64),
  tables      TEXT CHECK (tables IS NULL OR json_valid(tables)),
  error       TEXT,
  created_by  TEXT NOT NULL
);
INSERT INTO backup_runs_v2 SELECT id, database, trigger, status, started_at, finished_at, r2_key, size_bytes, sha256, tables, error, created_by FROM backup_runs;

CREATE TABLE restore_drills_v2 (
  id          TEXT PRIMARY KEY,
  backup_id   TEXT NOT NULL REFERENCES backup_runs_v2(id),
  status      TEXT NOT NULL CHECK (status IN ('running','passed','failed')),
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  detail      TEXT CHECK (detail IS NULL OR json_valid(detail)),
  error       TEXT,
  created_by  TEXT NOT NULL
);
INSERT INTO restore_drills_v2 SELECT id, backup_id, status, started_at, finished_at, detail, error, created_by FROM restore_drills;

DROP TABLE restore_drills;
DROP TABLE backup_runs;
-- Renaming updates restore_drills_v2's reference to point at backup_runs.
ALTER TABLE backup_runs_v2 RENAME TO backup_runs;
ALTER TABLE restore_drills_v2 RENAME TO restore_drills;

CREATE INDEX idx_backup_runs_started ON backup_runs(started_at);
CREATE INDEX idx_backup_runs_db ON backup_runs(database, status, started_at);
CREATE INDEX idx_restore_drills_started ON restore_drills(started_at);
