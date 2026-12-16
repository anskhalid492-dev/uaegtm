-- Phase 3.4: B2B nightly consistency checks (reconciliation, privacy sweep, retention) and batch
-- withdrawal. Same shape as the Local Business operation runs (local/0004): counts and ids only.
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

-- Why a batch was withdrawn, by whom and when (the batch row keeps its history; nothing is deleted).
ALTER TABLE normalize_batches ADD COLUMN withdrawn_at TEXT;
ALTER TABLE normalize_batches ADD COLUMN withdrawn_by TEXT;
ALTER TABLE normalize_batches ADD COLUMN withdraw_reason TEXT;
