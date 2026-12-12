-- uaegtm core schema (D1 / SQLite). See CLAUDE.md sections 2, 3 and 5.
-- Timestamps are ISO-8601 UTC text. IDs are text (UUIDs / prefixed ids).

CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  credits_balance INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner','admin','member')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);
CREATE INDEX idx_users_org ON users(organization_id);

CREATE TABLE data_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,            -- api | registry | manual | partner
  terms_url TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE free_zones (
  id TEXT PRIMARY KEY,           -- e.g. 'dmcc'
  name TEXT NOT NULL,
  emirate TEXT NOT NULL CHECK (emirate IN ('abu_dhabi','dubai','sharjah','ajman','umm_al_quwain','ras_al_khaimah','fujairah'))
);

CREATE TABLE companies (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  name_normalized TEXT NOT NULL,
  domain TEXT,
  website TEXT,
  emirate TEXT CHECK (emirate IN ('abu_dhabi','dubai','sharjah','ajman','umm_al_quwain','ras_al_khaimah','fujairah')),
  jurisdiction_type TEXT CHECK (jurisdiction_type IN ('mainland','free_zone','offshore')),
  free_zone_id TEXT REFERENCES free_zones(id),
  license_number TEXT,
  issuing_authority TEXT,
  trn TEXT CHECK (trn IS NULL OR length(trn) = 15),
  industry_code TEXT,
  employee_range TEXT,
  founded_year INTEGER,
  linkedin_url TEXT,
  phone_e164 TEXT,
  address TEXT,
  last_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX idx_companies_domain ON companies(domain) WHERE domain IS NOT NULL;
CREATE INDEX idx_companies_name_norm ON companies(name_normalized);
CREATE INDEX idx_companies_filters ON companies(emirate, jurisdiction_type, industry_code);

CREATE TABLE people (
  id TEXT PRIMARY KEY,
  company_id TEXT REFERENCES companies(id),
  full_name_en TEXT NOT NULL,
  full_name_ar TEXT,
  name_normalized TEXT NOT NULL,
  title TEXT,
  seniority TEXT,
  department TEXT,
  linkedin_url TEXT,
  email TEXT,
  email_status TEXT,             -- valid | invalid | catch_all | unknown
  phone_e164 TEXT,
  phone_status TEXT,
  source_id TEXT REFERENCES data_sources(id),
  lawful_basis TEXT NOT NULL,    -- compliance trail, CLAUDE.md section 3
  collected_at TEXT NOT NULL,
  last_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_people_company ON people(company_id);
CREATE INDEX idx_people_name_norm ON people(name_normalized);
CREATE INDEX idx_people_email ON people(email);

CREATE TABLE company_sources (
  company_id TEXT NOT NULL REFERENCES companies(id),
  source_id TEXT NOT NULL REFERENCES data_sources(id),
  external_id TEXT,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (company_id, source_id)
);

CREATE TABLE signals (
  id TEXT PRIMARY KEY,
  company_id TEXT REFERENCES companies(id),
  person_id TEXT REFERENCES people(id),
  type TEXT NOT NULL,            -- new_license | hiring | funding | leadership_change | tender_win
  payload TEXT,                  -- JSON
  occurred_at TEXT NOT NULL,
  source_id TEXT REFERENCES data_sources(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_signals_company ON signals(company_id, occurred_at);

CREATE TABLE lists (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('companies','people')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);
CREATE INDEX idx_lists_org ON lists(organization_id);

CREATE TABLE list_items (
  list_id TEXT NOT NULL REFERENCES lists(id),
  record_id TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (list_id, record_id)
);

CREATE TABLE reveals (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  person_id TEXT NOT NULL REFERENCES people(id),
  field TEXT NOT NULL CHECK (field IN ('email','phone')),
  credits_used INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_reveals_org ON reveals(organization_id, created_at);

CREATE TABLE exports (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  list_id TEXT REFERENCES lists(id),
  record_count INTEGER NOT NULL,
  r2_key TEXT,
  credits_used INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE suppressions (
  id TEXT PRIMARY KEY,
  email TEXT,
  phone_e164 TEXT,
  linkedin_url TEXT,
  reason TEXT NOT NULL,          -- opt_out | dsr_deletion | bounce | legal
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_suppr_email ON suppressions(email);
CREATE INDEX idx_suppr_phone ON suppressions(phone_e164);
CREATE INDEX idx_suppr_linkedin ON suppressions(linkedin_url);
