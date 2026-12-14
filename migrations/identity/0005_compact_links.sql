-- Phase 3.2 (C-50): fewer billable writes per business in the identity database, same information.
-- These three tables had a hidden rowid, a separate id key and a UNIQUE index saying the same thing,
-- so each row cost ~4 writes. Rebuilt WITHOUT ROWID with one key. Nothing references them, so the
-- rebuild is safe with existing rows (tested with data on real D1).
PRAGMA defer_foreign_keys = true;

-- Who uses a contact point: the natural key is the key (the old deterministic id was redundant).
CREATE TABLE contact_links_v2 (
  contact_point_id  TEXT NOT NULL REFERENCES contact_points(id),
  owner_type        TEXT NOT NULL CHECK (owner_type IN ('organization','person','location')),
  owner_ref         TEXT NOT NULL,
  role              TEXT NOT NULL DEFAULT 'main' CHECK (role IN ('main','branch','website','personal','other')),
  source_id         TEXT NOT NULL,
  source_record_key TEXT NOT NULL,
  valid_from        TEXT,
  valid_to          TEXT,
  created_at        TEXT NOT NULL,
  PRIMARY KEY (contact_point_id, owner_type, owner_ref, role)
) WITHOUT ROWID;
INSERT INTO contact_links_v2 SELECT contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, valid_from, valid_to, created_at FROM contact_links;
DROP TABLE contact_links;
ALTER TABLE contact_links_v2 RENAME TO contact_links;
CREATE INDEX contact_links_owner ON contact_links (owner_ref);

-- Match candidates: the id is derived from (kind, a, b), so the extra UNIQUE index added nothing.
CREATE TABLE match_candidates_v2 (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('possible_duplicate','possible_branch','conflicting_identity')),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('organization','person','location')),
  a_ref       TEXT NOT NULL,
  b_ref       TEXT NOT NULL,
  signals     TEXT NOT NULL CHECK (json_valid(signals)),
  confidence  REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','accepted','rejected')),
  decided_by  TEXT,
  decided_at  TEXT,
  reason      TEXT,
  created_at  TEXT NOT NULL,
  decision    TEXT CHECK (decision IS NULL OR decision IN ('not_related','branch','duplicate')),
  relationship_id TEXT,
  CHECK (a_ref < b_ref),
  CHECK (status = 'open' OR (decided_by IS NOT NULL AND decided_at IS NOT NULL AND reason IS NOT NULL))
) WITHOUT ROWID;
INSERT INTO match_candidates_v2 SELECT id, kind, entity_type, a_ref, b_ref, signals, confidence, status, decided_by, decided_at, reason, created_at, decision, relationship_id FROM match_candidates;
DROP TABLE match_candidates;
ALTER TABLE match_candidates_v2 RENAME TO match_candidates;
CREATE INDEX match_candidates_status ON match_candidates (status, kind, confidence);

-- Entity links: same columns and rules, without the hidden rowid.
CREATE TABLE entity_links_v2 (
  id                TEXT PRIMARY KEY,
  entity_type       TEXT NOT NULL CHECK (entity_type IN ('organization','person','location')),
  entity_ref        TEXT NOT NULL,
  source_id         TEXT NOT NULL,
  source_record_key TEXT NOT NULL,
  method            TEXT NOT NULL CHECK (method IN ('created','external_id','admin','review')),
  confidence        REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  reason            TEXT NOT NULL,
  decided_by        TEXT NOT NULL,
  decided_at        TEXT NOT NULL,
  unlinked_at       TEXT,
  unlinked_by       TEXT,
  unlink_reason     TEXT,
  CHECK ((unlinked_at IS NULL) = (unlinked_by IS NULL))
) WITHOUT ROWID;
INSERT INTO entity_links_v2 SELECT id, entity_type, entity_ref, source_id, source_record_key, method, confidence, reason, decided_by, decided_at, unlinked_at, unlinked_by, unlink_reason FROM entity_links;
DROP TABLE entity_links;
ALTER TABLE entity_links_v2 RENAME TO entity_links;
CREATE UNIQUE INDEX entity_links_active ON entity_links (entity_type, source_id, source_record_key) WHERE unlinked_at IS NULL;
CREATE INDEX entity_links_entity ON entity_links (entity_ref);
