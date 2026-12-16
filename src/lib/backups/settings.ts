// Backup settings, editable in Admin → Backup management.

import { auditStatement } from "../audit/log";
import { nowIso, type Db } from "../db/types";

export type BackupSettings = { enabled: boolean; retentionDays: number };
/** Monthly backups (founder, 2026-12-16): ~62 days keeps the last two months' files. */
export const DEFAULT_BACKUP_SETTINGS: BackupSettings = { enabled: true, retentionDays: 62 };
export const RETENTION_LIMITS = { min: 7, max: 365 };
/** The newest successful backups per database are always kept, whatever their age. */
export const ALWAYS_KEEP = 2;
const KEY = "backups";

export async function getBackupSettings(core: Db): Promise<BackupSettings> {
  const r = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!r) return DEFAULT_BACKUP_SETTINGS;
  const v = JSON.parse(r.value) as Partial<BackupSettings>;
  return {
    enabled: typeof v.enabled === "boolean" ? v.enabled : DEFAULT_BACKUP_SETTINGS.enabled,
    retentionDays: typeof v.retentionDays === "number" ? v.retentionDays : DEFAULT_BACKUP_SETTINGS.retentionDays,
  };
}

export function validateBackupSettings(raw: unknown): BackupSettings | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (typeof r.enabled !== "boolean") return "Choose whether monthly backups are on.";
  const d = r.retentionDays;
  if (typeof d !== "number" || !Number.isInteger(d) || d < RETENTION_LIMITS.min || d > RETENTION_LIMITS.max)
    return `Keep backups for ${RETENTION_LIMITS.min} to ${RETENTION_LIMITS.max} days.`;
  return { enabled: r.enabled, retentionDays: d };
}

export async function saveBackupSettings(core: Db, s: BackupSettings, actor: { email: string; ip?: string | null }) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(s), at, actor.email),
    auditStatement(core, { actor: actor.email, action: "backup.settings_changed", targetType: "settings", targetId: KEY, ip: actor.ip, detail: { ...s } }, at),
  ]);
}
