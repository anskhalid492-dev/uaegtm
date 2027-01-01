-- Every column of a business's source row (C-164), as the file gave it, for exports: one row per
-- business and source (a business found in several files keeps each). Contact values (emails, phones,
-- messengers) are never stored here: they live encrypted in the identity database and reach an export
-- only through a paid unlock. Written by the source read (re-reading the original files in R2) and
-- removed with the business.
CREATE TABLE location_source_rows (
  location_id TEXT NOT NULL REFERENCES locations(id),
  source_id   TEXT NOT NULL,                              -- compact source key
  columns     TEXT NOT NULL CHECK (json_valid(columns)),  -- [[header, value], ...] in the file's order
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (location_id, source_id)
) WITHOUT ROWID;
