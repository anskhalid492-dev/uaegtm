-- Per-member monthly credit usage, enforced by the database (C-43 follow-up).
-- Before: a member's monthly limit was checked by reading the ledger and then charging, so two
-- charges at the same instant could each pass the check. Now every customer charge adds to this
-- counter in the same transaction, and a trigger refuses any increase beyond the member's limit,
-- so concurrent charges can't exceed it. Months are UAE calendar months (Asia/Dubai, UTC+4).

CREATE TABLE credit_member_usage (
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  user_id      TEXT NOT NULL,
  month        TEXT NOT NULL CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  used         INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),  -- charged + currently reserved
  updated_at   TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id, month)
);

-- Existing usage (before the triggers, so history never blocks the migration).
INSERT INTO credit_member_usage (workspace_id, user_id, month, used, updated_at)
SELECT workspace_id, actor_id, strftime('%Y-%m', created_at, '+4 hours'),
       MAX(SUM(charged + CASE WHEN type = 'hold' THEN held_change WHEN type IN ('settle', 'release') THEN held_change + charged ELSE 0 END), 0),
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM credit_ledger
WHERE actor_type = 'customer' AND actor_id IS NOT NULL AND (charged <> 0 OR held_change <> 0)
GROUP BY workspace_id, actor_id, strftime('%Y-%m', created_at, '+4 hours');

CREATE TRIGGER credit_member_usage_disabled_insert BEFORE INSERT ON credit_member_usage
WHEN NEW.used > 0 AND EXISTS (SELECT 1 FROM credit_member_limits l WHERE l.workspace_id = NEW.workspace_id AND l.user_id = NEW.user_id AND l.spending_enabled = 0)
BEGIN SELECT RAISE(ABORT, 'member_spending_disabled'); END;

CREATE TRIGGER credit_member_usage_disabled_update BEFORE UPDATE OF used ON credit_member_usage
WHEN NEW.used > OLD.used AND EXISTS (SELECT 1 FROM credit_member_limits l WHERE l.workspace_id = NEW.workspace_id AND l.user_id = NEW.user_id AND l.spending_enabled = 0)
BEGIN SELECT RAISE(ABORT, 'member_spending_disabled'); END;

CREATE TRIGGER credit_member_usage_limit_insert BEFORE INSERT ON credit_member_usage
WHEN NEW.used > 0 AND EXISTS (SELECT 1 FROM credit_member_limits l WHERE l.workspace_id = NEW.workspace_id AND l.user_id = NEW.user_id AND l.monthly_limit IS NOT NULL AND NEW.used > l.monthly_limit)
BEGIN SELECT RAISE(ABORT, 'member_limit'); END;

CREATE TRIGGER credit_member_usage_limit_update BEFORE UPDATE OF used ON credit_member_usage
WHEN NEW.used > OLD.used AND EXISTS (SELECT 1 FROM credit_member_limits l WHERE l.workspace_id = NEW.workspace_id AND l.user_id = NEW.user_id AND l.monthly_limit IS NOT NULL AND NEW.used > l.monthly_limit)
BEGIN SELECT RAISE(ABORT, 'member_limit'); END;
