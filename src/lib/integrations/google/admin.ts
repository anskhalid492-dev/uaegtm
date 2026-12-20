// Admin → Google Sheets (C-91): the global switch, usage, delivery failures and connections.
// Ids, names, counts and short error codes only: never tokens, spreadsheet contents or contact values.
import type { Db } from "@/lib/db/types";
import { auditStatement } from "@/lib/audit/log";
import { nowIso } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { disconnect } from "./connections";
import type { OAuthClient } from "./oauth";

export type SheetsStats = { activeConnections: number; exports7d: number; delivered7d: number; failed7d: number; pending: number; rows7d: number };
export type AdminDelivery = {
  export_id: string;
  workspace_id: string;
  workspace_name: string | null;
  user_email: string | null;
  kind: string;
  mode: string;
  status: string;
  rows_written: number;
  rows_left_out: number;
  records: number;
  credits: number;
  refunded_at: string | null;
  last_error: string | null;
  attempts: number;
  created_at: string;
};
export type AdminConnection = { id: string; workspace_id: string; workspace_name: string | null; user_id: string; user_email: string | null; google_email: string | null; status: string; created_at: string; last_ok_at: string | null; last_error: string | null };

export async function sheetsStats(core: Db, now = new Date()): Promise<SheetsStats> {
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const r = await core
    .prepare(
      `SELECT (SELECT COUNT(*) FROM google_connections WHERE status = 'active') AS activeConnections,
              (SELECT COUNT(*) FROM export_deliveries WHERE created_at >= ?1) AS exports7d,
              (SELECT COUNT(*) FROM export_deliveries WHERE created_at >= ?1 AND status = 'delivered') AS delivered7d,
              (SELECT COUNT(*) FROM export_deliveries WHERE created_at >= ?1 AND status = 'failed') AS failed7d,
              (SELECT COUNT(*) FROM export_deliveries WHERE status IN ('queued','writing')) AS pending,
              (SELECT COALESCE(SUM(rows_written), 0) FROM export_deliveries WHERE created_at >= ?1) AS rows7d`,
    )
    .bind(since)
    .first<SheetsStats>();
  return r ?? { activeConnections: 0, exports7d: 0, delivered7d: 0, failed7d: 0, pending: 0, rows7d: 0 };
}

export async function adminDeliveries(core: Db, status: string): Promise<AdminDelivery[]> {
  const where = ["queued", "writing", "delivered", "failed"].includes(status) ? "WHERE v.status = ?" : "";
  const st = core.prepare(
    `SELECT v.export_id, v.workspace_id, w.name AS workspace_name, u.email AS user_email, e.kind, v.mode, v.status, v.rows_written, v.rows_left_out,
            e.records_included AS records, e.credits_charged AS credits, e.refunded_at, v.last_error, v.attempts, v.created_at
       FROM export_deliveries v JOIN exports e ON e.id = v.export_id LEFT JOIN workspaces w ON w.id = v.workspace_id LEFT JOIN "user" u ON u.id = v.user_id
       ${where} ORDER BY v.created_at DESC LIMIT 200`,
  );
  return (await (where ? st.bind(status) : st).all<AdminDelivery>()).results;
}

export async function adminSheetConnections(core: Db): Promise<AdminConnection[]> {
  return (
    await core
      .prepare(
        `SELECT c.id, c.workspace_id, w.name AS workspace_name, c.user_id, u.email AS user_email, c.google_email, c.status, c.created_at, c.last_ok_at, c.last_error
           FROM google_connections c LEFT JOIN workspaces w ON w.id = c.workspace_id LEFT JOIN "user" u ON u.id = c.user_id
          ORDER BY (c.status = 'active') DESC, c.updated_at DESC LIMIT 200`,
      )
      .all<AdminConnection>()
  ).results;
}

/** Removes a member's connection (e.g. abuse or a support request). Reason required, audited. */
export async function adminDisconnect(core: Db, env: PrivacyKeyEnv, client: OAuthClient | null, admin: { email: string; ip?: string | null }, connectionId: string, reason: unknown) {
  const r = typeof reason === "string" ? reason.trim() : "";
  if (r.length < 10 || r.length > 500) return { ok: false as const, error: "Give a reason (10 to 500 characters).", status: 400 };
  const c = await core.prepare("SELECT workspace_id, user_id FROM google_connections WHERE id = ? AND status = 'active'").bind(connectionId).first<{ workspace_id: string; user_id: string }>();
  if (!c) return { ok: false as const, error: "Connection not found or already removed.", status: 404 };
  await disconnect(core, env, client, c.workspace_id, c.user_id, `admin:${admin.email}`);
  await auditStatement(core, { actor: admin.email, action: "google_sheets.disconnected", targetType: "google_connection", targetId: connectionId, ip: admin.ip, detail: { reason: r, workspace: c.workspace_id } }, nowIso()).run();
  return { ok: true as const };
}
