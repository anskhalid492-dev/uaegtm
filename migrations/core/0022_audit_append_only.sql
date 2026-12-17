-- W3.7 (C-67 decision 3): the admin audit log is append-only in the database itself, like the credit
-- ledger. Existing rows are kept untouched; inserts (every legitimate audit write) still work.
-- Rows can't be changed or removed by any code path or manual query against this database.
CREATE TRIGGER admin_audit_log_no_update BEFORE UPDATE ON admin_audit_log BEGIN SELECT RAISE(ABORT, 'admin_audit_log_append_only'); END;
CREATE TRIGGER admin_audit_log_no_delete BEFORE DELETE ON admin_audit_log BEGIN SELECT RAISE(ABORT, 'admin_audit_log_append_only'); END;

-- Filters on the audit log page (decision 4): by action, newest first.
CREATE INDEX idx_admin_audit_action ON admin_audit_log (action, id);
