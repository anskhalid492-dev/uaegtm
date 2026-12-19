-- Lead management on Lists (P-22, founder approval 2026-12-19, recommended options).
-- One tracking row per workspace and record (the same reference lists use); notes per lead; history
-- lives in workspace_events (target = lead id), so only an index is added there. No record data is
-- copied: names and details are read from the product databases when shown.

CREATE TABLE leads (
  id            TEXT PRIMARY KEY CHECK (id GLOB 'lead_*'),
  workspace_id  TEXT NOT NULL REFERENCES workspaces (id),
  entity_ref    TEXT NOT NULL CHECK (entity_ref GLOB 'b2b:ct_*' OR entity_ref GLOB 'b2b:co_*' OR entity_ref GLOB 'local:loc_*'),
  status        TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'replied', 'meeting', 'won', 'lost')),
  owner_id      TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  follow_up_on  TEXT CHECK (follow_up_on IS NULL OR (length(follow_up_on) = 10 AND follow_up_on GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')),
  version       INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE UNIQUE INDEX leads_one_per_record ON leads (workspace_id, entity_ref);
CREATE INDEX leads_status ON leads (workspace_id, status, updated_at);
CREATE INDEX leads_owner ON leads (workspace_id, owner_id, status);
CREATE INDEX leads_follow_up ON leads (workspace_id, follow_up_on) WHERE follow_up_on IS NOT NULL;

-- An owner must belong to the lead's workspace (checked by the database, not only the app).
CREATE TRIGGER leads_owner_member_insert BEFORE INSERT ON leads
WHEN NEW.owner_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = NEW.workspace_id AND user_id = NEW.owner_id)
BEGIN SELECT RAISE(ABORT, 'lead_owner_not_member'); END;
CREATE TRIGGER leads_owner_member_update BEFORE UPDATE OF owner_id ON leads
WHEN NEW.owner_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = NEW.workspace_id AND user_id = NEW.owner_id)
BEGIN SELECT RAISE(ABORT, 'lead_owner_not_member'); END;
-- Someone who leaves (or is removed from) a workspace stops owning its leads.
CREATE TRIGGER leads_unassign_on_leave AFTER DELETE ON workspace_members
BEGIN UPDATE leads SET owner_id = NULL, version = version + 1 WHERE workspace_id = OLD.workspace_id AND owner_id = OLD.user_id; END;

CREATE TABLE lead_notes (
  id         TEXT PRIMARY KEY CHECK (id GLOB 'note_*'),
  lead_id    TEXT NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  author_id  TEXT NOT NULL,
  body       TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL,
  edited_at  TEXT
);
CREATE INDEX lead_notes_lead ON lead_notes (lead_id, created_at);

-- A lead's history is read from the activity log by target.
CREATE INDEX workspace_events_target ON workspace_events (workspace_id, target, created_at);
