// MCP settings (C-90), in app_settings key 'mcp_settings'. Off by default; validated on read and write;
// every change is audit-logged with a reason. Enforced on the server: the consent page refuses new
// connections and every tool call is refused while MCP is off or a tool isn't allowed.

import { MCP_PRODUCTION_APPROVED } from "@/lib/access/settings";
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export const MCP_TOOLS = [
  "search_people",
  "search_companies",
  "search_local_businesses",
  "get_person_profile",
  "get_company_profile",
  "get_local_business_profile",
  "list_saved_lists",
  "get_list_records",
  "create_list",
  "add_records_to_list",
  "analyze_list",
  "get_credit_balance",
  "get_credit_usage",
  "reveal_person_email",
  "reveal_person_phone",
  "prepare_export",
] as const;
export type McpTool = (typeof MCP_TOOLS)[number];

export type McpSettings = {
  /** Master switch. Off: no new authorizations, and every tool call is refused. */
  enabled: boolean;
  /**
   * May revealed email/phone VALUES be returned to the AI client after a confirmed paid reveal?
   * Off until legal review L3 is cleared (founder, 2026-12-20). Off: the reveal still unlocks the
   * field for the workspace (shown inside UAEGTM) but the value never leaves through MCP.
   */
  returnRevealedValues: boolean;
  allowedTools: McpTool[];
  /** Tool calls per connection per minute (KV counter). */
  callsPerMinute: number;
  /** New client registrations per IP address per hour. */
  registrationsPerHour: number;
};

/** Where MCP may run: staging and development, and production since MCP_PRODUCTION_APPROVED (C-134; was staging only, C-90). */
export const mcpEnvironmentAllowed = (appEnv: string | undefined) => appEnv === "staging" || appEnv === "development" || (appEnv === "production" && MCP_PRODUCTION_APPROVED);

export const DEFAULT_MCP_SETTINGS: McpSettings = { enabled: false, returnRevealedValues: false, allowedTools: [...MCP_TOOLS], callsPerMinute: 60, registrationsPerHour: 10 };

const KEY = "mcp_settings";
const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export function validateMcpSettings(v: unknown): McpSettings | string {
  if (!v || typeof v !== "object") return "Invalid settings.";
  const o = v as Record<string, unknown>;
  if (typeof o.enabled !== "boolean" || typeof o.returnRevealedValues !== "boolean") return "Invalid settings.";
  if (!Array.isArray(o.allowedTools) || !o.allowedTools.every((t) => (MCP_TOOLS as readonly unknown[]).includes(t))) return "Choose tools from the list.";
  if (!int(o.callsPerMinute, 1, 600)) return "Calls per minute must be 1 to 600.";
  if (!int(o.registrationsPerHour, 1, 100)) return "Registrations per hour must be 1 to 100.";
  return { enabled: o.enabled, returnRevealedValues: o.returnRevealedValues, allowedTools: [...new Set(o.allowedTools as McpTool[])], callsPerMinute: o.callsPerMinute as number, registrationsPerHour: o.registrationsPerHour as number };
}

export async function getMcpSettings(core: Db): Promise<McpSettings> {
  const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!row) return DEFAULT_MCP_SETTINGS;
  try {
    const v = validateMcpSettings(JSON.parse(row.value));
    return typeof v === "string" ? DEFAULT_MCP_SETTINGS : v;
  } catch {
    return DEFAULT_MCP_SETTINGS;
  }
}

export async function saveMcpSettings(core: Db, admin: { email: string; ip?: string | null }, raw: unknown, reason: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = typeof reason === "string" ? reason.trim() : "";
  if (r.length < 10 || r.length > 500) return { ok: false, error: "Give a reason (10 to 500 characters)." };
  const v = validateMcpSettings(raw);
  if (typeof v === "string") return { ok: false, error: v };
  const before = await getMcpSettings(core);
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(v), at, admin.email),
    auditStatement(core, { actor: admin.email, action: "mcp.settings_changed", targetType: "app_settings", targetId: KEY, ip: admin.ip, detail: { reason: r, before, after: v } }, at),
  ]);
  return { ok: true };
}
