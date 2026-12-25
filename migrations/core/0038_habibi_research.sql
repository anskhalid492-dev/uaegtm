-- Habibi Research Assistant (founder brief, 2026-12-24; staging first). Saved research reports and targeting
-- profiles, kept apart from saved lists (they hold no records, only suggestions and search conditions).
-- Private to the person who saved them, inside one workspace. No contact values, ever: a report holds the
-- customer's own description of what they sell, the suggestions and the validated search conditions.
-- Rollback: DROP TABLE habibi_research.
CREATE TABLE habibi_research (
  id            TEXT PRIMARY KEY,
  workspace_id  TEXT NOT NULL REFERENCES workspaces (id),
  user_id       TEXT NOT NULL,
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  prompt        TEXT NOT NULL CHECK (length(prompt) BETWEEN 1 AND 600),
  report        TEXT NOT NULL CHECK (json_valid(report) AND length(report) <= 20000),
  profile       TEXT CHECK (profile IS NULL OR (json_valid(profile) AND length(profile) <= 10000)),
  profile_saved_at TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX habibi_research_owner ON habibi_research (workspace_id, user_id, updated_at);
