// Admin audit log: append-only record of administrative actions and sign-ins.
// Store IDs and field NAMES only, never personal records, values or secrets.

import type { Db, DbStatement } from "../db/types";
import { nowIso } from "../db/types";

export type AuditAction =
  | "admin.login.success"
  | "admin.login.failed"
  | "admin.login.locked"
  | "admin.login.bot_check_failed"
  | "data_source.created"
  | "data_source.updated"
  | "import_job.created"
  | "import_job.status_changed"
  | "import_job.mapping_saved"
  | "import_file.upload_started"
  | "import_file.uploaded"
  | "import_file.removed"
  | "mapping_template.saved"
  | "import_job.completed"
  | "import_job.records_exported"
  | "backup.settings_changed"
  | "backup.requested"
  | "benchmark.started"
  | "benchmark.pause_requested"
  | "backup.succeeded"
  | "backup.failed"
  | "backup.downloaded"
  | "backup.drill_started"
  | "backup.drill_passed"
  | "backup.drill_failed"
  | "launch.controls_changed"
  | "launch.access_granted"
  | "launch.access_revoked"
  | "workspace.limits_changed"
  | "workspace.suspended"
  | "workspace.reactivated"
  | "admin_note.added"
  | "invitation.platform_sent"
  | "invitation.platform_revoked"
  | "credits.granted"
  | "credits.deducted"
  | "credits.refunded"
  | "credits.lot_revoked"
  | "credits.chargeback"
  | "credits.taken_back"
  | "billing.settings_changed"
  | "billing.test_purchase_started"
  | "billing.refund_requested"
  | "billing.review_decided"
  | "billing.dispute_blocked"
  | "billing.event_retried"
  | "credits.expiry_changed"
  | "credits.hold_released"
  | "credits.spending_blocked"
  | "credits.spending_unblocked"
  | "credits.review_set"
  | "credits.review_cleared"
  | "credits.shortfall_resolved"
  | "credits.member_limit_changed"
  | "credits.price_changed"
  | "credits.policies_changed"
  | "credits.trial_settings_changed"
  | "credits.trial_override"
  | "privacy.suppression_applied"
  | "privacy.suppression_lifted"
  | "privacy.suppression_replayed"
  | "settings.contact_email_changed"
  | "settings.test_email_sent"
  | "reference.place_saved"
  | "reference.place_status"
  | "reference.alias_added"
  | "reference.alias_removed"
  | "reference.places_imported"
  | "reference.taxonomy_saved"
  | "reference.taxonomy_status"
  | "reference.taxonomy_merged"
  | "reference.mapping_saved"
  | "reference.mapping_removed"
  | "reference.field_classified"
  | "datamgmt.checks_run"
  | "datamgmt.review_resolved"
  | "datamgmt.normalize_started"
  | "datamgmt.normalize_completed"
  | "identity.match_decided"
  | "identity.match_undone"
  | "identity.group_decided"
  | "identity.group_undone"
  | "local.record_corrected"
  | "datamgmt.batch_published"
  | "datamgmt.batch_withdrawn"
  | "settings.data_access_changed"
  | "identity.operation_run";

export type AuditEntry = {
  actor: string;
  action: AuditAction;
  targetType?: string;
  targetId?: string;
  ip?: string | null;
  detail?: Record<string, unknown>;
};

export type AuditRow = {
  id: number;
  at: string;
  actor: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  ip: string | null;
  detail: string | null;
};

/** Statement form, so an audit row can be written in the same transaction as the change. */
export function auditStatement(db: Db, e: AuditEntry, at = nowIso()): DbStatement {
  return db
    .prepare(
      "INSERT INTO admin_audit_log (at, actor, action, target_type, target_id, ip, detail) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(at, e.actor, e.action, e.targetType ?? null, e.targetId ?? null, e.ip ?? null, e.detail ? JSON.stringify(e.detail) : null);
}

export async function writeAudit(db: Db, e: AuditEntry): Promise<void> {
  await auditStatement(db, e).run();
}

export const AUDIT_PAGE_SIZE = 50;

/** Newest first. `before` is the id of the last row on the previous page. */
export async function listAudit(
  db: Db,
  opts: { before?: number; limit?: number } = {},
): Promise<{ rows: AuditRow[]; nextBefore: number | null }> {
  const limit = Math.min(Math.max(opts.limit ?? AUDIT_PAGE_SIZE, 1), 200);
  const stmt =
    opts.before !== undefined
      ? db.prepare("SELECT * FROM admin_audit_log WHERE id < ? ORDER BY id DESC LIMIT ?").bind(opts.before, limit + 1)
      : db.prepare("SELECT * FROM admin_audit_log ORDER BY id DESC LIMIT ?").bind(limit + 1);
  const { results } = await stmt.all<AuditRow>();
  const rows = results.slice(0, limit);
  return { rows, nextBefore: results.length > limit ? rows[rows.length - 1].id : null };
}
