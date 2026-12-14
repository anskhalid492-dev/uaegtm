-- Phase 3.1 (P3-D10, P3-D11): more place types, category aliases, taxonomy version history, and the
-- founder-approved mappings for three of the five open source terms.

PRAGMA defer_foreign_keys = true;

-- ── Place types: add municipality, community and industrial area (table rebuild; SQLite can't alter a CHECK) ──
CREATE TABLE geo_places_v2 (
  id              TEXT PRIMARY KEY,
  emirate_code    TEXT NOT NULL REFERENCES emirates(code),
  parent_id       TEXT REFERENCES geo_places(id),
  kind            TEXT NOT NULL CHECK (kind IN ('city','municipality','district','community','area','neighbourhood','free_zone','industrial_area')),
  name_en         TEXT NOT NULL CHECK (length(name_en) BETWEEN 1 AND 200),
  name_ar         TEXT CHECK (name_ar IS NULL OR length(name_ar) <= 200),
  name_normalized TEXT NOT NULL,
  external_code   TEXT,
  lat             REAL CHECK (lat IS NULL OR lat BETWEEN 22 AND 27),
  lng             REAL CHECK (lng IS NULL OR lng BETWEEN 51 AND 57),
  source_id       TEXT REFERENCES reference_sources(id),
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  version         INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  created_by      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  updated_by      TEXT NOT NULL,
  CHECK (parent_id IS NULL OR parent_id <> id),
  CHECK ((lat IS NULL) = (lng IS NULL))
);
INSERT INTO geo_places_v2 SELECT id, emirate_code, parent_id, kind, name_en, name_ar, name_normalized, external_code, lat, lng, source_id, status, version, created_at, created_by, updated_at, updated_by FROM geo_places;
DROP TABLE geo_places;
ALTER TABLE geo_places_v2 RENAME TO geo_places;
CREATE UNIQUE INDEX geo_places_name ON geo_places (emirate_code, kind, name_normalized);
CREATE UNIQUE INDEX geo_places_code ON geo_places (source_id, external_code) WHERE external_code IS NOT NULL;
CREATE INDEX geo_places_parent ON geo_places (parent_id);
CREATE INDEX geo_places_norm ON geo_places (name_normalized);

-- ── Category aliases (other names for a category, e.g. "Gym" for "Gyms and fitness centres") ──
CREATE TABLE taxonomy_aliases (
  id               TEXT PRIMARY KEY,
  node_id          TEXT NOT NULL REFERENCES taxonomy_nodes(id),
  alias            TEXT NOT NULL CHECK (length(alias) BETWEEN 1 AND 120),
  alias_normalized TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  created_by       TEXT NOT NULL,
  UNIQUE (node_id, alias_normalized)
);
CREATE INDEX taxonomy_aliases_norm ON taxonomy_aliases (alias_normalized);

-- ── Taxonomy version history: every insert and change is kept, written by the database itself ──
CREATE TABLE taxonomy_history (
  seq      INTEGER PRIMARY KEY AUTOINCREMENT,
  node_id  TEXT NOT NULL,
  version  INTEGER NOT NULL,
  action   TEXT NOT NULL CHECK (action IN ('created','changed')),
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  at       TEXT NOT NULL,
  by       TEXT NOT NULL
);
CREATE INDEX taxonomy_history_node ON taxonomy_history (node_id, seq);
CREATE TRIGGER taxonomy_history_insert AFTER INSERT ON taxonomy_nodes
BEGIN
  INSERT INTO taxonomy_history (node_id, version, action, snapshot, at, by)
  VALUES (NEW.id, NEW.version, 'created', json_object('parent_id', NEW.parent_id, 'kind', NEW.kind, 'name_en', NEW.name_en, 'name_ar', NEW.name_ar, 'status', NEW.status, 'merged_into', NEW.merged_into, 'sort_order', NEW.sort_order), NEW.updated_at, NEW.updated_by);
END;
CREATE TRIGGER taxonomy_history_update AFTER UPDATE ON taxonomy_nodes
BEGIN
  INSERT INTO taxonomy_history (node_id, version, action, snapshot, at, by)
  VALUES (NEW.id, NEW.version, 'changed', json_object('parent_id', NEW.parent_id, 'kind', NEW.kind, 'name_en', NEW.name_en, 'name_ar', NEW.name_ar, 'status', NEW.status, 'merged_into', NEW.merged_into, 'sort_order', NEW.sort_order), NEW.updated_at, NEW.updated_by);
END;
CREATE TRIGGER taxonomy_history_append_only BEFORE UPDATE ON taxonomy_history BEGIN SELECT RAISE(ABORT, 'taxonomy_history_append_only'); END;
CREATE TRIGGER taxonomy_history_no_delete BEFORE DELETE ON taxonomy_history BEGIN SELECT RAISE(ABORT, 'taxonomy_history_append_only'); END;
-- Starting point for the history: the nodes that already exist.
INSERT INTO taxonomy_history (node_id, version, action, snapshot, at, by)
SELECT id, version, 'created', json_object('parent_id', parent_id, 'kind', kind, 'name_en', name_en, 'name_ar', name_ar, 'status', status, 'merged_into', merged_into, 'sort_order', sort_order), updated_at, updated_by FROM taxonomy_nodes;

-- ── P3-D11 (founder, 2026-12-14): three unambiguous terms. Business center and Children's camp stay in
-- review until the founder chooses between the proposed new industries and existing ones. ──
INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, slug, sort_order, created_at, created_by, updated_at, updated_by) VALUES
  ('cat-medical-centers',      'ind-healthcare', 'category', 'Medical Centers',                'medical-centers',                10, '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)'),
  ('cat-medical-certification','ind-healthcare', 'category', 'Medical Certification Services', 'medical-certification-services', 20, '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)'),
  ('cat-education-centers',    'ind-education',  'category', 'Education Centers',              'education-centers',              10, '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)');

INSERT INTO category_mappings (id, term, term_normalized, action, node_id, created_at, created_by, updated_at, updated_by) VALUES
  ('map-medical-center',       'Medical Center',              'medical center',              'map', 'cat-medical-centers',       '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)'),
  ('map-medical-certificate',  'Medical certificate service', 'medical certificate service', 'map', 'cat-medical-certification', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)'),
  ('map-education-center',     'Education center',            'education center',            'map', 'cat-education-centers',     '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)', '2026-12-14T12:00:00Z', 'migration 0014 (P3-D11)')
ON CONFLICT (scheme, term_normalized) DO NOTHING;
