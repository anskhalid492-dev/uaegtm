-- B2B Intelligence entities (Phase 3.3; schema approved C-54, docs/architecture/b2b-schema.md).
-- Professional contacts and companies, each stored once; a contact's row is its identity (no
-- identity-database person). Contact points (emails, phones) stay in the identity database.
-- Indexes only where a query uses them (noted per index).

-- Normalisation runs (same lifecycle as the local database's normalize_batches).
CREATE TABLE normalize_batches (
  batch_id       TEXT PRIMARY KEY,
  source_id      TEXT NOT NULL,
  job_id         TEXT NOT NULL,
  rule_version   INTEGER NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('running','normalized','failed','cancelled','published','withdrawn')),
  next_staged_id INTEGER NOT NULL DEFAULT 0,
  counts         TEXT NOT NULL CHECK (json_valid(counts)),
  error          TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

-- Keywords and technologies: a dictionary; companies hold the ids (structured, filterable later
-- with one INSERT … SELECT into an index table; no filter index until approved, C-54 B). Small
-- sequential ids: a company holds ~35, so their length matters for storage.
CREATE TABLE tags (
  id    INTEGER PRIMARY KEY,
  kind  TEXT NOT NULL CHECK (kind IN ('keyword','technology')),
  name  TEXT NOT NULL, -- normalised
  label TEXT NOT NULL, -- as first seen
  UNIQUE (kind, name)  -- lookup on import
);

CREATE TABLE companies (
  id                TEXT PRIMARY KEY CHECK (id GLOB 'co_*'),
  name              TEXT NOT NULL,       -- as given
  name_normalized   TEXT NOT NULL,       -- legal suffixes removed, for matching only
  alt_name          TEXT,                -- another name the source gives (e.g. "Company Name for Emails") when it differs
  domain            TEXT,                -- normalised; NOT unique: groups and subsidiaries can share one
  linkedin_slug     TEXT,                -- from linkedin.com/company/<slug>
  website           TEXT,
  industry          TEXT,                -- as given
  industry_code     TEXT,                -- taxonomy node when mapped
  sub_industry_code TEXT,                -- only when a source provides it
  employees         INTEGER,             -- as given
  size_band         TEXT,                -- derived from employees
  annual_revenue    INTEGER,             -- as reported (currency not stated by the source)
  founded_year      INTEGER,
  company_type      TEXT,
  hq_country        TEXT,                -- ISO-2 when recognised
  hq_emirate        TEXT,
  hq_place_id       TEXT,
  hq_city           TEXT,                -- as given
  hq_address        TEXT,
  description       TEXT,
  socials           TEXT CHECK (socials IS NULL OR json_valid(socials)),
  tag_ids           TEXT CHECK (tag_ids IS NULL OR json_valid(tag_ids)),
  organization_id   TEXT,                -- identity organisation, only when linked (e.g. to a local business)
  record_hash       TEXT,
  publish_status    TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft','published','withdrawn')),
  duplicate_of      TEXT REFERENCES companies(id),
  batch_id          TEXT,
  rule_version      INTEGER NOT NULL,
  version           INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
-- Not unique: a profile URL shared by two entities whose names disagree is a review case, not a merge.
CREATE INDEX companies_linkedin ON companies (linkedin_slug) WHERE linkedin_slug IS NOT NULL;      -- matching
CREATE INDEX companies_domain ON companies (domain) WHERE domain IS NOT NULL;                     -- matching
CREATE INDEX companies_name ON companies (name_normalized);                                       -- review groups

CREATE TABLE contacts (
  id                  TEXT PRIMARY KEY CHECK (id GLOB 'ct_*'),
  first_name          TEXT,
  last_name           TEXT,
  full_name           TEXT NOT NULL,
  name_normalized     TEXT NOT NULL,
  linkedin_slug       TEXT,              -- from linkedin.com/in/<slug>
  company_id          TEXT REFERENCES companies(id), -- current company
  title               TEXT,              -- as given
  title_normalized    TEXT,
  seniority           TEXT,              -- code
  seniority_method    TEXT CHECK (seniority_method IN ('source','rule')),
  function            TEXT,
  function_method     TEXT CHECK (function_method IN ('source','rule')),
  department          TEXT,
  department_method   TEXT CHECK (department_method IN ('source','rule')),
  country             TEXT,
  emirate             TEXT,
  place_id            TEXT,
  city                TEXT,              -- as given
  email_status_source TEXT,              -- what the source reported, never UAEGTM's verification
  role_seen_from      TEXT NOT NULL,     -- when our files first showed the current company + title
  first_seen_at       TEXT NOT NULL,     -- when our source files first showed this person
  last_seen_at        TEXT NOT NULL,     -- … and last showed them (not employment dates)
  origin_source_id    TEXT NOT NULL,     -- compact source key
  origin_record_key   TEXT NOT NULL,
  record_hash         TEXT,
  publish_status      TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft','published','withdrawn')),
  duplicate_of        TEXT REFERENCES contacts(id),
  batch_id            TEXT,
  rule_version        INTEGER NOT NULL,
  version             INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  UNIQUE (origin_source_id, origin_record_key)                                                     -- re-imports
);
CREATE INDEX contacts_linkedin ON contacts (linkedin_slug) WHERE linkedin_slug IS NOT NULL;         -- matching
CREATE INDEX contacts_company ON contacts (company_id);                                           -- company's contacts
CREATE INDEX contacts_batch ON contacts (batch_id);                                               -- publish, retention

-- Earlier roles, written only when a later source file shows a different company or title.
-- Dates are when our files showed the role (seen_from / seen_until), never hire or leave dates.
CREATE TABLE employment_history (
  contact_id  TEXT NOT NULL REFERENCES contacts(id),
  seen_from   TEXT NOT NULL,
  seen_until  TEXT NOT NULL,
  company_id  TEXT REFERENCES companies(id),
  title       TEXT,
  source_id   TEXT NOT NULL,
  PRIMARY KEY (contact_id, seen_from)
) WITHOUT ROWID;

-- Attribution per entity and source record; per-field detail in private R2 (as local 0009).
CREATE TABLE b2b_provenance (
  entity_type      TEXT NOT NULL CHECK (entity_type IN ('contact','company')),
  entity_id        TEXT NOT NULL,
  source_id        TEXT NOT NULL,
  staged_record_id INTEGER NOT NULL,
  job_id           TEXT NOT NULL,
  file_id          TEXT,
  row_number       INTEGER,
  rule_version     INTEGER NOT NULL,
  observed_at      TEXT NOT NULL,
  record_hash      TEXT NOT NULL,
  selected         INTEGER NOT NULL CHECK (selected IN (0,1)),
  -- How this source record was attached: its own record, or joined to an existing entity by an exact
  -- LinkedIn profile or work email plus a similar name (never by name alone).
  link_method      TEXT NOT NULL DEFAULT 'own' CHECK (link_method IN ('own','linkedin','email','domain')),
  detail_part      INTEGER,
  restricted       INTEGER NOT NULL DEFAULT 0,
  updated_at       TEXT NOT NULL,
  PRIMARY KEY (entity_type, entity_id, source_id, staged_record_id)
) WITHOUT ROWID;

-- Admin corrections win over every source and survive re-imports.
CREATE TABLE b2b_corrections (
  entity_type  TEXT NOT NULL CHECK (entity_type IN ('contact','company')),
  entity_id    TEXT NOT NULL,
  field        TEXT NOT NULL,
  value        TEXT,
  reason       TEXT NOT NULL,
  corrected_by TEXT NOT NULL,
  corrected_at TEXT NOT NULL,
  PRIMARY KEY (entity_type, entity_id, field)
) WITHOUT ROWID;
