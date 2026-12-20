-- Workspace management (founder approval, 2026-12-20): a Restricted state and a workspace-wide
-- monthly spending cap. Additive only: the workspaces table is NOT rebuilt (nearly every table points
-- at it); existing rows, credits, lists, exports and billing history are untouched.
-- Rollback: drop the three new tables and their triggers; the new workspace columns can stay NULL.

-- ---------- Restricted ----------
-- A restricted workspace keeps status 'active' (sign-in, search, profiles, lists keep working) but
-- may not reveal contacts, export (including free re-downloads), buy credits or invite people.
-- Suspended stays the stronger state (no access at all) and wins when both apply.
ALTER TABLE workspaces ADD COLUMN restricted_at TEXT;
ALTER TABLE workspaces ADD COLUMN restricted_reason TEXT CHECK (restricted_reason IS NULL OR length(restricted_reason) BETWEEN 3 AND 500);
ALTER TABLE workspaces ADD COLUMN restricted_by TEXT;

-- Defence in depth: whatever path a customer charge takes, the database refuses a customer spend or
-- reservation for a workspace that is restricted or not active, in the same transaction as the charge.
CREATE TRIGGER credit_ledger_customer_blocked
BEFORE INSERT ON credit_ledger
WHEN NEW.actor_type = 'customer' AND NEW.type IN ('spend', 'hold')
  AND EXISTS (SELECT 1 FROM workspaces w WHERE w.id = NEW.workspace_id AND (w.restricted_at IS NOT NULL OR w.status <> 'active'))
BEGIN SELECT RAISE(ABORT, 'workspace_restricted'); END;

-- ---------- Workspace monthly spending cap ----------
-- Same model as member limits (0010): usage = credits charged + credits currently reserved by
-- customers in this workspace, per UAE calendar month (Asia/Dubai, UTC+4, YYYY-MM). Every customer
-- charge or reservation adds to it in the same transaction; releases, unused reservation and refunds
-- give it back in the month it was counted. Admin grants, deductions and adjustments don't count.
CREATE TABLE credit_workspace_limits (
  workspace_id  TEXT PRIMARY KEY REFERENCES workspaces (id),
  monthly_limit INTEGER CHECK (monthly_limit IS NULL OR monthly_limit >= 0),  -- NULL = no cap
  updated_by    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE credit_workspace_usage (
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  month        TEXT NOT NULL CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  used         INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
  updated_at   TEXT NOT NULL,
  PRIMARY KEY (workspace_id, month)
);

-- Existing usage, from the member counters (identical rules), before the triggers exist.
INSERT INTO credit_workspace_usage (workspace_id, month, used, updated_at)
SELECT workspace_id, month, SUM(used), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  FROM credit_member_usage GROUP BY workspace_id, month;

CREATE TRIGGER credit_workspace_usage_limit_insert BEFORE INSERT ON credit_workspace_usage
WHEN NEW.used > 0 AND EXISTS (SELECT 1 FROM credit_workspace_limits l WHERE l.workspace_id = NEW.workspace_id AND l.monthly_limit IS NOT NULL AND NEW.used > l.monthly_limit)
BEGIN SELECT RAISE(ABORT, 'workspace_limit'); END;

CREATE TRIGGER credit_workspace_usage_limit_update BEFORE UPDATE OF used ON credit_workspace_usage
WHEN NEW.used > OLD.used AND EXISTS (SELECT 1 FROM credit_workspace_limits l WHERE l.workspace_id = NEW.workspace_id AND l.monthly_limit IS NOT NULL AND NEW.used > l.monthly_limit)
BEGIN SELECT RAISE(ABORT, 'workspace_limit'); END;

-- ---------- Admin change guard ----------
-- Admin workspace changes start their batch with INSERT INTO admin_change_guard (ok) SELECT <still true?>.
-- If what the admin saw changed in between (a concurrent role change, removal or status change), the
-- trigger aborts the whole batch: no half-applied change, no audit entry for a change that didn't happen.
-- Nothing is ever stored in it.
CREATE TABLE admin_change_guard (ok INTEGER NOT NULL);
CREATE TRIGGER admin_change_guard_check BEFORE INSERT ON admin_change_guard
WHEN NEW.ok IS NOT 1
BEGIN SELECT RAISE(ABORT, 'admin_change_stale'); END;
CREATE TRIGGER admin_change_guard_never_store AFTER INSERT ON admin_change_guard
BEGIN DELETE FROM admin_change_guard; END;

-- Directory filters: who is restricted, and the latest activity per workspace (index exists: workspace_events_ws_idx).
-- "Has paid" filter: verified payments per workspace.
CREATE INDEX billing_payments_workspace ON billing_payments (workspace_id, created_at);
CREATE INDEX workspaces_restricted_idx ON workspaces (restricted_at) WHERE restricted_at IS NOT NULL;
