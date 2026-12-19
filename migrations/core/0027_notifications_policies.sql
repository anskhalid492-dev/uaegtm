-- Notifications, integrations, security policies and time preferences (C-81). Additive.
-- Rollback: DROP TABLE notification_log; DROP TABLE workspace_policies; the added user_preferences
-- columns can stay (unused) or the table can be rebuilt.

-- Personal notification choices (email) and how times are shown to this person.
ALTER TABLE user_preferences ADD COLUMN notify_low_credits INTEGER NOT NULL DEFAULT 1 CHECK (notify_low_credits IN (0, 1));
ALTER TABLE user_preferences ADD COLUMN notify_team INTEGER NOT NULL DEFAULT 1 CHECK (notify_team IN (0, 1));
ALTER TABLE user_preferences ADD COLUMN notify_purchases INTEGER NOT NULL DEFAULT 1 CHECK (notify_purchases IN (0, 1));
ALTER TABLE user_preferences ADD COLUMN timezone TEXT CHECK (timezone IS NULL OR (length(timezone) BETWEEN 3 AND 60));
ALTER TABLE user_preferences ADD COLUMN date_format TEXT CHECK (date_format IS NULL OR date_format IN ('d_mon_y', 'dd_mm_yyyy', 'mm_dd_yyyy', 'yyyy_mm_dd'));
ALTER TABLE user_preferences ADD COLUMN time_format TEXT CHECK (time_format IS NULL OR time_format IN ('24h', '12h'));

-- Workspace security policies and the Slack integration. One row per workspace (absent = defaults).
CREATE TABLE workspace_policies (
  workspace_id TEXT PRIMARY KEY REFERENCES workspaces (id),
  invite_domains TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(invite_domains) AND json_type(invite_domains) = 'array'),
  exports_admins_only INTEGER NOT NULL DEFAULT 0 CHECK (exports_admins_only IN (0, 1)),
  reveals_admins_only INTEGER NOT NULL DEFAULT 0 CHECK (reveals_admins_only IN (0, 1)),
  low_credit_threshold INTEGER NOT NULL DEFAULT 20 CHECK (low_credit_threshold BETWEEN 0 AND 1000000),
  -- Slack incoming webhook: the address is a secret, stored only encrypted (AES-GCM, AI_CONFIG_KEY_n).
  slack_webhook_enc TEXT,
  slack_key_version INTEGER,
  slack_events TEXT NOT NULL DEFAULT '["low_credits","team","purchases"]' CHECK (json_valid(slack_events) AND json_type(slack_events) = 'array'),
  slack_set_at TEXT,
  slack_set_by TEXT,
  slack_last_ok_at TEXT,
  slack_last_error TEXT CHECK (slack_last_error IS NULL OR length(slack_last_error) <= 200),
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  CHECK ((slack_webhook_enc IS NULL) = (slack_key_version IS NULL))
);

-- Every notification sent (or skipped), once: the dedupe key makes the 15-minute job idempotent.
-- No message bodies, no addresses: user ids only.
CREATE TABLE notification_log (
  id TEXT PRIMARY KEY,
  dedupe_key TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('low_credits', 'team', 'purchases')),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'slack')),
  user_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent', 'skipped', 'failed')),
  created_at TEXT NOT NULL
);
CREATE INDEX notification_log_workspace ON notification_log (workspace_id, created_at);
