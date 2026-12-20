// The per-call gate for MCP tools (C-90). Every tool call, before anything else, re-checks on the server:
// MCP switched on, the connection still active and matching the token's person and workspace, the tool
// allowed and covered by the scopes the customer granted, the person still allowed by launch controls,
// membership of the workspace (suspended workspaces are refused by authorize()), and a per-connection
// rate limit. The workspace always comes from the token, never from tool arguments.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { emailAllowed, getLaunchControls, type LaunchControls } from "@/lib/launch/controls";
import { hasAnyAccess } from "@/lib/workspaces/access";
import type { Actor, Role } from "@/lib/workspaces/model";
import type { Context } from "@/lib/workspaces/service";
import { authorize } from "@/lib/workspaces/service";
import type { Principal } from "./bridge";
import type { McpScope } from "./oauth";
import { getMcpSettings, mcpEnvironmentAllowed, type McpSettings, type McpTool } from "./settings";

export type ToolCategory = "search" | "profile" | "list" | "credits" | "reveal" | "export" | "other";

export type McpCall = {
  core: Db;
  actor: Actor;
  workspaceId: string;
  role: Role;
  context: Context;
  settings: McpSettings;
  controls: LaunchControls;
  principal: Principal;
};

export class ToolRefusal extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type GateEnv = { DB: Db; KV?: KVNamespace; APP_ENV?: string };

export async function gateEnv(): Promise<GateEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env as unknown as GateEnv;
}

/** Throws ToolRefusal with a customer-safe message; returns the verified call context otherwise. */
export async function gate(env: GateEnv, p: Principal, tool: McpTool, scope: McpScope): Promise<McpCall> {
  const core = env.DB;
  // Staging only (C-90) until a reviewed code change approves production, whatever the admin switch says.
  if (!mcpEnvironmentAllowed(env.APP_ENV)) throw new ToolRefusal("mcp_disabled", "UAEGTM's MCP access isn't available yet. Use UAEGTM directly for now.");
  const settings = await getMcpSettings(core);
  if (!settings.enabled) throw new ToolRefusal("mcp_disabled", "UAEGTM's MCP access is switched off. Use UAEGTM directly for now.");
  const conn = await core
    .prepare("SELECT status, user_id, workspace_id FROM mcp_connections WHERE id = ?")
    .bind(p.connectionId)
    .first<{ status: string; user_id: string; workspace_id: string }>();
  if (!conn || conn.status !== "active" || conn.user_id !== p.userId || conn.workspace_id !== p.workspaceId) throw new ToolRefusal("connection_revoked", "This connection was disconnected. Connect UAEGTM again to continue.");
  if (!settings.allowedTools.includes(tool)) throw new ToolRefusal("tool_disabled", "This tool isn't available right now.");
  if (!p.scopes.includes(scope)) throw new ToolRefusal("insufficient_scope", `This connection wasn't allowed to do this. Reconnect UAEGTM and allow "${scope}".`);

  const user = await core.prepare(`SELECT id, email, emailVerified FROM "user" WHERE id = ?`).bind(p.userId).first<{ id: string; email: string; emailVerified: number }>();
  if (!user) throw new ToolRefusal("connection_revoked", "This account no longer exists.");
  const controls = await getLaunchControls(core, env);
  if (controls.maintenance) throw new ToolRefusal("maintenance", "UAEGTM is down for maintenance. Try again later.");
  if (!emailAllowed(controls, { exists: true, hasAccess: await hasAnyAccess(core, user.email) })) throw new ToolRefusal("access_closed", "Your UAEGTM access is currently closed.");
  const actor: Actor = { userId: user.id, email: user.email, emailVerified: Boolean(user.emailVerified) };
  const a = await authorize(core, actor, p.workspaceId, "workspace.view");
  if (!a.ok) throw new ToolRefusal(a.status === 404 ? "no_access" : "workspace_unavailable", a.status === 404 ? "You no longer have access to this workspace." : a.error);

  if (env.KV) {
    const minute = new Date().toISOString().slice(0, 16);
    const key = `mcp:rl:${p.connectionId}:${minute}`;
    const n = Number((await env.KV.get(key)) ?? "0");
    if (n >= settings.callsPerMinute) throw new ToolRefusal("rate_limited", "Too many requests from this connection. Wait a minute and try again.");
    await env.KV.put(key, String(n + 1), { expirationTtl: 120 });
  }
  return { core, actor, workspaceId: p.workspaceId, role: a.context.role, context: a.context, settings, controls, principal: p };
}

/** One row per call: ids, counts and outcome only (never arguments, values or tokens). */
export async function logCall(core: Db, p: Principal, tool: McpTool, category: ToolCategory, outcome: { ok: boolean; code?: string; credits?: number; records?: number }) {
  const at = new Date().toISOString();
  try {
    await core.batch([
      core
        .prepare("INSERT INTO mcp_tool_calls (id, connection_id, workspace_id, user_id, tool, category, ok, error_code, credits, record_count, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM mcp_connections WHERE id = ?)")
        .bind(crypto.randomUUID(), p.connectionId, p.workspaceId, p.userId, tool, category, outcome.ok ? 1 : 0, outcome.code?.slice(0, 64) ?? null, Math.max(0, outcome.credits ?? 0), Math.max(0, outcome.records ?? 0), at, p.connectionId),
      core.prepare("UPDATE mcp_connections SET last_used_at = ? WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)").bind(at, p.connectionId, new Date(Date.now() - 60_000).toISOString()),
    ]);
  } catch (e) {
    console.error("mcp call log failed", { tool, error: String((e as Error)?.message ?? e).slice(0, 120) });
  }
}
