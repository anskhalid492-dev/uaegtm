-- Press & Media Kit (C-144): the public /press page and Admin → Marketing → Press & Media Kit.
-- Every row moves through draft → pending → approved → published → archived; the public page,
-- the file route and the ZIP package read published rows only. Editing an item, fact, product
-- area or result returns it to draft (off the public page) until it is published again; the
-- company texts keep their published version live while a new draft goes through review.

CREATE TABLE press_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('logo', 'symbol', 'icon', 'guideline', 'screenshot', 'video', 'case_image')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 600),
  caption TEXT NOT NULL DEFAULT '' CHECK (length(caption) <= 300),
  alt TEXT NOT NULL DEFAULT '' CHECK (length(alt) <= 300),
  category TEXT NOT NULL DEFAULT '' CHECK (length(category) <= 60),
  background TEXT NOT NULL DEFAULT 'any' CHECK (background IN ('light', 'dark', 'any')),
  -- official: a file shipped with the site (/brand, /press); upload: private R2; external: a video page link.
  source TEXT NOT NULL CHECK (source IN ('official', 'upload', 'external')),
  static_path TEXT,
  r2_key TEXT,
  external_url TEXT,
  thumb_key TEXT,
  filename TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT '',
  bytes INTEGER NOT NULL DEFAULT 0 CHECK (bytes >= 0),
  width INTEGER,
  height INTEGER,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 1 AND 36000),
  downloadable INTEGER NOT NULL DEFAULT 1 CHECK (downloadable IN (0, 1)),
  in_package INTEGER NOT NULL DEFAULT 1 CHECK (in_package IN (0, 1)),
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  published_at TEXT,
  CHECK ((source = 'official' AND static_path IS NOT NULL) OR (source = 'upload' AND r2_key IS NOT NULL) OR (source = 'external' AND external_url IS NOT NULL AND kind = 'video'))
);
CREATE INDEX press_items_kind ON press_items (kind, status, position);

-- One-line, short and full descriptions, product overview, business model and asset usage text.
CREATE TABLE press_texts (
  key TEXT PRIMARY KEY CHECK (key IN ('one_line', 'short', 'full', 'usage')),
  published TEXT,
  published_at TEXT,
  published_by TEXT,
  draft TEXT,
  draft_status TEXT CHECK (draft_status IS NULL OR draft_status IN ('draft', 'pending', 'approved')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  CHECK (published IS NOT NULL OR draft IS NOT NULL),
  CHECK ((draft IS NULL) = (draft_status IS NULL))
);

CREATE TABLE press_facts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'fact' CHECK (kind IN ('fact', 'social')),
  label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 60),
  value TEXT NOT NULL CHECK (length(value) BETWEEN 1 AND 300),
  href TEXT CHECK (href IS NULL OR href LIKE 'https://%' OR href LIKE '/%'),
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  published_at TEXT
);

-- Product information: one row per product area, optionally with a published screenshot.
CREATE TABLE press_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  summary TEXT NOT NULL CHECK (length(summary) BETWEEN 1 AND 400),
  helps TEXT NOT NULL DEFAULT '' CHECK (length(helps) <= 400),
  screenshot_id TEXT REFERENCES press_items (id) ON DELETE SET NULL,
  href TEXT CHECK (href IS NULL OR href LIKE '/%'),
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  published_at TEXT
);

-- Results and case studies: never published without a source and attribution (checked in the service).
CREATE TABLE press_cases (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  organisation TEXT NOT NULL DEFAULT '' CHECK (length(organisation) <= 120),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 1200),
  metric TEXT NOT NULL DEFAULT '' CHECK (length(metric) <= 120),
  period TEXT NOT NULL DEFAULT '' CHECK (length(period) <= 120),
  source TEXT NOT NULL DEFAULT '' CHECK (length(source) <= 300),
  attribution TEXT NOT NULL DEFAULT 'company' CHECK (attribution IN ('company', 'customer')),
  link TEXT CHECK (link IS NULL OR link LIKE 'https://%' OR link LIKE '/%'),
  image_id TEXT REFERENCES press_items (id) ON DELETE SET NULL,
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  published_at TEXT
);

-- ZIP packages, built on the queue from published rows only. At most one is published; the
-- current one stays live until a newer one has been built and published.
CREATE TABLE press_packages (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('building', 'ready', 'published', 'failed', 'superseded')),
  r2_key TEXT,
  bytes INTEGER,
  files INTEGER,
  manifest TEXT,
  error TEXT,
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  built_at TEXT,
  published_at TEXT,
  published_by TEXT
);
CREATE UNIQUE INDEX press_packages_one_published ON press_packages (status) WHERE status = 'published';
