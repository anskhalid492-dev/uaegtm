-- Phase 3.1: results of the background checks across databases (reconciliation, privacy sweep,
-- retention), so the admin sees when each last ran and what it found. Counts and ids only.
CREATE TABLE operation_runs (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('reconcile','privacy_sweep','retention')),
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  status      TEXT NOT NULL CHECK (status IN ('running','ok','issues','failed')),
  summary     TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(summary)),
  actor       TEXT NOT NULL
);
CREATE INDEX operation_runs_kind ON operation_runs (kind, started_at);
