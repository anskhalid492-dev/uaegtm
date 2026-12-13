-- Workspaces, members, invitations (C-41, ADR-0006). The workspace is the tenant: future
-- subscriptions, credits, lists, searches, unlocks, exports, usage, billing details,
-- preferences and API credentials all reference workspaces(id).

CREATE TABLE workspaces (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 80),
  slug              TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND length(slug) BETWEEN 2 AND 64),
  website           TEXT,
  industry          TEXT,
  company_size      TEXT,
  primary_use       TEXT CHECK (primary_use IS NULL OR primary_use IN ('sales','marketing','agency','recruitment','research','influencers','other')),
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  status_reason     TEXT,
  status_changed_at TEXT,
  status_changed_by TEXT,
  created_by        TEXT NOT NULL,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
CREATE INDEX workspaces_status_idx ON workspaces (status, created_at);

CREATE TABLE workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  user_id      TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  role         TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  joined_at    TEXT NOT NULL,
  invited_by   TEXT,
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX workspace_members_user_idx ON workspace_members (user_id);

-- Last-owner rule, enforced by the database so concurrent requests can't bypass it.
-- A deleted workspace may lose its members (cleanup); a user deletion (privacy request) is
-- handled by the privacy flow (2.6), which transfers or deletes the workspace first.
CREATE TRIGGER workspace_members_keep_owner_on_delete
BEFORE DELETE ON workspace_members
WHEN OLD.role = 'owner'
  AND (SELECT status FROM workspaces WHERE id = OLD.workspace_id) <> 'deleted'
  AND (SELECT COUNT(*) FROM workspace_members WHERE workspace_id = OLD.workspace_id AND role = 'owner') <= 1
BEGIN
  SELECT RAISE(ABORT, 'last_owner');
END;

CREATE TRIGGER workspace_members_keep_owner_on_update
BEFORE UPDATE OF role ON workspace_members
WHEN OLD.role = 'owner' AND NEW.role <> 'owner'
  AND (SELECT COUNT(*) FROM workspace_members WHERE workspace_id = OLD.workspace_id AND role = 'owner') <= 1
BEGIN
  SELECT RAISE(ABORT, 'last_owner');
END;

-- One table for both kinds of invitation: 'workspace' (join with a role) and 'platform'
-- (private-beta access, sent by UAEGTM admins). Single use: accepted only by a conditional update.
CREATE TABLE invitations (
  id           TEXT PRIMARY KEY,
  kind         TEXT NOT NULL CHECK (kind IN ('workspace', 'platform')),
  workspace_id TEXT REFERENCES workspaces (id),
  email        TEXT NOT NULL CHECK (email = lower(trim(email)) AND email LIKE '%_@_%'),
  role         TEXT CHECK (role IS NULL OR role IN ('admin', 'member')),
  token_hash   TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  last_sent_at TEXT NOT NULL,
  send_count   INTEGER NOT NULL DEFAULT 1,
  accepted_at  TEXT,
  accepted_by  TEXT,
  revoked_at   TEXT,
  revoked_by   TEXT,
  CHECK ((kind = 'workspace' AND workspace_id IS NOT NULL AND role IS NOT NULL) OR (kind = 'platform' AND workspace_id IS NULL AND role IS NULL))
);
CREATE UNIQUE INDEX invitations_one_pending ON invitations (kind, ifnull(workspace_id, ''), email) WHERE status = 'pending';
CREATE INDEX invitations_email_idx ON invitations (email, status);
CREATE INDEX invitations_workspace_idx ON invitations (workspace_id, status, created_at);

-- Per-person settings outside Better Auth's tables.
CREATE TABLE customer_profiles (
  user_id           TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  onboarded_at      TEXT,
  last_workspace_id TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

-- What happened inside a workspace (customer actions). Admin actions go to admin_audit_log.
CREATE TABLE workspace_events (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  actor_id     TEXT,
  action       TEXT NOT NULL,
  target       TEXT,
  detail       TEXT CHECK (detail IS NULL OR json_valid(detail)),
  created_at   TEXT NOT NULL
);
CREATE INDEX workspace_events_ws_idx ON workspace_events (workspace_id, created_at);

-- Internal admin notes about customers and workspaces. Never shown to customers.
CREATE TABLE admin_notes (
  id          TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('customer', 'workspace')),
  target_id   TEXT NOT NULL,
  body        TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  author      TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX admin_notes_target_idx ON admin_notes (target_type, target_id, created_at);
