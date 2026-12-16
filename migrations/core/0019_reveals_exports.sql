-- Phase 3.4 (C-56): contact reveals and on-demand exports.
--
-- 1. Unlocks of contact information are recorded per CONTACT POINT (product 'identity', record_type
--    'cp'), so the same email or phone is never charged twice in one workspace, whichever record or
--    product shows it (CLAUDE.md: global identity). SQLite can't change a CHECK in place: unlocks is
--    rebuilt (no table references it).
CREATE TABLE unlocks_v2 (
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  product      TEXT NOT NULL CHECK (product IN ('b2b','local','creator','identity')),
  record_type  TEXT NOT NULL,
  record_id    TEXT NOT NULL,
  field        TEXT NOT NULL,
  entry_id     TEXT NOT NULL REFERENCES credit_ledger (id),
  price_id     TEXT,
  unlocked_by  TEXT,
  unlocked_at  TEXT NOT NULL,
  PRIMARY KEY (workspace_id, product, record_type, record_id, field)
);
INSERT INTO unlocks_v2 SELECT workspace_id, product, record_type, record_id, field, entry_id, price_id, unlocked_by, unlocked_at FROM unlocks;
DROP TABLE unlocks;
ALTER TABLE unlocks_v2 RENAME TO unlocks;
CREATE INDEX unlocks_entry_idx ON unlocks (entry_id);

-- 2. Exports: audit metadata ONLY. No file, no CSV content, no contact value and no content hash is
--    ever stored (C-56 §2). `record_ids` holds record identifiers (ct_… / co_…) so the same export can
--    be streamed again for free and abuse can be reviewed; they expire with `valid_until`.
CREATE TABLE exports (
  id              TEXT PRIMARY KEY CHECK (id GLOB 'exp_*'),
  workspace_id    TEXT NOT NULL REFERENCES workspaces (id),
  user_id         TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  format          TEXT NOT NULL CHECK (format IN ('csv')),
  kind            TEXT NOT NULL CHECK (kind IN ('people','companies')),
  source          TEXT NOT NULL,                -- "list:lst_…" or "selection"
  fields          TEXT NOT NULL CHECK (json_valid(fields)),
  records_requested INTEGER NOT NULL CHECK (records_requested BETWEEN 0 AND 100000),
  records_included  INTEGER NOT NULL CHECK (records_included BETWEEN 0 AND 100000),
  records_excluded  INTEGER NOT NULL DEFAULT 0, -- suppressed or unavailable at confirmation
  record_ids      TEXT CHECK (record_ids IS NULL OR json_valid(record_ids)), -- identifiers only; NULL after expiry
  order_seed      INTEGER NOT NULL,
  credits_charged INTEGER NOT NULL DEFAULT 0,
  ledger_entry_id TEXT,                         -- credit_ledger id of the charge (NULL when nothing was charged)
  status          TEXT NOT NULL CHECK (status IN ('confirmed','downloaded','expired')),
  created_at      TEXT NOT NULL,
  valid_until     TEXT NOT NULL,
  UNIQUE (workspace_id, idempotency_key)
);
CREATE INDEX exports_workspace ON exports (workspace_id, created_at);
CREATE INDEX exports_user ON exports (user_id, created_at);

-- One row per download attempt. Outcome is what the SERVER observed: 'completed' = the last byte was
-- written and the stream closed (not proof the file was saved); 'interrupted' = the browser went away.
CREATE TABLE export_downloads (
  id            TEXT PRIMARY KEY,
  export_id     TEXT NOT NULL REFERENCES exports (id),
  workspace_id  TEXT NOT NULL,
  user_id       TEXT NOT NULL,
  started_at    TEXT NOT NULL,
  lease_until   TEXT NOT NULL,                  -- concurrency lease, renewed while streaming
  ended_at      TEXT,
  rows_written  INTEGER NOT NULL DEFAULT 0,
  rows_suppressed INTEGER NOT NULL DEFAULT 0,   -- left out because they became unavailable meanwhile
  outcome       TEXT NOT NULL DEFAULT 'streaming' CHECK (outcome IN ('streaming','completed','interrupted','failed'))
);
CREATE INDEX export_downloads_export ON export_downloads (export_id, started_at);
CREATE INDEX export_downloads_active ON export_downloads (workspace_id, lease_until) WHERE outcome = 'streaming';
