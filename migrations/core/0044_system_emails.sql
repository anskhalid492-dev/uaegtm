-- System emails (C-140): admin overrides of the coded templates, their published versions, and a send log.
-- The design, variables and rules live in code (src/lib/email/templates.ts); only content is stored here.
-- Rollback: DROP TABLE email_log; DROP TABLE email_template_revisions; DROP TABLE email_templates;

CREATE TABLE email_templates (
  id         TEXT PRIMARY KEY,                                   -- a templates.ts id
  enabled    INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),  -- mandatory templates ignore it
  published  TEXT CHECK (published IS NULL OR json_valid(published)), -- NULL = the coded defaults
  draft      TEXT CHECK (draft IS NULL OR json_valid(draft)),
  version    INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);

-- Every published version, append-only, so any earlier one can be restored.
CREATE TABLE email_template_revisions (
  id          TEXT PRIMARY KEY,
  template_id TEXT NOT NULL,
  version     INTEGER NOT NULL,
  content     TEXT NOT NULL CHECK (json_valid(content)),
  published_by TEXT NOT NULL,
  note        TEXT CHECK (note IS NULL OR length(note) <= 200),
  created_at  TEXT NOT NULL,
  UNIQUE (template_id, version)
);
CREATE TRIGGER email_template_revisions_no_update BEFORE UPDATE ON email_template_revisions BEGIN SELECT RAISE(ABORT, 'revisions_append_only'); END;
CREATE TRIGGER email_template_revisions_no_delete BEFORE DELETE ON email_template_revisions BEGIN SELECT RAISE(ABORT, 'revisions_append_only'); END;

-- One row per send attempt. Recipients are stored masked (s***@example.com); never links, tokens or bodies.
CREATE TABLE email_log (
  id           TEXT PRIMARY KEY,
  template_id  TEXT NOT NULL,
  dedupe_key   TEXT UNIQUE,                                     -- the same event never sends twice
  recipient    TEXT NOT NULL,
  workspace_id TEXT,
  status       TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'skipped', 'disabled')),
  reason       TEXT CHECK (reason IS NULL OR length(reason) <= 200),
  provider_id  TEXT,
  attempts     INTEGER NOT NULL DEFAULT 0,
  test         INTEGER NOT NULL DEFAULT 0 CHECK (test IN (0, 1)),
  created_at   TEXT NOT NULL,
  sent_at      TEXT
);
CREATE INDEX email_log_created ON email_log (created_at);
CREATE INDEX email_log_template ON email_log (template_id, created_at);
