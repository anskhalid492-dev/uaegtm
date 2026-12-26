-- SEO command centre (founder brief, 2026-12-25; C-142; staging first). Admin → Marketing → SEO.
-- One authoritative place per value: Blog articles keep their SEO fields in blog_articles.content (0045);
-- every other public page's overrides live in seo_overrides and are applied by the Worker at the edge.
-- Audit findings come only from rendering the real pages. Nothing here holds traffic, rankings or scores:
-- Search Console figures are read live from Google when connected and never stored as our own numbers.
-- Rollback: drop the eight tables (nothing else references them).

-- Metadata overrides for a public path (never /blog/<article>: those are edited on the article).
CREATE TABLE seo_overrides (
  path        TEXT PRIMARY KEY CHECK (path GLOB '/*' AND length(path) <= 300),
  fields      TEXT NOT NULL CHECK (json_valid(fields)),   -- title, description, canonical, noindex, nofollow, og*, twitter*, focus, secondary
  notes       TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
  updated_by  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Site-wide redirects (Blog article renames stay in blog_redirects). Applied by the Worker before the app.
CREATE TABLE seo_redirects (
  id          TEXT PRIMARY KEY,
  source      TEXT NOT NULL UNIQUE CHECK (source GLOB '/*' AND length(source) <= 300),
  destination TEXT NOT NULL CHECK (length(destination) <= 300),
  code        INTEGER NOT NULL CHECK (code IN (301, 302, 307, 308)),
  enabled     INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  note        TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 300),
  hits        INTEGER NOT NULL DEFAULT 0,
  created_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  updated_by  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE TABLE seo_redirect_history (
  id          TEXT PRIMARY KEY,
  redirect_id TEXT NOT NULL,
  change      TEXT NOT NULL CHECK (change IN ('created', 'edited', 'enabled', 'disabled', 'deleted')),
  snapshot    TEXT NOT NULL CHECK (json_valid(snapshot)),
  changed_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX seo_redirect_history_redirect ON seo_redirect_history (redirect_id, created_at);
CREATE TRIGGER seo_redirect_history_no_update BEFORE UPDATE ON seo_redirect_history BEGIN SELECT RAISE(ABORT, 'history_append_only'); END;

-- Audits: one run renders every public page; findings carry over between runs (status survives).
CREATE TABLE seo_audit_runs (
  id          TEXT PRIMARY KEY,
  status      TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed')),
  trigger     TEXT NOT NULL CHECK (trigger IN ('manual', 'schedule')),
  started_by  TEXT NOT NULL,
  pages_total INTEGER NOT NULL DEFAULT 0,
  pages_done  INTEGER NOT NULL DEFAULT 0,
  queue       TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(queue)),  -- paths still to render
  error       TEXT,
  summary     TEXT CHECK (summary IS NULL OR json_valid(summary)),       -- counts by severity, new issues
  created_at  TEXT NOT NULL,
  finished_at TEXT
);
CREATE INDEX seo_audit_runs_created ON seo_audit_runs (created_at);

-- What one run saw on each page (facts only: status, title, headings, links, structured data types).
CREATE TABLE seo_page_facts (
  run_id   TEXT NOT NULL REFERENCES seo_audit_runs (id),
  path     TEXT NOT NULL,
  facts    TEXT NOT NULL CHECK (json_valid(facts)),
  PRIMARY KEY (run_id, path)
);

CREATE TABLE seo_issues (
  id           TEXT PRIMARY KEY,
  path         TEXT NOT NULL,
  code         TEXT NOT NULL,
  severity     TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
  detail       TEXT NOT NULL CHECK (length(detail) <= 1000),
  status       TEXT NOT NULL CHECK (status IN ('open', 'resolved', 'fixed', 'ignored')),
  first_seen   TEXT NOT NULL,
  last_seen    TEXT NOT NULL,
  last_run     TEXT NOT NULL,
  resolved_by  TEXT,
  resolved_at  TEXT,
  UNIQUE (path, code)
);
CREATE INDEX seo_issues_status ON seo_issues (status, severity);

-- Keywords the team targets. No search volume, difficulty or CPC: no provider supplies them.
CREATE TABLE seo_keywords (
  id          TEXT PRIMARY KEY,
  keyword     TEXT NOT NULL UNIQUE CHECK (length(keyword) BETWEEN 2 AND 120),
  intent      TEXT NOT NULL CHECK (intent IN ('informational', 'commercial', 'transactional', 'navigational')),
  target_path TEXT CHECK (target_path IS NULL OR target_path GLOB '/*'),
  role        TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  related     TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(related)),    -- other paths that cover it
  audience    TEXT NOT NULL DEFAULT '' CHECK (length(audience) <= 200),
  status      TEXT NOT NULL CHECK (status IN ('planned', 'in_progress', 'covered', 'needs_update')),
  notes       TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
  updated_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Review state for possible keyword overlaps between pages (the overlaps themselves are worked out live).
CREATE TABLE seo_overlap_reviews (
  pair_key    TEXT PRIMARY KEY,               -- sorted "pathA|pathB"
  status      TEXT NOT NULL CHECK (status IN ('open', 'keep_separate', 'action_planned', 'done')),
  note        TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  updated_by  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
