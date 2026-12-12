-- 0002: uaegtm-db becomes the CORE database (decision P-05 → C-30).
--
-- 1. Removes the provisional B2B tables from 0001. They were never used and hold
--    no rows in any environment. B2B / local schemas are designed after real
--    file profiling (Phase 1B.4) and will live in their own databases.
-- 2. Creates the data-operations foundation: data sources, import jobs and their
--    files and history, mapping templates, the admin audit log, and emirates.
--
-- Conventions: TEXT ids (UUID v4), ISO-8601 UTC timestamps as TEXT,
-- enums enforced with CHECK constraints, JSON stored as TEXT and validated in code.

PRAGMA defer_foreign_keys = true;

DROP TABLE IF EXISTS list_items;
DROP TABLE IF EXISTS lists;
DROP TABLE IF EXISTS reveals;
DROP TABLE IF EXISTS exports;
DROP TABLE IF EXISTS signals;
DROP TABLE IF EXISTS company_sources;
DROP TABLE IF EXISTS people;
DROP TABLE IF EXISTS companies;
DROP TABLE IF EXISTS suppressions;
DROP TABLE IF EXISTS free_zones;
DROP TABLE IF EXISTS data_sources;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS organizations;

-- ── Reference data ────────────────────────────────────────────────────────────

-- The seven emirates. Code = ISO 3166-2:AE subdivision code.
CREATE TABLE emirates (
  code       TEXT PRIMARY KEY CHECK (code IN ('AE-AZ','AE-DU','AE-SH','AE-AJ','AE-UQ','AE-RK','AE-FU')),
  name_en    TEXT NOT NULL UNIQUE,
  name_ar    TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL UNIQUE
);

INSERT INTO emirates (code, name_en, name_ar, sort_order) VALUES
  ('AE-AZ', 'Abu Dhabi',      'أبوظبي',      1),
  ('AE-DU', 'Dubai',          'دبي',         2),
  ('AE-SH', 'Sharjah',        'الشارقة',     3),
  ('AE-AJ', 'Ajman',          'عجمان',       4),
  ('AE-UQ', 'Umm Al Quwain',  'أم القيوين',  5),
  ('AE-RK', 'Ras Al Khaimah', 'رأس الخيمة',  6),
  ('AE-FU', 'Fujairah',       'الفجيرة',     7);

-- ── Data sources ──────────────────────────────────────────────────────────────

-- One row per database/file family we import. Records from a source can only be
-- published when an admin has approved its usage AND switched publishing on.
CREATE TABLE data_sources (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL COLLATE NOCASE UNIQUE,
  product           TEXT NOT NULL CHECK (product IN ('b2b','local','creator')),
  description       TEXT,
  owner             TEXT NOT NULL,
  collection_method TEXT NOT NULL,
  collected_on      TEXT CHECK (collected_on IS NULL OR collected_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  usage_permission  TEXT NOT NULL DEFAULT 'pending' CHECK (usage_permission IN ('pending','approved','restricted')),
  usage_notes       TEXT,
  publish_allowed   INTEGER NOT NULL DEFAULT 0 CHECK (publish_allowed IN (0,1)),
  refresh_cadence   TEXT NOT NULL DEFAULT 'one_off' CHECK (refresh_cadence IN ('one_off','monthly','quarterly','yearly','ad_hoc')),
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  -- Increases on every edit; saves are compare-and-set on it (no lost updates).
  version           INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  created_by        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  updated_by        TEXT NOT NULL,
  -- Publishing requires approved usage, enforced by the database itself.
  CHECK (publish_allowed = 0 OR usage_permission = 'approved')
);
CREATE INDEX idx_data_sources_product ON data_sources(product, status);

-- ── Column mapping templates (used from Phase 1B.3) ───────────────────────────

-- Saved, versioned column mappings. A new version is a new row; old versions stay
-- so past imports remain reproducible.
CREATE TABLE mapping_templates (
  id         TEXT PRIMARY KEY,
  source_id  TEXT REFERENCES data_sources(id),
  product    TEXT NOT NULL CHECK (product IN ('b2b','local','creator')),
  name       TEXT NOT NULL,
  version    INTEGER NOT NULL CHECK (version >= 1),
  mapping    TEXT NOT NULL CHECK (json_valid(mapping)),
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  UNIQUE (source_id, name, version)
);

-- ── Import jobs ───────────────────────────────────────────────────────────────

-- State machine (src/lib/imports/state.ts):
--   draft → uploaded → analyzing → mapping → validating → ready → processing → completed
--   any non-final state → failed | cancelled
-- `version` increases on every change; updates use compare-and-set on it so two
-- workers (or a duplicate queue delivery) can never both move the same job.
CREATE TABLE import_jobs (
  id                  TEXT PRIMARY KEY,
  source_id           TEXT NOT NULL REFERENCES data_sources(id),
  product             TEXT NOT NULL CHECK (product IN ('b2b','local','creator')),
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN
                        ('draft','uploaded','analyzing','mapping','validating','ready','processing','completed','failed','cancelled')),
  status_reason       TEXT,
  version             INTEGER NOT NULL DEFAULT 0,
  -- Random id of the operation that made the latest change (ties the history row to it).
  op_id               TEXT NOT NULL,
  mapping_template_id TEXT REFERENCES mapping_templates(id),
  rows_total          INTEGER,
  rows_processed      INTEGER,
  rows_rejected       INTEGER,
  rows_duplicate      INTEGER,
  rows_updated        INTEGER,
  rows_skipped        INTEGER,
  created_at          TEXT NOT NULL,
  created_by          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  started_at          TEXT,
  finished_at         TEXT
);
CREATE INDEX idx_import_jobs_created ON import_jobs(created_at DESC);
CREATE INDEX idx_import_jobs_status ON import_jobs(status);
CREATE INDEX idx_import_jobs_source ON import_jobs(source_id);

-- Uploaded files belonging to a job. The file itself lives in PRIVATE R2 under
-- `r2_key`; it is never served from a public URL.
CREATE TABLE import_files (
  id            TEXT PRIMARY KEY,
  job_id        TEXT NOT NULL REFERENCES import_jobs(id),
  r2_key        TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL CHECK (size_bytes >= 0),
  content_type  TEXT,
  sha256        TEXT CHECK (sha256 IS NULL OR length(sha256) = 64),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','uploaded','failed')),
  created_at    TEXT NOT NULL
);
CREATE INDEX idx_import_files_job ON import_files(job_id);

-- Append-only history of every job state change.
CREATE TABLE import_job_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id      TEXT NOT NULL REFERENCES import_jobs(id),
  at          TEXT NOT NULL,
  from_status TEXT,
  to_status   TEXT NOT NULL,
  actor       TEXT NOT NULL,
  detail      TEXT CHECK (detail IS NULL OR json_valid(detail))
);
CREATE INDEX idx_import_job_events_job ON import_job_events(job_id, id);

-- ── Admin audit log ───────────────────────────────────────────────────────────

-- Append-only record of administrative actions and sign-in attempts.
-- `detail` holds IDs and changed field names, never personal records or secrets.
CREATE TABLE admin_audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  at          TEXT NOT NULL,
  actor       TEXT NOT NULL,
  action      TEXT NOT NULL,
  target_type TEXT,
  target_id   TEXT,
  ip          TEXT,
  detail      TEXT CHECK (detail IS NULL OR json_valid(detail))
);
CREATE INDEX idx_admin_audit_at ON admin_audit_log(at);
CREATE INDEX idx_admin_audit_target ON admin_audit_log(target_type, target_id);
