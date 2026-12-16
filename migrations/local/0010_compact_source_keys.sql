-- Compact source keys (storage plan D, founder approval 2026-12-16; src/lib/sources/key.ts):
-- the first 8 characters of a source id instead of the full 36-character UUID. Location ids are
-- unchanged (they are derived from the full id). Unique across sources: core 0017.
UPDATE locations SET origin_source_id = substr(origin_source_id, 1, 8) WHERE length(origin_source_id) > 8;
UPDATE location_provenance SET source_id = substr(source_id, 1, 8) WHERE length(source_id) > 8;
UPDATE location_attributes SET source_id = substr(source_id, 1, 8) WHERE length(source_id) > 8;
UPDATE location_signals SET source_id = substr(source_id, 1, 8) WHERE length(source_id) > 8;
