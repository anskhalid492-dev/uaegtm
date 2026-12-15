-- Phase 3.2 search optimisations, measured on the local D1 engine at 50k synthetic businesses before
-- any remote run (docs/product/phase-3.2-benchmark-plan.md §9):
--  1. search_local_categories carries the sort key, so one-category results page in index order
--     instead of reading every member of the category on every page. Same rows, slightly wider.
--  2. Exact precomputed counts for the most common screens (no filter; one emirate; one category).
--     CLAUDE.md §9 allows a precomputed count only where it exactly matches the active filters; the
--     service uses them only when counts_version = version, i.e. nothing in the index changed since
--     they were computed. Every index write bumps `version` (local-index.ts), so counts are never stale.
-- The category table holds no data yet (nothing is published), so it is simply recreated.
DROP TABLE search_local_categories;
CREATE TABLE search_local_categories (
  node_id  TEXT NOT NULL,
  sort_key TEXT NOT NULL,
  doc      INTEGER NOT NULL,
  PRIMARY KEY (node_id, sort_key, doc)
) WITHOUT ROWID;

-- scope: '' (no filter), 'e:<emirate code>' or 'c:<category id>'. facet: total, emirate, category,
-- place, flags. value: the facet value ('' = missing; flags: the flag name; total: '').
CREATE TABLE search_local_counts (
  scope TEXT NOT NULL,
  facet TEXT NOT NULL,
  value TEXT NOT NULL,
  n     INTEGER NOT NULL,
  PRIMARY KEY (scope, facet, value)
) WITHOUT ROWID;

CREATE TABLE search_local_state (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  version        INTEGER NOT NULL,
  counts_version INTEGER NOT NULL,
  counts_at      TEXT
);
INSERT INTO search_local_state (id, version, counts_version) VALUES (1, 0, -1);
