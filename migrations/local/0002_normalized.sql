-- Local Business normalised schema (Phase 3.1, ADR-0009). Industry-independent: a gym, clinic, hotel or
-- workshop are all `locations` with categories and attributes. Global identities (organisations,
-- people, contact points) live in the identity database; rows here carry their global ids.
-- Records are drafts until a whole import batch is published; drafts are never searchable.

CREATE TABLE locations (
  id                TEXT PRIMARY KEY CHECK (id GLOB 'loc_*'),
  organization_id   TEXT,                      -- org_… in the identity DB
  origin_source_id  TEXT NOT NULL,
  origin_record_key TEXT NOT NULL,
  name              TEXT NOT NULL,
  name_normalized   TEXT NOT NULL,
  emirate_code      TEXT CHECK (emirate_code IS NULL OR emirate_code IN ('AE-AZ','AE-DU','AE-SH','AE-AJ','AE-UQ','AE-RK','AE-FU')),
  place_id          TEXT,                      -- geo_places.id in the core DB (NULL = in review)
  address           TEXT,
  street            TEXT,
  lat               REAL CHECK (lat IS NULL OR lat BETWEEN 22 AND 27),
  lng               REAL CHECK (lng IS NULL OR lng BETWEEN 51 AND 57),
  business_status   TEXT NOT NULL DEFAULT 'unknown' CHECK (business_status IN ('operational','temporarily_closed','permanently_closed','unknown')),
  description       TEXT,
  website           TEXT,
  domain            TEXT,
  publish_status    TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft','published','withdrawn')),
  batch_id          TEXT NOT NULL,
  rule_version      INTEGER NOT NULL,
  version           INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  CHECK ((lat IS NULL) = (lng IS NULL)),
  UNIQUE (origin_source_id, origin_record_key)
);
CREATE INDEX locations_org ON locations (organization_id);
CREATE INDEX locations_batch ON locations (batch_id, publish_status);
CREATE INDEX locations_place ON locations (place_id);

CREATE TABLE location_categories (
  location_id TEXT NOT NULL REFERENCES locations(id),
  node_id     TEXT NOT NULL,                    -- taxonomy_nodes.id in the core DB
  is_primary  INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  source_term TEXT,
  PRIMARY KEY (location_id, node_id)
);
CREATE UNIQUE INDEX location_categories_primary ON location_categories (location_id) WHERE is_primary = 1;
CREATE INDEX location_categories_node ON location_categories (node_id);

CREATE TABLE opening_hours (
  location_id TEXT NOT NULL REFERENCES locations(id),
  weekday     INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7), -- 1 = Monday
  opens       TEXT CHECK (opens IS NULL OR opens GLOB '[0-2][0-9]:[0-5][0-9]'),
  closes      TEXT CHECK (closes IS NULL OR closes GLOB '[0-2][0-9]:[0-5][0-9]'),
  is_24h      INTEGER NOT NULL DEFAULT 0 CHECK (is_24h IN (0,1)),
  closed      INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0,1)),
  PRIMARY KEY (location_id, weekday, opens)
);

CREATE TABLE social_profiles (
  location_id TEXT NOT NULL REFERENCES locations(id),
  network     TEXT NOT NULL CHECK (network IN ('facebook','instagram','linkedin','x','youtube','tiktok','pinterest','snapchat','telegram','other')),
  url         TEXT NOT NULL,
  handle      TEXT,
  page_kind   TEXT CHECK (page_kind IS NULL OR page_kind IN ('company','person','unknown')),
  PRIMARY KEY (location_id, network, url)
);

CREATE TABLE external_ids (
  location_id TEXT NOT NULL REFERENCES locations(id),
  system      TEXT NOT NULL,                    -- e.g. google_place_id, trade_licence:DED
  value       TEXT NOT NULL,
  PRIMARY KEY (system, value)
);
CREATE INDEX external_ids_location ON external_ids (location_id);

