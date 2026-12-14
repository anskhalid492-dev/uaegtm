-- Phase 3.0: reference data and data-management foundation (core DB, shared by every product).
-- Geography beyond the seven emirates and all taxonomy rows are DATA, edited in the admin; nothing
-- here is hardcoded in the application. Places are only added from a recorded reference source or by
-- an admin; this migration seeds no places.

-- Where reference data came from (e.g. a Dubai Pulse open dataset), with its licence.
CREATE TABLE reference_sources (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  publisher    TEXT,
  url          TEXT,
  licence      TEXT NOT NULL CHECK (length(licence) >= 2),
  retrieved_on TEXT CHECK (retrieved_on IS NULL OR retrieved_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  notes        TEXT,
  created_at   TEXT NOT NULL,
  created_by   TEXT NOT NULL
);

-- Cities, districts, areas, neighbourhoods and free zones, each inside one emirate, optionally inside
-- a parent place. Coordinates only when the source provides them.
CREATE TABLE geo_places (
  id              TEXT PRIMARY KEY,
  emirate_code    TEXT NOT NULL REFERENCES emirates(code),
  parent_id       TEXT REFERENCES geo_places(id),
  kind            TEXT NOT NULL CHECK (kind IN ('city','district','area','neighbourhood','free_zone')),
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
CREATE UNIQUE INDEX geo_places_name ON geo_places (emirate_code, kind, name_normalized);
CREATE UNIQUE INDEX geo_places_code ON geo_places (source_id, external_code) WHERE external_code IS NOT NULL;
CREATE INDEX geo_places_parent ON geo_places (parent_id);

-- Other ways a place is written: Arabic, transliterations, source spellings.
CREATE TABLE geo_aliases (
  id               TEXT PRIMARY KEY,
  place_id         TEXT NOT NULL REFERENCES geo_places(id),
  alias            TEXT NOT NULL CHECK (length(alias) BETWEEN 1 AND 200),
  alias_normalized TEXT NOT NULL,
  language         TEXT NOT NULL CHECK (language IN ('en','ar','other')),
  origin           TEXT NOT NULL CHECK (origin IN ('admin','reference','review')),
  created_at       TEXT NOT NULL,
  created_by       TEXT NOT NULL,
  UNIQUE (place_id, alias_normalized)
);
CREATE INDEX geo_aliases_norm ON geo_aliases (alias_normalized);

-- Industries (top level) and categories (any depth below). Merged nodes keep their row, pointing at
-- the node they were merged into, so old references stay explainable.
CREATE TABLE taxonomy_nodes (
  id          TEXT PRIMARY KEY,
  parent_id   TEXT REFERENCES taxonomy_nodes(id),
  kind        TEXT NOT NULL CHECK (kind IN ('industry','category')),
  name_en     TEXT NOT NULL CHECK (length(name_en) BETWEEN 1 AND 120),
  name_ar     TEXT,
  slug        TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  description TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','merged')),
  merged_into TEXT REFERENCES taxonomy_nodes(id),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  created_by  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT NOT NULL,
  CHECK ((kind = 'industry') = (parent_id IS NULL)),
  CHECK ((status = 'merged') = (merged_into IS NOT NULL)),
  CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX taxonomy_parent ON taxonomy_nodes (parent_id);

-- Source category terms (e.g. "Boxing gym") → a UAEGTM category, or deliberately ignored.
CREATE TABLE category_mappings (
  id              TEXT PRIMARY KEY,
  scheme          TEXT NOT NULL DEFAULT 'default',
  term            TEXT NOT NULL CHECK (length(term) BETWEEN 1 AND 200),
  term_normalized TEXT NOT NULL,
  action          TEXT NOT NULL CHECK (action IN ('map','ignore')),
  node_id         TEXT REFERENCES taxonomy_nodes(id),
  created_at      TEXT NOT NULL,
  created_by      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  updated_by      TEXT NOT NULL,
  CHECK ((action = 'map') = (node_id IS NOT NULL)),
  UNIQUE (scheme, term_normalized)
);
CREATE INDEX category_mappings_node ON category_mappings (node_id);

-- Per data source and source column: is it (possibly) personal, and may we use it? Rows exist only
-- where an admin confirmed a classification; otherwise the app shows its rule-based suggestion.
CREATE TABLE source_field_classes (
  source_id     TEXT NOT NULL REFERENCES data_sources(id),
  column_header TEXT NOT NULL,
  privacy_class TEXT NOT NULL CHECK (privacy_class IN ('none','possibly_personal','personal')),
  licence_class TEXT NOT NULL CHECK (licence_class IN ('permitted','restricted','uncertain')),
  note          TEXT,
  updated_at    TEXT NOT NULL,
  updated_by    TEXT NOT NULL,
  PRIMARY KEY (source_id, column_header)
);

-- Things a person must look at before data can be published. Never stores personal values: area and
-- category texts only; personal-capable fields are referenced by column name and counts.
CREATE TABLE review_items (
  id           TEXT PRIMARY KEY,
  source_id    TEXT NOT NULL REFERENCES data_sources(id),
  product      TEXT NOT NULL CHECK (product IN ('b2b','local','creator')),
  record_key   TEXT NOT NULL DEFAULT '',  -- '' = about the whole dataset
  record_label TEXT,                      -- business name, for display
  kind         TEXT NOT NULL CHECK (kind IN ('unknown_geography','unmapped_category','damaged_value','invalid_format','duplicate_candidate','branch_candidate','restricted_field','personal_field')),
  field        TEXT NOT NULL DEFAULT '',
  value        TEXT,
  detail       TEXT CHECK (detail IS NULL OR json_valid(detail)),
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
  resolution   TEXT,
  resolved_by  TEXT,
  resolved_at  TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  CHECK (status = 'open' OR (resolution IS NOT NULL AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL)),
  UNIQUE (source_id, kind, record_key, field)
);
CREATE INDEX review_items_queue ON review_items (status, kind, source_id);

-- Result of the latest "Run checks" per data source (aggregate counts only).
CREATE TABLE dataset_checks (
  source_id  TEXT PRIMARY KEY REFERENCES data_sources(id),
  job_id     TEXT,
  checked_at TEXT NOT NULL,
  checked_by TEXT NOT NULL,
  summary    TEXT NOT NULL CHECK (json_valid(summary))
);

-- ── Initial taxonomy (editable in Admin → Industries & categories) ─────────────────────────────
-- Industries: the founder's list (2026-12-14). Categories: only Fitness and wellness so far, built
-- from the category terms that actually occur in the UAE Fitness Centers source. Arabic names are
-- left empty (L8: no machine translation).
INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, slug, sort_order, created_at, created_by, updated_at, updated_by) VALUES
  ('ind-fitness',      NULL, 'industry', 'Fitness and wellness',        'fitness-wellness',        10,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-healthcare',   NULL, 'industry', 'Healthcare',                  'healthcare',              20,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-hospitality',  NULL, 'industry', 'Restaurants and hospitality', 'restaurants-hospitality', 30,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-real-estate',  NULL, 'industry', 'Real estate',                 'real-estate',             40,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-construction', NULL, 'industry', 'Construction',                'construction',            50,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-retail',       NULL, 'industry', 'Retail',                      'retail',                  60,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-automotive',   NULL, 'industry', 'Automotive',                  'automotive',              70,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-education',    NULL, 'industry', 'Education',                   'education',               80,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-professional', NULL, 'industry', 'Professional services',       'professional-services',   90,  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-financial',    NULL, 'industry', 'Financial services',          'financial-services',      100, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-manufacturing',NULL, 'industry', 'Manufacturing',               'manufacturing',           110, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-logistics',    NULL, 'industry', 'Logistics',                   'logistics',               120, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-technology',   NULL, 'industry', 'Technology',                  'technology',              130, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-beauty',       NULL, 'industry', 'Beauty and personal care',    'beauty-personal-care',    140, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('ind-other',        NULL, 'industry', 'Other local businesses',      'other-local-businesses',  150, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013');

INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, slug, sort_order, created_at, created_by, updated_at, updated_by) VALUES
  ('cat-gyms',          'ind-fitness', 'category', 'Gyms and fitness centres',      'gyms-fitness-centres',     10, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-martial-arts',  'ind-fitness', 'category', 'Boxing and martial arts',       'boxing-martial-arts',      20, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-yoga',          'ind-fitness', 'category', 'Yoga',                          'yoga',                     30, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-personal-train','ind-fitness', 'category', 'Personal training',             'personal-training',        40, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-group-fitness', 'ind-fitness', 'category', 'Fitness classes and programmes','fitness-classes-programmes',50, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-sports-clubs',  'ind-fitness', 'category', 'Sports clubs and facilities',   'sports-clubs-facilities',  60, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-spa-health',    'ind-fitness', 'category', 'Spa and health clubs',          'spa-health-clubs',         70, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('cat-nutrition',     'ind-fitness', 'category', 'Nutrition and weight management','nutrition-weight-management',80, '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013');

-- Mappings for source terms seen in the reference dataset. Terms outside fitness (Medical Center,
-- Education center, Business center, Medical certificate service, Children's camp) are deliberately
-- NOT mapped: they go to the review queue for a person to decide.
INSERT INTO category_mappings (id, term, term_normalized, action, node_id, created_at, created_by, updated_at, updated_by) VALUES
  ('map-gym',               'Gym',                      'gym',                      'map', 'cat-gyms',           '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-fitness-center',    'Fitness center',           'fitness center',           'map', 'cat-gyms',           '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-weightlifting',     'Weightlifting area',       'weightlifting area',       'map', 'cat-gyms',           '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-boxing-gym',        'Boxing gym',               'boxing gym',               'map', 'cat-martial-arts',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-karate-club',       'Karate club',              'karate club',              'map', 'cat-martial-arts',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-karate-school',     'Karate school',            'karate school',            'map', 'cat-martial-arts',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-kickboxing',        'Kickboxing school',        'kickboxing school',        'map', 'cat-martial-arts',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-yoga-studio',       'Yoga studio',              'yoga studio',              'map', 'cat-yoga',           '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-yoga-instructor',   'Yoga instructor',          'yoga instructor',          'map', 'cat-yoga',           '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-yoga-retreat',      'Yoga retreat center',      'yoga retreat center',      'map', 'cat-yoga',           '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-personal-trainer',  'Personal trainer',         'personal trainer',         'map', 'cat-personal-train', '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-women-pt',          'Women''s personal trainer','womens personal trainer',  'map', 'cat-personal-train', '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-aerobics',          'Aerobics instructor',      'aerobics instructor',      'map', 'cat-group-fitness',  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-boot-camp',         'Boot camp',                'boot camp',                'map', 'cat-group-fitness',  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-body-shaping',      'Body shaping class',       'body shaping class',       'map', 'cat-group-fitness',  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-indoor-cycling',    'Indoor cycling',           'indoor cycling',           'map', 'cat-group-fitness',  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-fitness-program',   'Physical fitness program', 'physical fitness program', 'map', 'cat-group-fitness',  '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-athletic-club',     'Athletic club',            'athletic club',            'map', 'cat-sports-clubs',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-sports-club',       'Sports club',              'sports club',              'map', 'cat-sports-clubs',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-swimming-pool',     'Swimming pool',            'swimming pool',            'map', 'cat-sports-clubs',   '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-spa-health',        'Spa and health club',      'spa and health club',      'map', 'cat-spa-health',     '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-dietitian',         'Dietitian',                'dietitian',                'map', 'cat-nutrition',      '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-nutritionist',      'Nutritionist',             'nutritionist',             'map', 'cat-nutrition',      '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013'),
  ('map-weight-loss',       'Weight loss service',      'weight loss service',      'map', 'cat-nutrition',      '2026-12-14T00:00:00Z', 'migration 0013', '2026-12-14T00:00:00Z', 'migration 0013');
