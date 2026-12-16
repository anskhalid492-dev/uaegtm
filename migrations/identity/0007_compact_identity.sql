-- Identity storage changes (founder approval 2026-12-16; ADR-0009 §6):
-- 1. Compact source keys: the first 8 characters of a source id (src/lib/sources/key.ts).
UPDATE organizations SET origin_source_id = substr(origin_source_id, 1, 8) WHERE length(origin_source_id) > 8;
UPDATE entity_links SET source_id = substr(source_id, 1, 8) WHERE length(source_id) > 8;
UPDATE contact_links SET source_id = substr(source_id, 1, 8) WHERE length(source_id) > 8;
-- 2. A business's own first source is recorded on the business itself (origin source and record
--    key), so the separate "created" link row repeated it. Links that add a second source to an
--    existing business (method external_id, reviewed links) stay.
DELETE FROM entity_links WHERE method = 'created' AND unlinked_at IS NULL;
-- 3. Organisations for standalone businesses are no longer created up front; existing ones stay
--    (locations still point at them), new ones are created when a business joins a chain or is
--    linked to a B2B company (src/lib/identity/organizations.ts).
