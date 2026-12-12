-- Local Business database, 0001: intake (staged, unpublished) records and import bookkeeping.
-- The final Local Business schema is designed after profiling full real files
-- (Phase 3). Staged records keep every value, so nothing needs re-importing then.
-- Identical to migrations/b2b/0001_intake.sql; the two databases diverge later.

CREATE TABLE staged_records (
  id           INTEGER PRIMARY KEY,
  source_id    TEXT NOT NULL,
  -- Source-scoped identity used to prevent duplicates (e.g. "email:…", "place:…").
  record_key   TEXT NOT NULL,
  first_job_id TEXT NOT NULL,
  job_id       TEXT NOT NULL,
  file_id      TEXT NOT NULL,
  row_number   INTEGER NOT NULL,
  -- Normalised values of mapped fields, keyed by catalogue field (e.g. "person.email").
  fields       TEXT NOT NULL CHECK (json_valid(fields)),
  -- Columns kept as extra fields: original header → original value.
  extra        TEXT CHECK (extra IS NULL OR json_valid(extra)),
  content_hash TEXT NOT NULL,
  -- Records are never published automatically; publishing is a later, explicit step.
  status       TEXT NOT NULL DEFAULT 'staged' CHECK (status IN ('staged')),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  UNIQUE (source_id, record_key)
);
CREATE INDEX idx_staged_records_job ON staged_records(job_id);

-- Where each run (validate / import) of a job has got to, per file. Written in the
-- same transaction as the chunk's data, so a retried chunk is never applied twice.
CREATE TABLE import_checkpoints (
  job_id      TEXT NOT NULL,
  run         TEXT NOT NULL CHECK (run IN ('validate','import')),
  file_id     TEXT NOT NULL,
  next_offset INTEGER NOT NULL,
  rows_done   INTEGER NOT NULL,
  chunks_done INTEGER NOT NULL,
  counts      TEXT NOT NULL CHECK (json_valid(counts)),
  done        INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (job_id, run, file_id)
);

-- Record keys seen during a validation run (exact duplicate counting). Cleared after import.
CREATE TABLE job_keys (
  job_id     TEXT NOT NULL,
  record_key TEXT NOT NULL,
  PRIMARY KEY (job_id, record_key)
) WITHOUT ROWID;

-- Exact value distributions for the profiling report (emirate, category, city…).
CREATE TABLE job_value_counts (
  job_id TEXT NOT NULL,
  dim    TEXT NOT NULL,
  value  TEXT NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (job_id, dim, value)
) WITHOUT ROWID;
