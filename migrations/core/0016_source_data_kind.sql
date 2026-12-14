-- C-49 (founder, 2026-12-14): until L3 is reviewed, contact-level processing (normalising into the
-- identity database) runs only on synthetic test data. Each source says which it is; this is fixed
-- when the source is created, so a real dataset can't be relabelled to get past the check.
ALTER TABLE data_sources ADD COLUMN data_kind TEXT NOT NULL DEFAULT 'real' CHECK (data_kind IN ('real','synthetic'));
CREATE TRIGGER data_sources_data_kind_fixed BEFORE UPDATE OF data_kind ON data_sources
WHEN NEW.data_kind IS NOT OLD.data_kind
BEGIN SELECT RAISE(ABORT, 'data_kind_fixed'); END;
