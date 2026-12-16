-- Saved items and lists (Phase 3.3 step 6c). Workspace-owned (CLAUDE.md §7): every row carries the
-- workspace; access is checked in code (src/lib/lists/service.ts) through authorize().
-- A list holds one kind of record. "Saved" is a person's own private list per kind (system = 'saved').
-- Lists are soft-deleted (deleted_at); their items stay until the list is purged.
-- Items are references only ("b2b:ct_…", "b2b:co_…", "local:loc_…"): no copy of any record value,
-- so a removed or suppressed record simply shows as unavailable.

CREATE TABLE lists (
  id           TEXT PRIMARY KEY CHECK (id GLOB 'lst_*'),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  kind         TEXT NOT NULL CHECK (kind IN ('people','companies','businesses')),
  name         TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  visibility   TEXT NOT NULL CHECK (visibility IN ('private','workspace')),
  system       TEXT CHECK (system IS NULL OR system = 'saved'),
  created_by   TEXT NOT NULL,
  -- Maintained by the triggers below; the CHECK is the size limit, enforced by the database.
  item_count   INTEGER NOT NULL DEFAULT 0 CHECK (item_count BETWEEN 0 AND 10000),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT,
  CHECK (system IS NULL OR visibility = 'private')
);
CREATE INDEX lists_workspace ON lists (workspace_id, updated_at) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX lists_saved ON lists (workspace_id, created_by, kind) WHERE system = 'saved' AND deleted_at IS NULL;

CREATE TABLE list_items (
  list_id    TEXT NOT NULL REFERENCES lists(id),
  entity_ref TEXT NOT NULL CHECK (entity_ref GLOB 'b2b:ct_*' OR entity_ref GLOB 'b2b:co_*' OR entity_ref GLOB 'local:loc_*'),
  added_by   TEXT NOT NULL,
  added_at   TEXT NOT NULL,
  PRIMARY KEY (list_id, entity_ref)
) WITHOUT ROWID;
CREATE INDEX list_items_recent ON list_items (list_id, added_at);

CREATE TRIGGER list_items_count_add AFTER INSERT ON list_items BEGIN
  UPDATE lists SET item_count = item_count + 1, updated_at = NEW.added_at WHERE id = NEW.list_id;
END;
CREATE TRIGGER list_items_count_remove AFTER DELETE ON list_items BEGIN
  UPDATE lists SET item_count = item_count - 1 WHERE id = OLD.list_id;
END;
-- Nothing is added to a deleted list, whatever the code does.
CREATE TRIGGER list_items_live_list BEFORE INSERT ON list_items
WHEN (SELECT deleted_at FROM lists WHERE id = NEW.list_id) IS NOT NULL BEGIN
  SELECT RAISE(ABORT, 'list_deleted');
END;
-- An item must be of the list's kind.
CREATE TRIGGER list_items_kind BEFORE INSERT ON list_items
WHEN NOT (
  (NEW.entity_ref GLOB 'b2b:ct_*' AND (SELECT kind FROM lists WHERE id = NEW.list_id) = 'people') OR
  (NEW.entity_ref GLOB 'b2b:co_*' AND (SELECT kind FROM lists WHERE id = NEW.list_id) = 'companies') OR
  (NEW.entity_ref GLOB 'local:loc_*' AND (SELECT kind FROM lists WHERE id = NEW.list_id) = 'businesses')
) BEGIN
  SELECT RAISE(ABORT, 'list_kind');
END;
