// MCP connections (C-90): listing for Settings and Admin, revocation, and usage statistics.
// Revocation marks the row revoked FIRST (every tool call checks it, so access ends at once, even
// before KV's eventual consistency catches up) and then revokes the OAuth grant, which ends every
// access and refresh token. Never returns tokens or secrets.

import { auditStatement } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { can } from "@/lib/workspaces/authz";
import type { Actor } from "@/lib/workspaces/model";
import { authorize, eventStatement } from "@/lib/workspaces/service";
import { oauthApi, type ConsentEnv } from "./consent";

export type ConnectionRow = {
  id: string;
  user_id: string;
  user_email: string | null;
  workspace_id: string;
  workspace_name: string | null;
  client_name: string;
  client_kind: "claude" | "chatgpt" | "other";
  client_domain: string | null;
  scopes: string;
  status: "active" | "revoked";
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  calls: number;
};

const COLS = `c.id, c.user_id, u.email AS user_email, c.workspace_id, w.name AS workspace_name, c.client_name, c.client_kind, c.client_domain, c.scopes, c.status, c.created_at, c.last_used_at, c.revoked_at, c.revoked_by,
  (SELECT COUNT(*) FROM mcp_tool_calls t WHERE t.connection_id = c.id) AS calls`;
const FROM = `FROM mcp_connections c LEFT JOIN "user" u ON u.id = c.user_id LEFT JOIN workspaces w ON w.id = c.workspace_id`;

/** Settings → Integrations: your own connections in this workspace; owners also see everyone's. */
export async function connectionsFor(core: Db, actor: Actor, workspaceId: string): Promise<{ rows: ConnectionRow[]; all: boolean }> {
  const a = await authorize(core, actor, workspaceId, "workspace.view");
  if (!a.ok) return { rows: [], all: false };
  const all = can(a.context.role, "policies.manage");
  const { results } = await core
    .prepare(`SELECT ${COLS} ${FROM} WHERE c.workspace_id = ? AND (? = 1 OR c.user_id = ?) ORDER BY c.status, c.created_at DESC LIMIT 100`)
    .bind(workspaceId, all ? 1 : 0, actor.userId)
    .all<ConnectionRow>();
  return { rows: results, all };
}

async function revoke(core: Db, env: ConsentEnv, id: string, by: string, extra: (row: { workspace_id: string; user_id: string; grant_id: string }, at: string) => ReturnType<Db["prepare"]>[]) {
  const row = await core.prepare("SELECT workspace_id, user_id, grant_id, status FROM mcp_connections WHERE id = ?").bind(id).first<{ workspace_id: string; user_id: string; grant_id: string; status: string }>();
  if (!row) return { ok: false as const, status: 404 as const, error: "Connection not found." };
  if (row.status === "revoked") return { ok: true as const };
  const at = new Date().toISOString();
  await core.batch([core.prepare("UPDATE mcp_connections SET status = 'revoked', revoked_at = ?, revoked_by = ? WHERE id = ? AND status = 'active'").bind(at, by, id), ...extra(row, at)]);
  try {
    await oauthApi(env).revokeGrant(row.grant_id, row.user_id);
  } catch (e) {
    // The row is already revoked, so tool calls are refused; the grant also expires on its own.
    console.error("mcp grant revoke failed", { connection: id, error: String((e as Error)?.message ?? e).slice(0, 120) });
  }
  return { ok: true as const };
}

/** Customer disconnect: your own connection, or any in the workspace for owners. */
export async function customerRevoke(core: Db, env: ConsentEnv, actor: Actor, workspaceId: string, id: string) {
  const row = await core.prepare("SELECT user_id FROM mcp_connections WHERE id = ? AND workspace_id = ?").bind(id, workspaceId).first<{ user_id: string }>();
  if (!row) return { ok: false as const, status: 404 as const, error: "Connection not found." };
  const a = await authorize(core, actor, workspaceId, "workspace.view");
  if (!a.ok) return { ok: false as const, status: 404 as const, error: "Connection not found." };
  if (row.user_id !== actor.userId && !can(a.context.role, "policies.manage")) return { ok: false as const, status: 403 as const, error: "Only the workspace owner can disconnect someone else's connection." };
  return revoke(core, env, id, `customer:${actor.userId}`, (r, at) => [eventStatement(core, r.workspace_id, actor.userId, "integration.mcp_disconnected", id, undefined, at)]);
}

