// Google Sheets settings (C-91), in app_settings key 'google_sheets_settings'. Off by default
// everywhere; validated on read and write; every change is audit-logged with a reason. Enforced on
// the server: while off, no new connection, no new Sheets export and no delivery step runs.
// Production stays locked regardless until the founder approves (like reveals and exports).

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";
import { SHEETS_PRODUCTION_APPROVED } from "@/lib/access/settings";

export type GoogleSheetsSettings = {
  /** Master switch. Off: no connecting, no Sheets exports, deliveries pause (and resume when on). */
  enabled: boolean;
};

export const DEFAULT_GOOGLE_SHEETS: GoogleSheetsSettings = { enabled: false };
const KEY = "google_sheets_settings";

export async function getGoogleSheetsSettings(core: Db): Promise<GoogleSheetsSettings> {
  const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!row) return DEFAULT_GOOGLE_SHEETS;
  try {
    const v = JSON.parse(row.value) as { enabled?: unknown };
    return { enabled: v.enabled === true };
  } catch {
    return DEFAULT_GOOGLE_SHEETS;
  }
}

export type SheetsEnv = { APP_ENV?: string; GOOGLE_SHEETS_CLIENT_ID?: string; GOOGLE_SHEETS_CLIENT_SECRET?: string };

/** Whether Google OAuth credentials are configured for this environment (never their values). */
export const credentialsConfigured = (env: SheetsEnv) => Boolean(env.GOOGLE_SHEETS_CLIENT_ID && env.GOOGLE_SHEETS_CLIENT_SECRET);

export type SheetsGate = { ok: true } | { ok: false; code: "production_locked" | "not_configured" | "disabled"; message: string };

/** One check for every entry point: connect, export, picker and delivery. */
export async function sheetsGate(core: Db, env: SheetsEnv): Promise<SheetsGate> {
  if (env.APP_ENV !== "staging" && env.APP_ENV !== "development" && !(env.APP_ENV === "production" && SHEETS_PRODUCTION_APPROVED))
    return { ok: false, code: "production_locked", message: "Google Sheets exports aren't available yet." };
  if (!credentialsConfigured(env)) return { ok: false, code: "not_configured", message: "Google Sheets isn't set up yet." };
  if (!(await getGoogleSheetsSettings(core)).enabled) return { ok: false, code: "disabled", message: "Google Sheets exports are switched off." };
  return { ok: true };
}

export async function saveGoogleSheetsSettings(core: Db, admin: { email: string; ip?: string | null }, raw: unknown, reason: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = typeof reason === "string" ? reason.trim() : "";
  if (r.length < 10 || r.length > 500) return { ok: false, error: "Give a reason (10 to 500 characters)." };
  const o = (raw ?? {}) as { enabled?: unknown };
  if (typeof o.enabled !== "boolean") return { ok: false, error: "Invalid settings." };
  const v: GoogleSheetsSettings = { enabled: o.enabled };
  const before = await getGoogleSheetsSettings(core);
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(v), at, admin.email),
    auditStatement(core, { actor: admin.email, action: "google_sheets.settings_changed", targetType: "app_settings", targetId: KEY, ip: admin.ip, detail: { reason: r, before, after: v } }, at),
  ]);
  return { ok: true };
}
