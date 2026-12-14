-- Global identity database (ADR-0009, P3-D9). Shared by Local Business, B2B, Opportunity Finder and
-- later products. Ids are random and prefixed (org_, per_, cp_); they never change. A merge keeps the
-- losing row and points it at the winner, so old references still resolve.

CREATE TABLE organizations (
  id                TEXT PRIMARY KEY CHECK (id GLOB 'org_*'),
  name_en           TEXT NOT NULL CHECK (length(name_en) BETWEEN 1 AND 300),
  name_ar           TEXT,
  name_normalized   TEXT NOT NULL,
  domain            TEXT,
  org_type          TEXT NOT NULL DEFAULT 'unknown' CHECK (org_type IN ('independent','chain','franchise','unknown')),
  -- The source record that first created it: retries of the same import reuse it instead of duplicating.
  origin_source_id  TEXT NOT NULL,
  origin_record_key TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','merged')),
  merged_into       TEXT REFERENCES organizations(id),
  version           INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  CHECK ((status = 'merged') = (merged_into IS NOT NULL)),
  CHECK (merged_into IS NULL OR merged_into <> id),
  UNIQUE (origin_source_id, origin_record_key)
);
CREATE INDEX organizations_name ON organizations (name_normalized);
CREATE INDEX organizations_domain ON organizations (domain) WHERE domain IS NOT NULL;

CREATE TABLE people (
  id                TEXT PRIMARY KEY CHECK (id GLOB 'per_*'),
  full_name_en      TEXT,
  full_name_ar      TEXT,
  name_normalized   TEXT NOT NULL,
  origin_source_id  TEXT NOT NULL,
  origin_record_key TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','merged')),
  merged_into       TEXT REFERENCES people(id),
  version           INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  CHECK ((status = 'merged') = (merged_into IS NOT NULL)),
  CHECK (full_name_en IS NOT NULL OR full_name_ar IS NOT NULL),
  UNIQUE (origin_source_id, origin_record_key)
);
CREATE INDEX people_name ON people (name_normalized);

-- One row per real-world email / phone / WhatsApp number, whoever uses it. The value is only stored
-- encrypted (AES-GCM, P3-D3); dedup_key is an HMAC with its own key (not the suppression key).
-- A value never changes in place: a new value is a new contact point (unlock policy, ADR-0009 §4).
CREATE TABLE contact_points (
  id                  TEXT PRIMARY KEY CHECK (id GLOB 'cp_*'),
  kind                TEXT NOT NULL CHECK (kind IN ('email','phone','whatsapp')),
  dedup_key           TEXT NOT NULL UNIQUE CHECK (length(dedup_key) = 64),
  dedup_key_version   INTEGER NOT NULL,
  value_enc           TEXT NOT NULL,
  enc_key_version     INTEGER NOT NULL,
  -- Non-identifying descriptors only (safe for search and previews).
  line_type           TEXT CHECK (line_type IS NULL OR line_type IN ('mobile','landline','toll_free','shared_cost','voip','unknown')),
  country             TEXT,
  email_domain        TEXT,
  format_status       TEXT NOT NULL CHECK (format_status IN ('valid','invalid')),
  -- Real verification only (never inferred from the format).
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','deliverable','undeliverable','risky','unknown')),
  verified_at         TEXT,
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','invalid')),
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  CHECK ((verification_status = 'unverified') = (verified_at IS NULL))
);

-- Who uses a contact point. Sharing a contact point never makes two owners the same entity.
CREATE TABLE contact_links (
  id                TEXT PRIMARY KEY,
  contact_point_id  TEXT NOT NULL REFERENCES contact_points(id),
  owner_type        TEXT NOT NULL CHECK (owner_type IN ('organization','person','location')),
  owner_ref         TEXT NOT NULL, -- org_…, per_…, or a product record ref such as local:loc_…
  role              TEXT NOT NULL DEFAULT 'main' CHECK (role IN ('main','branch','website','personal','other')),
  source_id         TEXT NOT NULL,
  source_record_key TEXT NOT NULL,
  valid_from        TEXT,
  valid_to          TEXT,
  created_at        TEXT NOT NULL,
  UNIQUE (contact_point_id, owner_type, owner_ref, role)
);
CREATE INDEX contact_links_owner ON contact_links (owner_ref);