/** Admin revoke: needs a reason; audited. */
export async function adminRevoke(core: Db, env: ConsentEnv, admin: { email: string; ip?: string | null }, id: string, reason: unknown) {
  const r = typeof reason === "string" ? reason.trim() : "";
  if (r.length < 10 || r.length > 500) return { ok: false as const, status: 400 as const, error: "Give a reason (10 to 500 characters)." };
  return revoke(core, env, id, `admin:${admin.email}`, (row, at) => [
    eventStatement(core, row.workspace_id, null, "integration.mcp_disconnected", id, { by: "uaegtm" }, at),
    auditStatement(core, { actor: admin.email, action: "mcp.connection_revoked", targetType: "workspace", targetId: row.workspace_id, ip: admin.ip, detail: { connectionId: id, reason: r } }, at),
  ]);
}

// ---------- admin views ----------

export async function adminConnections(core: Db, status: "" | "active" | "revoked"): Promise<ConnectionRow[]> {
  const { results } = await core.prepare(`SELECT ${COLS} ${FROM} WHERE (? = '' OR c.status = ?) ORDER BY c.created_at DESC LIMIT 200`).bind(status, status).all<ConnectionRow>();
  return results;
}

export type McpStats = {
  activeConnections: number;
  totalCalls: number;
  calls7d: number;
  errors7d: number;
  byCategory7d: { category: string; calls: number; errors: number; credits: number }[];
  byWorkspace7d: { workspace_id: string; workspace_name: string | null; calls: number; errors: number; credits: number }[];
  byTool7d: { tool: string; calls: number; errors: number }[];
  recent: { created_at: string; tool: string; ok: number; error_code: string | null; workspace_name: string | null; client_kind: string | null; credits: number }[];
};

export async function mcpStats(core: Db, now = new Date()): Promise<McpStats> {
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [a, cat, ws, tool, recent] = await Promise.all([
    core
      .prepare("SELECT (SELECT COUNT(*) FROM mcp_connections WHERE status = 'active') AS active, (SELECT COUNT(*) FROM mcp_tool_calls) AS total, (SELECT COUNT(*) FROM mcp_tool_calls WHERE created_at >= ?1) AS c7, (SELECT COUNT(*) FROM mcp_tool_calls WHERE created_at >= ?1 AND ok = 0) AS e7")
      .bind(since)
      .first<{ active: number; total: number; c7: number; e7: number }>(),
    core.prepare("SELECT category, COUNT(*) AS calls, SUM(ok = 0) AS errors, SUM(credits) AS credits FROM mcp_tool_calls WHERE created_at >= ? GROUP BY category ORDER BY calls DESC").bind(since).all<{ category: string; calls: number; errors: number; credits: number }>(),
    core
      .prepare("SELECT t.workspace_id, w.name AS workspace_name, COUNT(*) AS calls, SUM(t.ok = 0) AS errors, SUM(t.credits) AS credits FROM mcp_tool_calls t LEFT JOIN workspaces w ON w.id = t.workspace_id WHERE t.created_at >= ? GROUP BY t.workspace_id ORDER BY calls DESC LIMIT 50")
      .bind(since)
      .all<{ workspace_id: string; workspace_name: string | null; calls: number; errors: number; credits: number }>(),
    core.prepare("SELECT tool, COUNT(*) AS calls, SUM(ok = 0) AS errors FROM mcp_tool_calls WHERE created_at >= ? GROUP BY tool ORDER BY calls DESC").bind(since).all<{ tool: string; calls: number; errors: number }>(),
    core
      .prepare("SELECT t.created_at, t.tool, t.ok, t.error_code, w.name AS workspace_name, c.client_kind, t.credits FROM mcp_tool_calls t LEFT JOIN workspaces w ON w.id = t.workspace_id LEFT JOIN mcp_connections c ON c.id = t.connection_id ORDER BY t.created_at DESC LIMIT 50")
      .all<{ created_at: string; tool: string; ok: number; error_code: string | null; workspace_name: string | null; client_kind: string | null; credits: number }>(),
  ]);
  return { activeConnections: a?.active ?? 0, totalCalls: a?.total ?? 0, calls7d: a?.c7 ?? 0, errors7d: a?.e7 ?? 0, byCategory7d: cat.results, byWorkspace7d: ws.results, byTool7d: tool.results, recent: recent.results };
}
