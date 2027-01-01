// Admin audit log: append-only record of administrative actions and sign-ins.
// Store IDs and field NAMES only, never personal records, values or secrets.

import type { Db, DbStatement } from "../db/types";
import { nowIso } from "../db/types";

export type AuditAction =
  | "billing.stripe_key_set"
  | "billing.stripe_key_cleared"
  | "billing.stripe_key_checked"
  | "press.item_added"
  | "press.item_changed"
  | "press.item_file_replaced"
  | "press.item_status"
  | "press.item_deleted"
  | "press.items_reordered"
  | "press.text_saved"
  | "press.text_status"
  | "press.fact_changed"
  | "press.product_changed"
  | "press.case_changed"
  | "press.package_started"
  | "press.package_published"
  | "seo.metadata_changed"
  | "seo.redirect_changed"
  | "seo.robots_changed"
  | "seo.audit_started"
  | "seo.issue_changed"
  | "seo.keyword_changed"
  | "seo.overlap_reviewed"
  | "seo.gsc_connected"
  | "seo.gsc_disconnected"
  | "seo.settings_changed"
  | "blog.article_created"
  | "blog.article_saved"
  | "blog.article_review"
  | "blog.article_published"
  | "blog.article_scheduled"
  | "blog.article_unpublished"
  | "blog.article_archived"
  | "blog.article_restored"
  | "blog.article_deleted"
  | "blog.revision_restored"
  | "blog.category_changed"
  | "blog.tag_changed"
  | "blog.author_changed"
  | "blog.media_uploaded"
  | "blog.media_changed"
  | "blog.media_deleted"
  | "blog.redirect_removed"
  | "blog.settings_changed"
  | "email.draft_saved"
  | "email.published"
  | "email.enabled"
  | "email.disabled"
  | "email.test_sent"
  | "help.settings_changed"
  | "help.article_created"
  | "help.article_updated"
  | "help.article_published"
  | "help.article_scheduled"
  | "help.article_unpublished"
  | "help.article_archived"
  | "help.article_deleted"
  | "help.revision_restored"
  | "help.articles_reordered"
  | "help.category_changed"
  | "help.media_uploaded"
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
  | "workspace.restricted"
  | "workspace.restriction_lifted"
  | "workspace.member_role_changed"
  | "workspace.member_removed"
  | "workspace.invitation_revoked"
  | "workspace.ownership_transferred"
  | "credits.workspace_limit_changed"
  | "mcp.settings_changed"
  | "google_sheets.settings_changed"
  | "google_sheets.disconnected"
  | "export.refunded"
  | "mcp.connection_revoked"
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
  | "billing.pack_created"
  | "billing.pack_changed"
  | "billing.pack_price_changed"
  | "ai.settings_changed"
  | "ai.key_set"
  | "ai.key_cleared"
  | "ai.tested"
  | "verification.settings_changed"
  | "verification.key_set"
  | "verification.key_cleared"
  | "verification.tested"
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
  | "datamgmt.publish_started"
  | "datamgmt.source_read_started"
  | "datamgmt.source_read"
  | "datamgmt.batch_withdrawn"
  | "settings.data_access_changed"
  | "identity.operation_run"
  | "system.health_checked"
  | "support.replied"
  | "support.note_added"
  | "support.updated";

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

export type AuditFilter = {
  /** Exact admin email (or "system", "anonymous"). */
  actor?: string;
  /** Exact action key, or a prefix ending in "." (e.g. "billing.") for a whole group. */
  action?: string;
  /** Exact target id (workspace, source, import…), optionally with its type. */
  targetId?: string;
  targetType?: string;
  /** ISO-8601 instants, from inclusive, to exclusive. */
  from?: string;
  to?: string;
};

/** Newest first. `before` is the id of the last row on the previous page. Filters are optional (C-67 decision 4). */
export async function listAudit(
  db: Db,
  opts: { before?: number; limit?: number } & AuditFilter = {},
): Promise<{ rows: AuditRow[]; nextBefore: number | null }> {
  const limit = Math.min(Math.max(opts.limit ?? AUDIT_PAGE_SIZE, 1), 200);
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => {
    where.push(sql);
    args.push(...v);
  };
  if (opts.actor) add("actor = ?", opts.actor);
  if (opts.action?.endsWith(".")) add("substr(action, 1, ?) = ?", opts.action.length, opts.action);
  else if (opts.action) add("action = ?", opts.action);
  if (opts.targetId) add("target_id = ?", opts.targetId);
  if (opts.targetType) add("target_type = ?", opts.targetType);
  if (opts.from) add("at >= ?", opts.from);
  if (opts.to) add("at < ?", opts.to);
  if (opts.before !== undefined) add("id < ?", opts.before);
  const { results } = await db
    .prepare(`SELECT * FROM admin_audit_log${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY id DESC LIMIT ?`)
    .bind(...args, limit + 1)
    .all<AuditRow>();
  const rows = results.slice(0, limit);
  return { rows, nextBefore: results.length > limit ? rows[rows.length - 1].id : null };
}

/** Distinct admins seen in the log (for the filter list), newest activity first. */
export async function auditActors(db: Db): Promise<string[]> {
  const { results } = await db.prepare("SELECT actor FROM admin_audit_log GROUP BY actor ORDER BY MAX(id) DESC LIMIT 100").all<{ actor: string }>();
  return results.map((r) => r.actor);
}
