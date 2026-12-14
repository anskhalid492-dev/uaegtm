-- Phase 3.1: a location confirmed as a duplicate of another stays stored (reversible) but is never
-- searched or published; admin corrections are recorded as provenance rows (admin_correction = 1).
ALTER TABLE locations ADD COLUMN duplicate_of TEXT REFERENCES locations(id);
CREATE INDEX locations_duplicate_of ON locations (duplicate_of) WHERE duplicate_of IS NOT NULL;
CREATE TRIGGER locations_duplicate_not_self BEFORE UPDATE OF duplicate_of ON locations
WHEN NEW.duplicate_of = NEW.id BEGIN SELECT RAISE(ABORT, 'duplicate_of_self'); END;

-- Admin corrections win over source values and survive re-normalisation (Normalise re-applies them
-- and marks the source's provenance row as not selected).
CREATE TABLE location_corrections (
  location_id  TEXT NOT NULL REFERENCES locations(id),
  field        TEXT NOT NULL CHECK (field IN ('name','business_status','place_id','website')),
  value        TEXT,
  reason       TEXT NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  corrected_by TEXT NOT NULL,
  corrected_at TEXT NOT NULL,
  PRIMARY KEY (location_id, field)
);
