-- Phase 3.2 (C-50): fewer billable writes and less storage per business, same information.
-- Measured before: ≈ 83 rows written per business in this database (index writes included), of which
-- field history ≈ 50 and opening hours ≈ 15. Every change below keeps the data; see ADR-0009 §9.
PRAGMA defer_foreign_keys = true;

-- 1. Opening hours and social profiles live on the business row (written anyway). Search uses the
--    denormalised search table; profile pages read the business row.
ALTER TABLE locations ADD COLUMN hours TEXT CHECK (hours IS NULL OR json_valid(hours));     -- [{d,o,c,h24,x}]
ALTER TABLE locations ADD COLUMN socials TEXT CHECK (socials IS NULL OR json_valid(socials)); -- [{n,u,h}]
-- Content fingerprint of the normalised record (keyed HMAC, not a plain hash): unchanged records are skipped.
ALTER TABLE locations ADD COLUMN record_hash TEXT;
UPDATE locations SET
  hours = (SELECT json_group_array(json_object('d', weekday, 'o', opens, 'c', closes, 'h24', is_24h, 'x', closed)) FROM opening_hours h WHERE h.location_id = locations.id),
  socials = (SELECT json_group_array(json_object('n', network, 'u', url, 'h', handle)) FROM social_profiles s WHERE s.location_id = locations.id);
DROP TABLE opening_hours;
DROP TABLE social_profiles;

-- 2. Field history: one row per business per source record (was one row per field). Per field:
--    original column, value fingerprint, licence and privacy class, verification. "selected" = this
--    source supplies the shown values (admin corrections in location_corrections still win).
--    Earlier versions of a changed record are archived to private R2 (history/…), not kept here.
CREATE TABLE location_provenance (
  location_id      TEXT NOT NULL REFERENCES locations(id),
  source_id        TEXT NOT NULL,
  staged_record_id INTEGER NOT NULL,
  job_id           TEXT NOT NULL,
  file_id          TEXT,
  row_number       INTEGER,
  rule_version     INTEGER NOT NULL,
  observed_at      TEXT NOT NULL,
  record_hash      TEXT NOT NULL,
  selected         INTEGER NOT NULL CHECK (selected IN (0,1)),
  fields           TEXT NOT NULL CHECK (json_valid(fields)), -- {field: {c, h, l, p, v}}
  updated_at       TEXT NOT NULL,
  PRIMARY KEY (location_id, source_id, staged_record_id)
) WITHOUT ROWID;
INSERT INTO location_provenance (location_id, source_id, staged_record_id, job_id, rule_version, observed_at, record_hash, selected, fields, updated_at)
  SELECT location_id, source_id, staged_record_id, MAX(job_id), MAX(rule_version), MAX(observed_at), 'migrated', MAX(selected),
         json_group_object(field, json_object('c', original_column, 'h', value_hash, 'l', licence_class, 'p', privacy_class, 'v', verification)), MAX(observed_at)
  FROM field_provenance WHERE source_id <> 'admin' GROUP BY location_id, source_id, staged_record_id;
DROP TABLE field_provenance;
-- One source supplies the shown values of a business (guaranteed by the database, as before per field).
CREATE UNIQUE INDEX location_provenance_selected ON location_provenance (location_id) WHERE selected = 1;

-- 3. Categories and external ids without a hidden rowid (one write per row instead of two).
CREATE TABLE location_categories_v2 (
  location_id TEXT NOT NULL REFERENCES locations(id),
  node_id     TEXT NOT NULL,
  is_primary  INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  source_term TEXT,
  PRIMARY KEY (location_id, node_id)
) WITHOUT ROWID;
INSERT INTO location_categories_v2 SELECT location_id, node_id, is_primary, source_term FROM location_categories;
DROP TABLE location_categories;
ALTER TABLE location_categories_v2 RENAME TO location_categories;
CREATE UNIQUE INDEX location_categories_primary ON location_categories (location_id) WHERE is_primary = 1;

CREATE TABLE external_ids_v2 (
  system      TEXT NOT NULL,
  value       TEXT NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id),
  PRIMARY KEY (system, value)
) WITHOUT ROWID;
INSERT INTO external_ids_v2 SELECT system, value, location_id FROM external_ids;
DROP TABLE external_ids;
ALTER TABLE external_ids_v2 RENAME TO external_ids;
CREATE INDEX external_ids_location ON external_ids (location_id);

-- 4. Indexes: drop what no query uses (checked with EXPLAIN QUERY PLAN); add what matching needs so
--    it stops scanning the whole table for every chunk.
DROP INDEX locations_org;
DROP INDEX locations_place;
CREATE INDEX locations_name ON locations (name_normalized);
CREATE INDEX locations_domain ON locations (domain) WHERE domain IS NOT NULL;
