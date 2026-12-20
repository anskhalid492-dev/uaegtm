-- Ratings and review counts (founder, 2026-12-20: C-09 cleared). From the source's "Average rating"
-- and "Reviews count" columns: shown on profiles and results, filterable as minimums. Never invented:
-- NULL when the source has none.
ALTER TABLE locations ADD COLUMN rating REAL CHECK (rating IS NULL OR rating BETWEEN 0 AND 5);
ALTER TABLE locations ADD COLUMN reviews_count INTEGER CHECK (reviews_count IS NULL OR reviews_count >= 0);
ALTER TABLE search_local ADD COLUMN rating REAL;
ALTER TABLE search_local ADD COLUMN reviews INTEGER;

-- Businesses already normalised: from the staged record that supplies their shown values.
UPDATE locations SET
  rating = (SELECT CASE WHEN CAST(json_extract(s.fields, '$."business.rating"') AS REAL) BETWEEN 0 AND 5 THEN round(CAST(json_extract(s.fields, '$."business.rating"') AS REAL), 1) END
            FROM location_provenance p JOIN staged_records s ON s.id = p.staged_record_id
            WHERE p.location_id = locations.id AND p.selected = 1 AND json_extract(s.fields, '$."business.rating"') IS NOT NULL AND trim(json_extract(s.fields, '$."business.rating"')) <> '' LIMIT 1),
  reviews_count = (SELECT CASE WHEN CAST(json_extract(s.fields, '$."business.reviews_count"') AS INTEGER) >= 0 THEN CAST(json_extract(s.fields, '$."business.reviews_count"') AS INTEGER) END
            FROM location_provenance p JOIN staged_records s ON s.id = p.staged_record_id
            WHERE p.location_id = locations.id AND p.selected = 1 AND json_extract(s.fields, '$."business.reviews_count"') IS NOT NULL AND trim(json_extract(s.fields, '$."business.reviews_count"')) <> '' LIMIT 1);
UPDATE search_local SET
  rating = (SELECT l.rating FROM locations l WHERE l.id = search_local.location_id),
  reviews = (SELECT l.reviews_count FROM locations l WHERE l.id = search_local.location_id);
UPDATE search_local_state SET version = version + 1 WHERE id = 1;
