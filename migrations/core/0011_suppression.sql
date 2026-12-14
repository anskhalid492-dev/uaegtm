-- Global suppression registry (Phase 2.6a, ADR-0008).
-- One registry for everything that must not be shown, revealed, exported, enriched or imported.
-- Personal identifiers (email, phone, LinkedIn, identity) are stored only as keyed hashes
-- (HMAC-SHA-256 with a secret key held in Worker secrets, versioned for rotation). Internal record
-- references (contact_id, source_record) are not personal data and are stored as-is.

CREATE TABLE suppression_registry (
  id           TEXT PRIMARY KEY,
  kind         TEXT NOT NULL CHECK (kind IN ('email','phone','linkedin','identity','contact_id','source_record')),
  -- 'hmac' = keyed hash (key_version says which key); 'sha256-legacy' = migrated from the old list.
  scheme       TEXT NOT NULL CHECK (scheme IN ('hmac','sha256-legacy','ref')),
  key_version  INTEGER,
  value_hash   TEXT CHECK (value_hash IS NULL OR length(value_hash) = 64),
  ref          TEXT CHECK (ref IS NULL OR length(ref) BETWEEN 3 AND 300),
  -- NULL = the whole record; otherwise a JSON array of field names (field-level suppression).
  fields       TEXT CHECK (fields IS NULL OR (json_valid(fields) AND json_type(fields) = 'array')),
  effect       TEXT NOT NULL CHECK (effect IN ('suppress','restrict')),
  restrict_until TEXT,
  basis        TEXT NOT NULL CHECK (basis IN ('removal_request','objection','restriction','consent_withdrawn','opt_out','legal','bounce','admin','legacy')),
  request_ref  TEXT,
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','lifted','superseded')),
  created_at   TEXT NOT NULL,
  created_by   TEXT NOT NULL,
  closed_at    TEXT,
  closed_by    TEXT,
  close_basis  TEXT,
  superseded_by TEXT,
  -- Identifier kinds carry a hash; reference kinds carry a ref.
  CHECK ((kind IN ('contact_id','source_record') AND scheme = 'ref' AND ref IS NOT NULL AND value_hash IS NULL)
      OR (kind NOT IN ('contact_id','source_record') AND scheme <> 'ref' AND value_hash IS NOT NULL AND ref IS NULL)),
  CHECK (scheme <> 'hmac' OR key_version IS NOT NULL),
  -- Temporary restrictions have an end date; permanent suppressions don't.
  CHECK ((effect = 'restrict') = (restrict_until IS NOT NULL)),
  -- Lifting needs who, when and a documented basis.
  CHECK (status = 'active' OR (closed_at IS NOT NULL AND closed_by IS NOT NULL AND close_basis IS NOT NULL AND length(close_basis) >= 3))
);
CREATE INDEX suppression_hash_idx ON suppression_registry (value_hash) WHERE status = 'active';
CREATE INDEX suppression_ref_idx ON suppression_registry (ref) WHERE status = 'active';
-- One active entry per identifier (and field set).
CREATE UNIQUE INDEX suppression_one_active ON suppression_registry (kind, scheme, COALESCE(key_version, 0), COALESCE(value_hash, ''), COALESCE(ref, ''), COALESCE(fields, '')) WHERE status = 'active';

-- Identifiers and decisions never change; only status moves forward (active → lifted/superseded).
CREATE TRIGGER suppression_registry_immutable BEFORE UPDATE OF id, kind, scheme, key_version, value_hash, ref, fields, effect, basis, created_at, created_by ON suppression_registry
BEGIN SELECT RAISE(ABORT, 'suppression_immutable'); END;
CREATE TRIGGER suppression_registry_forward_only BEFORE UPDATE OF status ON suppression_registry
WHEN OLD.status <> 'active'
BEGIN SELECT RAISE(ABORT, 'suppression_closed'); END;
CREATE TRIGGER suppression_registry_no_delete BEFORE DELETE ON suppression_registry
BEGIN SELECT RAISE(ABORT, 'suppression_no_delete'); END;

-- Append-only history (no personal data: hashes and references only).
CREATE TABLE suppression_events (
  seq            INTEGER PRIMARY KEY AUTOINCREMENT,
  suppression_id TEXT NOT NULL REFERENCES suppression_registry (id),
  action         TEXT NOT NULL CHECK (action IN ('applied','lifted','superseded','migrated','replayed')),
  actor          TEXT NOT NULL,
  reason         TEXT,
  at             TEXT NOT NULL
);
CREATE INDEX suppression_events_sid_idx ON suppression_events (suppression_id);
CREATE TRIGGER suppression_events_no_update BEFORE UPDATE ON suppression_events BEGIN SELECT RAISE(ABORT, 'suppression_events_append_only'); END;
CREATE TRIGGER suppression_events_no_delete BEFORE DELETE ON suppression_events BEGIN SELECT RAISE(ABORT, 'suppression_events_append_only'); END;

-- In-transaction privacy guard: a charge/reveal batch inserts one row computed from the registry;
-- if anything it touches is suppressed the trigger aborts the WHOLE batch (nothing charged).
CREATE TABLE privacy_guard (blocked INTEGER NOT NULL);
CREATE TRIGGER privacy_guard_check BEFORE INSERT ON privacy_guard
WHEN NEW.blocked <> 0
BEGIN SELECT RAISE(ABORT, 'suppressed'); END;
CREATE TRIGGER privacy_guard_never_store AFTER INSERT ON privacy_guard
BEGIN DELETE FROM privacy_guard; END;

-- ── Migration of the old list (0004 `suppressions`: unsalted SHA-256) ─────────────────────────
-- The original values aren't stored, so the old hashes can't be converted to keyed hashes.
-- Every row is kept as a 'sha256-legacy' entry (nothing discarded). When the same email/phone is
-- seen again (an import, a request), the service adds a keyed-hash entry and marks the legacy one
-- 'superseded'.
INSERT INTO suppression_registry (id, kind, scheme, value_hash, effect, basis, created_at, created_by)
SELECT id, kind, 'sha256-legacy', value_hash, 'suppress', 'legacy', created_at, created_by FROM suppressions;
INSERT INTO suppression_events (suppression_id, action, actor, reason, at)
SELECT id, 'migrated', 'migration 0011', COALESCE(reason, 'Migrated from the previous suppression list'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM suppressions;

-- Fail the migration (and therefore the deploy) unless every old row arrived.
CREATE TABLE _migration_0011_check (ok INTEGER NOT NULL CHECK (ok = 1));
INSERT INTO _migration_0011_check (ok)
SELECT (SELECT COUNT(*) FROM suppressions) = (SELECT COUNT(*) FROM suppression_registry WHERE scheme = 'sha256-legacy');
DROP TABLE _migration_0011_check;
DROP TABLE suppressions;
