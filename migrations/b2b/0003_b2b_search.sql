-- B2B search index (Phase 3.3 step 1): People and Companies, same bounded design as Local Business
-- search (local/0006–0008; docs/architecture/search.md). Only PUBLISHED records are written here;
-- drafts never are. No contact values: presence flags only.
-- Indexes: one per filter that can drive a search in name order, nothing else (C-54: no unnecessary
-- indexes; keywords/technologies are not filterable yet).

CREATE TABLE search_people (
  doc            INTEGER PRIMARY KEY,
  contact_id     TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  sort_key       TEXT NOT NULL,
  title          TEXT,
  company_id     TEXT,
  company_name   TEXT,
  seniority      TEXT,
  function       TEXT,
  department     TEXT,
  country        TEXT,
  emirate        TEXT,
  place_id       TEXT,
  industry       TEXT,             -- the company's industry (normalised), for filtering people by industry
  size_band      TEXT,             -- the company's size band
  flags          INTEGER NOT NULL DEFAULT 0,
  index_hash     TEXT NOT NULL DEFAULT '',
  terms          TEXT NOT NULL DEFAULT '[]', -- keywords written for this doc (removed by primary key)
  visible        INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0,1)),
  updated_at     TEXT NOT NULL
);
CREATE INDEX search_people_sort ON search_people (sort_key, doc) WHERE visible = 1;
CREATE INDEX search_people_seniority ON search_people (seniority, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_people_function ON search_people (function, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_people_emirate ON search_people (emirate, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_people_company ON search_people (company_id, sort_key, doc) WHERE visible = 1; -- "people at this company"

-- Keywords of a person's name and job title, in name order (term, sort_key, doc).
CREATE TABLE search_people_words (
  term     TEXT NOT NULL,
  sort_key TEXT NOT NULL,
  doc      INTEGER NOT NULL,
  PRIMARY KEY (term, sort_key, doc)
) WITHOUT ROWID;

CREATE TABLE search_companies (
  doc            INTEGER PRIMARY KEY,
  company_id     TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  sort_key       TEXT NOT NULL,
  domain         TEXT,
  industry       TEXT,             -- normalised
  size_band      TEXT,
  employees      INTEGER,
  annual_revenue INTEGER,
  founded_year   INTEGER,
  company_type   TEXT,
  hq_country     TEXT,
  hq_emirate     TEXT,
  hq_place_id    TEXT,
  people         INTEGER NOT NULL DEFAULT 0, -- published contacts at this company
  flags          INTEGER NOT NULL DEFAULT 0,
  index_hash     TEXT NOT NULL DEFAULT '',
  terms          TEXT NOT NULL DEFAULT '[]',
  visible        INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0,1)),
  updated_at     TEXT NOT NULL
);
CREATE INDEX search_companies_sort ON search_companies (sort_key, doc) WHERE visible = 1;
CREATE INDEX search_companies_industry ON search_companies (industry, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_companies_size ON search_companies (size_band, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_companies_emirate ON search_companies (hq_emirate, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_companies_domain ON search_companies (domain) WHERE domain IS NOT NULL AND visible = 1;

CREATE TABLE search_companies_words (
  term     TEXT NOT NULL,
  sort_key TEXT NOT NULL,
  doc      INTEGER NOT NULL,
  PRIMARY KEY (term, sort_key, doc)
) WITHOUT ROWID;

-- Bumped by every batch that writes the index (cache keys; precomputed counts later).
CREATE TABLE search_b2b_state (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL DEFAULT 0);
INSERT INTO search_b2b_state (id, version) VALUES (1, 0);

-- Staging preview (never production): a synthetic batch published for admins to try the screens.
ALTER TABLE normalize_batches ADD COLUMN preview INTEGER NOT NULL DEFAULT 0 CHECK (preview IN (0,1));
