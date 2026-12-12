-- 0003: chunked uploads, file analysis and job mappings (Phase 1B.3).
--
-- import_files is rebuilt (it has no rows in any environment yet) because SQLite
-- can't change CHECK constraints in place. New: file format, original vs converted
-- (XLSX → CSV made in the browser), upload state for resumable multipart uploads,
-- and the analysis summary (aggregates only, never row values).

PRAGMA defer_foreign_keys = true;

CREATE TABLE import_files_v3 (
  id            TEXT PRIMARY KEY,
  job_id        TEXT NOT NULL REFERENCES import_jobs(id),
  kind          TEXT NOT NULL DEFAULT 'original' CHECK (kind IN ('original','converted')),
  -- For a converted CSV: the original XLSX it was made from.
  derived_from  TEXT REFERENCES import_files(id),
  format        TEXT NOT NULL CHECK (format IN ('csv','xlsx')),
  r2_key        TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL CHECK (size_bytes >= 0),
  content_type  TEXT,
  -- SHA-256 computed by the admin's browser while uploading.
  sha256        TEXT CHECK (sha256 IS NULL OR length(sha256) = 64),
  status        TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading','uploaded','failed','cancelled')),
  upload_id     TEXT,
  part_size     INTEGER CHECK (part_size IS NULL OR part_size >= 5242880),
  analysis      TEXT CHECK (analysis IS NULL OR json_valid(analysis)),
  created_at    TEXT NOT NULL,
  uploaded_at   TEXT,
  CHECK (kind = 'original' OR derived_from IS NOT NULL)
);

INSERT INTO import_files_v3 (id, job_id, kind, derived_from, format, r2_key, original_name, size_bytes, content_type, sha256, status, created_at)
SELECT id, job_id, 'original', NULL,
       CASE WHEN lower(original_name) LIKE '%.xlsx' THEN 'xlsx' ELSE 'csv' END,
       r2_key, original_name, size_bytes, content_type, sha256,
       CASE status WHEN 'pending' THEN 'uploading' ELSE status END, created_at
FROM import_files;

DROP TABLE import_files;
ALTER TABLE import_files_v3 RENAME TO import_files;
CREATE INDEX idx_import_files_job ON import_files(job_id);

-- One row per uploaded part of a multipart upload (R2 needs every part's etag to
-- finish). A separate table so parts uploaded in parallel never overwrite each other.
CREATE TABLE import_file_parts (
  file_id     TEXT NOT NULL REFERENCES import_files(id),
  part_number INTEGER NOT NULL CHECK (part_number BETWEEN 1 AND 10000),
  etag        TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL CHECK (size_bytes > 0),
  uploaded_at TEXT NOT NULL,
  PRIMARY KEY (file_id, part_number)
);

-- The job's working column mapping (validated in code; saved as a template on request).
ALTER TABLE import_jobs ADD COLUMN mapping TEXT CHECK (mapping IS NULL OR json_valid(mapping));
