-- Help Center (founder brief, 2026-12-25; staging first). Public knowledge base at /help, managed in
-- Admin → Content → Help Center. Articles are stored as UAEGTM's own structured Markdown subset (rendered to
-- React elements, never raw HTML). Prices are placeholders filled from billing at render time.
-- No FTS5 (D1 can't export virtual tables, which would break backups): search_text holds the article's
-- normalised text, ranked in code.
-- Rollback: drop the five tables.

CREATE TABLE help_categories (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 2 AND 80),
  title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  description TEXT NOT NULL CHECK (length(description) <= 300),
  icon        TEXT NOT NULL CHECK (length(icon) <= 40),
  position    INTEGER NOT NULL DEFAULT 0,
  visible     INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  archived_at TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE help_articles (
  id               TEXT PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 2 AND 120),
  category_id      TEXT NOT NULL REFERENCES help_categories (id),
  title            TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 140),
  description      TEXT NOT NULL CHECK (length(description) <= 400),
  body             TEXT NOT NULL CHECK (length(body) <= 60000),
  featured_image   TEXT,                    -- help_media id
  author           TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('draft', 'published', 'scheduled', 'unpublished', 'archived')),
  featured         INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  getting_started  INTEGER NOT NULL DEFAULT 0 CHECK (getting_started IN (0, 1)),
  position         INTEGER NOT NULL DEFAULT 0,
  tags             TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags)),
  related          TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(related)),  -- article slugs
  seo_title        TEXT CHECK (seo_title IS NULL OR length(seo_title) <= 70),
  meta_description TEXT CHECK (meta_description IS NULL OR length(meta_description) <= 170),
  canonical        TEXT CHECK (canonical IS NULL OR length(canonical) <= 300),
  search_text      TEXT NOT NULL DEFAULT '',
  words            INTEGER NOT NULL DEFAULT 0,
  views            INTEGER NOT NULL DEFAULT 0,
  helpful          INTEGER NOT NULL DEFAULT 0,
  unhelpful        INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  published_at     TEXT,
  scheduled_at     TEXT,
  CHECK (status <> 'scheduled' OR scheduled_at IS NOT NULL)
);
CREATE INDEX help_articles_category ON help_articles (category_id, status, position);
CREATE INDEX help_articles_status ON help_articles (status, updated_at);

-- Every saved version, kept for good (compare and restore in the admin).
CREATE TABLE help_revisions (
  id          TEXT PRIMARY KEY,
  article_id  TEXT NOT NULL REFERENCES help_articles (id),
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  body        TEXT NOT NULL,
  meta        TEXT NOT NULL CHECK (json_valid(meta)),  -- slug, category, tags, seo fields at that moment
  changed_by  TEXT NOT NULL,
  note        TEXT CHECK (note IS NULL OR length(note) <= 200),
  created_at  TEXT NOT NULL
);
CREATE INDEX help_revisions_article ON help_revisions (article_id, created_at);
CREATE TRIGGER help_revisions_no_update BEFORE UPDATE ON help_revisions BEGIN SELECT RAISE(ABORT, 'revisions_append_only'); END;

-- Helpful / not helpful: one vote per visitor (salted hash of address + browser, never stored raw) per article per UAE day.
CREATE TABLE help_feedback (
  id         TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES help_articles (id),
  helpful    INTEGER NOT NULL CHECK (helpful IN (0, 1)),
  voter      TEXT NOT NULL,
  day        TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (article_id, voter, day)
);
CREATE INDEX help_feedback_day ON help_feedback (day);

-- Images for articles: originals in private R2 (help/<id>), served through /help/media/<id>.
CREATE TABLE help_media (
  id           TEXT PRIMARY KEY,
  r2_key       TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
  bytes        INTEGER NOT NULL CHECK (bytes > 0 AND bytes <= 5242880),
  alt          TEXT NOT NULL DEFAULT '' CHECK (length(alt) <= 200),
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