-- Industry-specific facts without schema changes (e.g. "has_pool" = true).
CREATE TABLE location_attributes (
  location_id TEXT NOT NULL REFERENCES locations(id),
  key         TEXT NOT NULL CHECK (key GLOB '[a-z]*' AND key NOT GLOB '*[^a-z0-9_]*'),
  value       TEXT NOT NULL,
  value_type  TEXT NOT NULL CHECK (value_type IN ('text','number','boolean','date')),
  source_id   TEXT NOT NULL,
  PRIMARY KEY (location_id, key, source_id)
);

-- Opportunity Finder inputs (e.g. no_website, has_tracking_tag). Observed facts, not scores.
CREATE TABLE location_signals (
  location_id TEXT NOT NULL REFERENCES locations(id),
  kind        TEXT NOT NULL,
  value       TEXT,
  observed_at TEXT NOT NULL,
  source_id   TEXT NOT NULL,
  PRIMARY KEY (location_id, kind, source_id)
);

-- Where every normalised value came from. Several sources may supply the same field; `selected`
-- marks the value shown, chosen by explicit rules (never simply the newest).
CREATE TABLE field_provenance (
  id                INTEGER PRIMARY KEY,
  location_id       TEXT NOT NULL REFERENCES locations(id),
  field             TEXT NOT NULL,
  source_id         TEXT NOT NULL,
  job_id            TEXT NOT NULL,
  staged_record_id  INTEGER NOT NULL,           -- staged_records.id (holds the source row)
  original_column   TEXT,
  rule_version      INTEGER NOT NULL,
  observed_at       TEXT NOT NULL,
  value_hash        TEXT,                       -- detects changes without storing the value twice
  licence_class     TEXT NOT NULL CHECK (licence_class IN ('permitted','restricted','uncertain')),
  privacy_class     TEXT NOT NULL CHECK (privacy_class IN ('none','possibly_personal','personal')),
  verification      TEXT NOT NULL DEFAULT 'unverified' CHECK (verification IN ('unverified','format_valid','verified','failed')),
  admin_correction  INTEGER NOT NULL DEFAULT 0 CHECK (admin_correction IN (0,1)),
  selected          INTEGER NOT NULL DEFAULT 0 CHECK (selected IN (0,1)),
  UNIQUE (location_id, field, source_id, staged_record_id)
);
CREATE INDEX field_provenance_location ON field_provenance (location_id, field);
CREATE UNIQUE INDEX field_provenance_selected ON field_provenance (location_id, field) WHERE selected = 1;

-- Normalise/match/publish progress per import (resumable; reconciled against the identity DB).
CREATE TABLE normalize_batches (
  batch_id     TEXT PRIMARY KEY,
  source_id    TEXT NOT NULL,
  job_id       TEXT NOT NULL,
  rule_version INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','normalized','failed','cancelled','published','withdrawn')),
  next_staged_id INTEGER NOT NULL DEFAULT 0,
  counts       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(counts)),
  error        TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

-- Denormalised search rows (published locations only; no contact values). Rebuilt in batches.
CREATE TABLE search_locations (
  location_id     TEXT PRIMARY KEY REFERENCES locations(id),
  name            TEXT NOT NULL,
  name_normalized TEXT NOT NULL,
  emirate_code    TEXT,
  place_id        TEXT,
  primary_node_id TEXT,
  node_ids        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(node_ids)),
  has_website     INTEGER NOT NULL DEFAULT 0,
  has_email       INTEGER NOT NULL DEFAULT 0,
  has_phone       INTEGER NOT NULL DEFAULT 0,
  has_whatsapp    INTEGER NOT NULL DEFAULT 0,
  social_networks TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(social_networks)),
  business_status TEXT,
  suppressed      INTEGER NOT NULL DEFAULT 0,
  updated_at      TEXT NOT NULL
);
CREATE INDEX search_locations_emirate ON search_locations (emirate_code, place_id);
CREATE INDEX search_locations_node ON search_locations (primary_node_id);
