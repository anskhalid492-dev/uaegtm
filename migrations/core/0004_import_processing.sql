-- 0004: server-side validation and import runs (Phase 1B.4), and the suppression list.

-- The Cloudflare Workflow instance running the job's current validation or import.
ALTER TABLE import_jobs ADD COLUMN workflow_instance TEXT;
-- Profiling + validation result (aggregates only) and the final import report.
ALTER TABLE import_jobs ADD COLUMN profile TEXT CHECK (profile IS NULL OR json_valid(profile));
ALTER TABLE import_jobs ADD COLUMN report TEXT CHECK (report IS NULL OR json_valid(report));
-- Live progress of the running step: {run, rowsDone, bytesDone, bytesTotal, updatedAt}.
ALTER TABLE import_jobs ADD COLUMN progress TEXT CHECK (progress IS NULL OR json_valid(progress));

-- People who asked to be removed. Only SHA-256 hashes of normalised values are
-- stored, so the list itself holds no contact details. Every import checks it.
CREATE TABLE suppressions (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('email','phone','linkedin')),
  value_hash TEXT NOT NULL CHECK (length(value_hash) = 64),
  reason     TEXT,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  UNIQUE (kind, value_hash)
);
