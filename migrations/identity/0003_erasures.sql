-- Phase 3.1: contact values removed because of a suppression (removal request, objection…). The
-- encrypted value is overwritten with '' and the contact point can never be revealed again; this row
-- records that it happened (no value, no hash of it). Normalise never re-creates an erased value
-- (suppression is checked before every write).
CREATE TABLE contact_point_erasures (
  contact_point_id TEXT PRIMARY KEY REFERENCES contact_points(id),
  erased_at        TEXT NOT NULL,
  reason           TEXT NOT NULL CHECK (reason IN ('suppressed','retention','admin'))
);
CREATE TRIGGER contact_point_erasures_append_only BEFORE DELETE ON contact_point_erasures BEGIN SELECT RAISE(ABORT, 'erasures_append_only'); END;
