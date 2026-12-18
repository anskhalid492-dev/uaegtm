-- Saved searches (C-71; docs/product/b2-search-capabilities-proposal.md §13). Workspace-owned; access
-- is checked in code (src/lib/searches/saved.ts) through authorize(). Private by default; a search can
-- be shared with the workspace. Only the filters the customer saved are stored: no results, counts or
-- record ids, so rerunning always applies current publication, suppression and permissions.
-- Additive only. Rollback: DROP TABLE saved_searches (nothing references it).
CREATE TABLE saved_searches (
  id             TEXT PRIMARY KEY CHECK (id GLOB 'ss_*'),
  workspace_id   TEXT NOT NULL REFERENCES workspaces(id),
  created_by     TEXT NOT NULL,
  product        TEXT NOT NULL CHECK (product IN ('people','companies','local')),
  name           TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  visibility     TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','workspace')),
  params         TEXT NOT NULL CHECK (length(params) <= 2000),
  sort           TEXT CHECK (sort IS NULL OR length(sort) <= 40),
  params_version INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX saved_searches_ws ON saved_searches (workspace_id, product, updated_at) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX saved_searches_name ON saved_searches (workspace_id, created_by, product, name) WHERE deleted_at IS NULL;
