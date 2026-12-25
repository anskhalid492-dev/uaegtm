-- Workspace Spending Limits (founder brief and decision, 2026-12-24; staging first).
-- 1. The owner's own monthly limit, separate from the UAEGTM admin cap (credit_workspace_limits, 0032):
--    both are enforced and the lower one applies. Enforced by triggers on credit_workspace_usage, the same
--    counter (charges + live reservations per UAE calendar month) and the same transaction as every
--    customer charge, so concurrent spends can't pass it.
-- 2. An append-only history of every limit change (workspace and member), with the previous value.
-- 3. Spending alerts (80% / 100%) in notification_log: the kind CHECK gains 'spending' (table rebuilt;
--    nothing references it), and people can turn the emails off.
-- Rollback: drop credit_workspace_owner_limits, its two triggers and credit_limit_history; notification_log
-- can keep the wider CHECK.

CREATE TABLE credit_workspace_owner_limits (
  workspace_id  TEXT PRIMARY KEY REFERENCES workspaces (id),
  monthly_limit INTEGER NOT NULL CHECK (monthly_limit >= 0),  -- no row = no owner limit
  updated_by    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TRIGGER credit_workspace_usage_owner_limit_insert BEFORE INSERT ON credit_workspace_usage
WHEN NEW.used > 0 AND EXISTS (SELECT 1 FROM credit_workspace_owner_limits l WHERE l.workspace_id = NEW.workspace_id AND NEW.used > l.monthly_limit)
BEGIN SELECT RAISE(ABORT, 'workspace_owner_limit'); END;

CREATE TRIGGER credit_workspace_usage_owner_limit_update BEFORE UPDATE OF used ON credit_workspace_usage
WHEN NEW.used > OLD.used AND EXISTS (SELECT 1 FROM credit_workspace_owner_limits l WHERE l.workspace_id = NEW.workspace_id AND NEW.used > l.monthly_limit)
BEGIN SELECT RAISE(ABORT, 'workspace_owner_limit'); END;

-- Every limit change, kept for good. scope: the owner's workspace limit, the admin cap, or a member's
-- limit / spending switch. Values are credits (NULL = no limit); for 'spending' 1 = on, 0 = paused.
CREATE TABLE credit_limit_history (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  scope        TEXT NOT NULL CHECK (scope IN ('workspace_owner', 'workspace_admin', 'member_limit', 'member_spending')),
  user_id      TEXT,                       -- the member, for member scopes
  previous     INTEGER,
  value        INTEGER,
  changed_by   TEXT NOT NULL,              -- a user id, or 'admin:<email>' for UAEGTM staff
  reason       TEXT CHECK (reason IS NULL OR length(reason) <= 500),
  created_at   TEXT NOT NULL,
  CHECK ((scope IN ('member_limit', 'member_spending')) = (user_id IS NOT NULL))
);
CREATE INDEX credit_limit_history_ws ON credit_limit_history (workspace_id, created_at);
CREATE TRIGGER credit_limit_history_no_update BEFORE UPDATE ON credit_limit_history BEGIN SELECT RAISE(ABORT, 'history_append_only'); END;
CREATE TRIGGER credit_limit_history_no_delete BEFORE DELETE ON credit_limit_history BEGIN SELECT RAISE(ABORT, 'history_append_only'); END;

-- Spending alerts: notification_log gains the 'spending' kind.
CREATE TABLE notification_log_new (
  id TEXT PRIMARY KEY,
  dedupe_key TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('low_credits', 'team', 'purchases', 'spending')),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'slack')),
  user_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent', 'skipped', 'failed')),
  created_at TEXT NOT NULL
);
INSERT INTO notification_log_new SELECT id, dedupe_key, workspace_id, kind, channel, user_id, status, created_at FROM notification_log;
DROP TABLE notification_log;
ALTER TABLE notification_log_new RENAME TO notification_log;
CREATE INDEX notification_log_workspace ON notification_log (workspace_id, created_at);

ALTER TABLE user_preferences ADD COLUMN notify_spending INTEGER NOT NULL DEFAULT 1 CHECK (notify_spending IN (0, 1));
