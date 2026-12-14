-- 2.6a safeguards (ADR-0008 §8): track which registry changes are safely in the R2 journal, and make
-- "newest change" lookups cheap (they run before every privacy check).
ALTER TABLE suppression_registry ADD COLUMN journaled_at TEXT;
-- Everything that existed before this migration was journalled by the code that wrote it (2.6a) or
-- is a migrated legacy row; legacy rows are journalled by the cron like any other pending row.
UPDATE suppression_registry SET journaled_at = created_at WHERE scheme <> 'sha256-legacy';
CREATE INDEX suppression_created_idx ON suppression_registry (created_at);
CREATE INDEX suppression_closed_idx ON suppression_registry (closed_at);
CREATE INDEX suppression_unjournaled_idx ON suppression_registry (created_at) WHERE journaled_at IS NULL;
