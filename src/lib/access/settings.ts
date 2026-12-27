// Reveal and export switches and limits (Phase 3.4, C-56 §7). Admin-editable in app_settings, validated
// on read and write, audit-logged, and enforced on the server by every reveal and export path.
//
// Hard rules that no setting can override:
// - Production: reveals and exports may run only because the founder approved activation
//   (PRODUCTION_ACTIVATION_APPROVED, C-148); each still needs its admin switch turned on.
// - Real data: allowed by the founder's approval (REAL_DATA_PROCESSING_APPROVED in normalize/batch.ts, C-148).
// - Test prices are never treated as commercial prices: on production a test price refuses the charge.

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

/**
 * Founder approval for production activation (C-56 §6; approved C-148, 2026-12-27). The admin switches
 * (reveals, exports) still start off and are turned on in Admin → Data access. Changing this needs a
 * decision-register entry.
 */
export const PRODUCTION_ACTIVATION_APPROVED = true;
/**
 * Founder approval (C-134, 2026-12-25): the MCP server and Google Sheets connections may run in production.
 * Separate from PRODUCTION_ACTIVATION_APPROVED on purpose: reveals and exports stay locked in production, so
 * MCP's paid tools and Sheets deliveries are still refused there. Each admin switch stays off until turned on.
 */
export const MCP_PRODUCTION_APPROVED = true;
export const SHEETS_PRODUCTION_APPROVED = true;

export type AccessSettings = {
  revealsEnabled: boolean;
  exportsEnabled: boolean;
  /** Most records one bulk reveal may cover. */
  maxBulkRevealRecords: number;
  maxExportRecords: number;
  exportsPerUserPerDay: number;
  exportsPerWorkspacePerDay: number;
  /** Downloads streaming at the same time. */
  concurrentDownloadsPerUser: number;
  concurrentDownloadsPerWorkspace: number;
  /** Export confirmations per user per minute. */
  exportRequestsPerMinute: number;
  /** How long an export's record list may be streamed again for free. */
  redownloadDays: number;
};

export const DEFAULT_ACCESS: AccessSettings = {
  revealsEnabled: false,
  exportsEnabled: false,
  maxBulkRevealRecords: 100,
  maxExportRecords: 10_000,
  exportsPerUserPerDay: 20,
  exportsPerWorkspacePerDay: 50,
  concurrentDownloadsPerUser: 1,
  concurrentDownloadsPerWorkspace: 3,
  exportRequestsPerMinute: 5,
  redownloadDays: 7,
};

const KEY = "data_access";
const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export function validateAccess(v: unknown): AccessSettings | string {
  if (typeof v !== "object" || v === null) return "Invalid settings.";
  const o = v as Record<string, unknown>;
  if (typeof o.revealsEnabled !== "boolean" || typeof o.exportsEnabled !== "boolean") return "Choose whether reveals and exports are on.";
  const checks: [keyof AccessSettings, number, number, string][] = [
    ["maxBulkRevealRecords", 1, 1_000, "Bulk reveal limit must be 1 to 1,000 records."],
    ["maxExportRecords", 1, 10_000, "Export limit must be 1 to 10,000 records (the measured maximum)."],
    ["exportsPerUserPerDay", 0, 1_000, "Exports per user per day must be 0 to 1,000."],
    ["exportsPerWorkspacePerDay", 0, 10_000, "Exports per workspace per day must be 0 to 10,000."],
    ["concurrentDownloadsPerUser", 1, 5, "Concurrent downloads per user must be 1 to 5."],
    ["concurrentDownloadsPerWorkspace", 1, 20, "Concurrent downloads per workspace must be 1 to 20."],
    ["exportRequestsPerMinute", 1, 60, "Export requests per minute must be 1 to 60."],
    ["redownloadDays", 1, 7, "Free re-download window must be 1 to 7 days (C-57: record lists are deleted after 7 days)."],
  ];
  for (const [k, min, max, msg] of checks) if (!int(o[k], min, max)) return msg;
  return Object.fromEntries(Object.keys(DEFAULT_ACCESS).map((k) => [k, o[k]])) as AccessSettings;
}

export async function getAccess(core: Db): Promise<AccessSettings> {
  try {
    const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
    if (!row) return DEFAULT_ACCESS;
    const v = validateAccess({ ...DEFAULT_ACCESS, ...JSON.parse(row.value) });
    return typeof v === "string" ? DEFAULT_ACCESS : v;
  } catch {
    return DEFAULT_ACCESS; // unreadable settings fail closed (defaults are off)
  }
}

export async function saveAccess(core: Db, raw: unknown, actor: { email: string; ip?: string | null }): Promise<{ ok: true; settings: AccessSettings } | { ok: false; error: string }> {
  const v = validateAccess(raw);
  if (typeof v === "string") return { ok: false, error: v };
  const before = await getAccess(core);
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(v), at, actor.email),
    auditStatement(core, { actor: actor.email, action: "settings.data_access_changed", targetType: "settings", targetId: KEY, ip: actor.ip, detail: { from: before, to: v } }, at),
  ]);
  return { ok: true, settings: v };
}

export type Gate = { ok: true } | { ok: false; code: "disabled" | "production_locked"; message: string };

/** Whether reveals or exports may run here at all (before any record-level check). */
export function gate(feature: "reveals" | "exports", settings: AccessSettings, appEnv: string | undefined): Gate {
  // An unknown or missing environment never runs (fail closed); production only with the founder's approval.
  const known = appEnv === "staging" || appEnv === "development" || appEnv === "production";
  if (!known || (appEnv === "production" && !PRODUCTION_ACTIVATION_APPROVED))
    return { ok: false, code: "production_locked", message: feature === "reveals" ? "Revealing contact details isn't available yet." : "Exports aren't available yet." };
  const on = feature === "reveals" ? settings.revealsEnabled : settings.exportsEnabled;
  return on ? { ok: true } : { ok: false, code: "disabled", message: feature === "reveals" ? "Revealing contact details is switched off." : "Exports are switched off." };
}
