-- Blog and its CMS (founder brief, 2026-12-25; C-141; staging first). Public publication at /blog, managed in
-- Admin → Content → Blog. Articles use the Help Center's safe Markdown subset with blog blocks (rendered as
-- React elements, never raw HTML).
--
-- Content model: an article's columns hold its current content. While an article is published, edits go to
-- `draft` (JSON) and readers keep seeing the columns until "Publish changes". `version` goes up on every save,
-- so a save based on an older version is refused instead of overwriting newer edits.
-- No FTS5 (D1 can't export virtual tables, which would break backups): search_text is ranked in code.
-- Rollback: drop the seven tables (nothing else references them).

CREATE TABLE blog_categories (
  id               TEXT PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 2 AND 80),
  title            TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  description      TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 300),
  position         INTEGER NOT NULL DEFAULT 0,
  visible          INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  seo_title        TEXT CHECK (seo_title IS NULL OR length(seo_title) <= 70),
  meta_description TEXT CHECK (meta_description IS NULL OR length(meta_description) <= 170),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE TABLE blog_tags (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 2 AND 60),
  name        TEXT NOT NULL UNIQUE CHECK (length(name) BETWEEN 1 AND 40),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 300),
  -- A public tag page exists only when this is on AND the tag has enough published articles (service.ts).
  archive     INTEGER NOT NULL DEFAULT 0 CHECK (archive IN (0, 1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE blog_authors (
  id         TEXT PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 2 AND 80),
  name       TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  role       TEXT NOT NULL DEFAULT '' CHECK (length(role) <= 80),
  bio        TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 600),
  photo      TEXT,                                   -- blog_media id
  links      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(links)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Images: originals in private R2 (blog/<id>/<version>), served through /blog/media/<id>. Width and height are
-- read from the file header so pages reserve the space (no layout shift). Replacing an image bumps version.
CREATE TABLE blog_media (
  id           TEXT PRIMARY KEY,
  r2_key       TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
  bytes        INTEGER NOT NULL CHECK (bytes > 0 AND bytes <= 5242880),
  width        INTEGER NOT NULL CHECK (width > 0),
  height       INTEGER NOT NULL CHECK (height > 0),
  filename     TEXT NOT NULL CHECK (length(filename) BETWEEN 1 AND 120),
  alt          TEXT NOT NULL DEFAULT '' CHECK (length(alt) <= 200),
  title        TEXT NOT NULL DEFAULT '' CHECK (length(title) <= 120),
  caption      TEXT NOT NULL DEFAULT '' CHECK (length(caption) <= 300),
  version      INTEGER NOT NULL DEFAULT 1,
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX blog_media_created ON blog_media (created_at);

CREATE TABLE blog_articles (
  id                 TEXT PRIMARY KEY,
  slug               TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*' AND length(slug) BETWEEN 2 AND 100),
  status             TEXT NOT NULL CHECK (status IN ('draft', 'review', 'scheduled', 'published', 'unpublished', 'archived')),
  title              TEXT NOT NULL CHECK (length(title) <= 140),
  excerpt            TEXT NOT NULL DEFAULT '' CHECK (length(excerpt) <= 320),
  category_id        TEXT REFERENCES blog_categories (id),
  authors            TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(authors)),   -- blog_authors ids, in byline order
  tags               TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags)),      -- blog_tags ids
  cover              TEXT,                                                     -- blog_media id
  featured           INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  content            TEXT NOT NULL CHECK (json_valid(content)),                -- every field (body, SEO, GEO), see content.ts
  draft              TEXT CHECK (draft IS NULL OR json_valid(draft)),          -- unpublished changes to a published article
  version            INTEGER NOT NULL DEFAULT 1,
  search_text        TEXT NOT NULL DEFAULT '',
  words              INTEGER NOT NULL DEFAULT 0,
  views              INTEGER NOT NULL DEFAULT 0,
  created_by         TEXT NOT NULL,
  created_at         TEXT NOT NULL,
  updated_by         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  published_at       TEXT,           -- first publication (shown as the article's date)
  modified_at        TEXT,           -- last time published content changed after first publication
  scheduled_at       TEXT,
  CHECK (status <> 'scheduled' OR scheduled_at IS NOT NULL),
  CHECK (status <> 'published' OR published_at IS NOT NULL)
);
CREATE INDEX blog_articles_live ON blog_articles (status, published_at);
CREATE INDEX blog_articles_category ON blog_articles (category_id, status, published_at);
CREATE INDEX blog_articles_updated ON blog_articles (updated_at);

-- Every saved version, kept (review and restore in the admin). Autosaves don't add one; saves, publishes,
-- schedules and restores do.
CREATE TABLE blog_revisions (
  id         TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES blog_articles (id),
  version    INTEGER NOT NULL,
  status     TEXT NOT NULL,
  content    TEXT NOT NULL CHECK (json_valid(content)),
  changed_by TEXT NOT NULL,
  note       TEXT CHECK (note IS NULL OR length(note) <= 200),
  created_at TEXT NOT NULL
);
CREATE INDEX blog_revisions_article ON blog_revisions (article_id, created_at);
CREATE TRIGGER blog_revisions_no_update BEFORE UPDATE ON blog_revisions BEGIN SELECT RAISE(ABORT, 'revisions_append_only'); END;

-- Old addresses of published articles. Each points at the article (never at another slug), so there are no
-- redirect chains: /blog/<old> goes straight to the article's current address.
CREATE TABLE blog_redirects (
  slug       TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES blog_articles (id),
  created_at TEXT NOT NULL
);
CREATE INDEX blog_redirects_article ON blog_redirects (article_id);

-- Starting categories from the brief (editable, reorderable and removable in the admin) and the team author.
INSERT INTO blog_categories (id, slug, title, description, position, visible, created_at, updated_at) VALUES
  ('bcat-intel',   'uae-business-intelligence', 'UAE Business Intelligence', 'How to read the UAE market: companies, licences, free zones and the signals that matter.', 1, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-leads',   'lead-generation',           'B2B Lead Generation',       'Finding and qualifying B2B buyers in the UAE.', 2, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-research','market-research',           'UAE Market Research',       'Sizing a segment, mapping competitors and checking demand before you sell.', 3, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-sales',   'sales-prospecting',         'Sales & Prospecting',       'Outreach, account lists and working a territory across the seven emirates.', 4, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-local',   'local-business-discovery',  'Local Business Discovery',  'Shops, clinics, restaurants and services: finding them and what their listings tell you.', 5, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-data',    'business-data',             'Business Data & Databases', 'How business data is collected, kept current and used responsibly.', 6, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-growth',  'marketing-growth',          'Marketing & Growth',        'Campaigns, positioning and growth work for teams selling into the UAE.', 7, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-industry','industry-insights',         'Industry Insights',         'Sector by sector: who buys, how they buy and where to start.', 8, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-guides',  'guides',                    'Guides & Tutorials',        'Step-by-step walkthroughs of real prospecting and research tasks.', 9, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('bcat-opps',    'market-opportunities',      'UAE Market Opportunities',  'Gaps and openings in UAE markets, and how to spot them early.', 10, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');

INSERT INTO blog_authors (id, slug, name, role, bio, created_at, updated_at) VALUES
  ('bauth-team', 'uaegtm-team', 'UAEGTM team', '', 'Written and reviewed by the people who build UAEGTM.', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
