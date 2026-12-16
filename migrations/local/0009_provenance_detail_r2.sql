-- Per-field provenance detail moves to private R2 (storage plan B, founder approval C-51, 2026-12-16).
--
-- location_provenance kept, per record and source, a JSON object with every field's original
-- column, value hash, licence/privacy classes and verification status: 4.7 KB per business in the
-- 20k measurement. From now on that detail is written as compressed NDJSON to private R2, one object
-- per Normalise chunk (key derived from source, job, rule version and detail_part), written BEFORE
-- the D1 rows that point to it. D1 keeps the attribution itself (source, job, file, row, rule
-- version, observed date, selected) plus:
--   detail_part  the chunk's first staged record id: names the R2 object holding this row's detail
--   restricted   how many of the row's fields have a licence other than 'permitted' (the C-09
--                publishing check reads this instead of the JSON)
-- Rows written before this migration keep their detail in `fields` (still read by the record view);
-- new rows store '{}' there. Nothing is lost; a later migration can drop the column once no row
-- needs it.

ALTER TABLE location_provenance ADD COLUMN detail_part INTEGER;
ALTER TABLE location_provenance ADD COLUMN restricted INTEGER NOT NULL DEFAULT 0;

UPDATE location_provenance SET restricted = (SELECT COUNT(*) FROM json_each(location_provenance.fields) f WHERE json_extract(f.value, '$.l') <> 'permitted')
  WHERE fields <> '{}';