-- Branches, franchises, parents and brands; dated, never overwritten (ownership changes add rows).
CREATE TABLE org_relationships (
  id          TEXT PRIMARY KEY,
  parent_id   TEXT NOT NULL REFERENCES organizations(id),
  child_ref   TEXT NOT NULL, -- org_… or a product location ref (local:loc_…)
  kind        TEXT NOT NULL CHECK (kind IN ('branch_of','franchise_of','subsidiary_of','brand_of','owned_by')),
  valid_from  TEXT,
  valid_to    TEXT,
  evidence    TEXT CHECK (evidence IS NULL OR json_valid(evidence)),
  decided_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  CHECK (child_ref <> parent_id)
);
CREATE INDEX org_relationships_child ON org_relationships (child_ref);

-- Employment and ownership, dated.
CREATE TABLE person_roles (
  id              TEXT PRIMARY KEY,
  person_id       TEXT NOT NULL REFERENCES people(id),
  organization_id TEXT REFERENCES organizations(id),
  location_ref    TEXT,
  role            TEXT NOT NULL CHECK (role IN ('owner','manager','employee','contact','other')),
  title           TEXT,
  valid_from      TEXT,
  valid_to        TEXT,
  source_id       TEXT NOT NULL,
  source_record_key TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  CHECK (organization_id IS NOT NULL OR location_ref IS NOT NULL)
);
CREATE INDEX person_roles_person ON person_roles (person_id);
CREATE INDEX person_roles_org ON person_roles (organization_id);

-- Real verification checks (e.g. an email verification provider). Append-only.
CREATE TABLE verification_events (
  id               TEXT PRIMARY KEY,
  contact_point_id TEXT NOT NULL REFERENCES contact_points(id),
  method           TEXT NOT NULL,
  result           TEXT NOT NULL CHECK (result IN ('deliverable','undeliverable','risky','unknown')),
  provider         TEXT,
  checked_at       TEXT NOT NULL,
  detail           TEXT CHECK (detail IS NULL OR json_valid(detail))
);
CREATE INDEX verification_events_cp ON verification_events (contact_point_id, checked_at);
CREATE TRIGGER verification_events_append_only BEFORE UPDATE ON verification_events BEGIN SELECT RAISE(ABORT, 'verification_events_append_only'); END;
CREATE TRIGGER verification_events_no_delete BEFORE DELETE ON verification_events BEGIN SELECT RAISE(ABORT, 'verification_events_append_only'); END;

-- Which source record belongs to which entity, how that was decided, and how to undo it.
CREATE TABLE entity_links (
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
);
CREATE UNIQUE INDEX entity_links_active ON entity_links (entity_type, source_id, source_record_key) WHERE unlinked_at IS NULL;
CREATE INDEX entity_links_entity ON entity_links (entity_ref);

-- Possible duplicates / branches / conflicts awaiting a person: signals with a confidence, never merged automatically.
CREATE TABLE match_candidates (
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
  CHECK (a_ref < b_ref),
  CHECK (status = 'open' OR (decided_by IS NOT NULL AND decided_at IS NOT NULL AND reason IS NOT NULL)),
  UNIQUE (kind, entity_type, a_ref, b_ref)
);

-- Per import batch: what this database received (compared with the product database by reconciliation).
CREATE TABLE identity_batches (
  batch_id     TEXT PRIMARY KEY,
  source_id    TEXT NOT NULL,
  job_id       TEXT NOT NULL,
  records      INTEGER NOT NULL DEFAULT 0,
  organizations INTEGER NOT NULL DEFAULT 0,
  contact_points INTEGER NOT NULL DEFAULT 0,
  updated_at   TEXT NOT NULL
);
