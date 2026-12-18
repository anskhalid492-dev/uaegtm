-- "Which of my lists hold these records?" (C-71 saved status) without probing every list of the
-- workspace for every record. Additive. Rollback: DROP INDEX list_items_ref.
CREATE INDEX list_items_ref ON list_items (entity_ref, list_id);
