-- Phase 3.2: the Local Business search index (behind SearchService, CLAUDE.md §9). Derived data:
-- Publish rebuilds it from locations, so the old table is replaced (nothing is published yet).
--  - search_local: one row per searchable business; integer doc id links the keyword index.
--  - search_local_categories: category filter by index instead of scanning JSON lists.
--  - search_local_terms: keyword index (one row per word per business; prefix search by range scan).
--    Not FTS5: D1 cannot export a database that contains a virtual table, and the nightly backup
--    exports this database (developers.cloudflare.com/d1/best-practices/import-export-data, checked 2026-12-14).
--  - flags: one integer of yes/no facts (bit 1 website, 2 email, 4 phone, 8 WhatsApp, 16 Instagram,
--    32 Facebook, 64 LinkedIn, 128 X, 256 YouTube, 512 TikTok, 1024 Pinterest, 2048 Snapchat, 4096 Telegram).
-- index_hash: a hash of everything indexed, so re-publishing an unchanged business writes nothing.
-- Only visible rows are indexed for listing (partial indexes); hidden rows (suppressed, missing
-- identity) stay out of every result. The benchmark decides which indexes are worth their writes.
DROP TABLE search_locations;

CREATE TABLE search_local (
  doc             INTEGER PRIMARY KEY,
  location_id     TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  sort_key        TEXT NOT NULL,
  emirate_code    TEXT,
  place_id        TEXT,
  primary_node_id TEXT,
  flags           INTEGER NOT NULL DEFAULT 0,
  business_status TEXT NOT NULL DEFAULT 'unknown',
  index_hash      TEXT NOT NULL DEFAULT '',
  terms           TEXT NOT NULL DEFAULT '[]', -- the keywords and categories written for this doc, so they
  nodes           TEXT NOT NULL DEFAULT '[]', -- are removed by primary key (no reverse index needed)
  visible         INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0,1)),
  updated_at      TEXT NOT NULL
);
CREATE INDEX search_local_sort ON search_local (sort_key, doc) WHERE visible = 1;
CREATE INDEX search_local_emirate ON search_local (emirate_code, sort_key, doc) WHERE visible = 1;
CREATE INDEX search_local_place ON search_local (place_id, sort_key, doc) WHERE visible = 1;

CREATE TABLE search_local_categories (
  node_id TEXT NOT NULL,
  doc     INTEGER NOT NULL,
  PRIMARY KEY (node_id, doc)
) WITHOUT ROWID;

CREATE TABLE search_local_terms (
  term TEXT NOT NULL,
  doc  INTEGER NOT NULL,
  PRIMARY KEY (term, doc)
) WITHOUT ROWID;
