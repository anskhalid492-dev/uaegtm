-- People search: filter by the technologies the employer lists (founder request, 2026-12-22; C-101).
-- One plain column, no index (C-54 B: technologies get no filter index): "|id|id|" of the employer's
-- technology tags, checked with instr() on rows the search already reads, like the other filters.
-- Filled by publishing (b2b-publish.ts); this backfill covers what is already published.
ALTER TABLE search_people ADD COLUMN tech TEXT NOT NULL DEFAULT '';

UPDATE search_people
SET tech = COALESCE((
  SELECT '|' || group_concat(t.id, '|') || '|'
  FROM companies c, json_each(c.tag_ids) j
  JOIN tags t ON t.id = j.value AND t.kind = 'technology'
  WHERE c.id = search_people.company_id
), '')
WHERE company_id IS NOT NULL;
