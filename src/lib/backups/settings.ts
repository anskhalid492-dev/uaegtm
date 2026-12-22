// Backup settings, editable in Admin → Backup management.

import type { AppEnv } from "../app-env";
import { auditStatement } from "../audit/log";
import { nowIso, type Db } from "../db/types";

/** daily: every night at 02:00 UAE. monthly: the 1st of the month at 02:00 UAE. */
export type BackupFrequency = "daily" | "monthly";
export const BACKUP_FREQUENCIES: readonly BackupFrequency[] = ["daily", "monthly"];
export type BackupSettings = { enabled: boolean; frequency: BackupFrequency; retentionDays: number };

/**
 * Defaults when nothing has been saved in this environment (C-95, founder 2026-12-22, amends C-52):
 * production backs up daily and keeps 14 days during the initial production period; staging and
 * development back up monthly and keep ~62 days (the last two months' files). Saved settings win.
 */
export function defaultBackupSettings(appEnv: AppEnv): BackupSettings {
  return appEnv === "production" ? { enabled: true, frequency: "daily", retentionDays: 14 } : { enabled: true, frequency: "monthly", retentionDays: 62 };
}
export const RETENTION_LIMITS = { min: 7, max: 365 };
/** The newest successful backups per database are always kept, whatever their age. */
export const ALWAYS_KEEP = 2;
const KEY = "backups";

export async function getBackupSettings(core: Db, appEnv: AppEnv): Promise<BackupSettings> {
  const d = defaultBackupSettings(appEnv);
  const r = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!r) return d;
  const v = JSON.parse(r.value) as Partial<BackupSettings>;
  return {
    enabled: typeof v.enabled === "boolean" ? v.enabled : d.enabled,
    // Settings saved before C-95 have no frequency: they get this environment's default.
    frequency: BACKUP_FREQUENCIES.includes(v.frequency as BackupFrequency) ? (v.frequency as BackupFrequency) : d.frequency,
    retentionDays: typeof v.retentionDays === "number" ? v.retentionDays : d.retentionDays,
  };
}

export function validateBackupSettings(raw: unknown): BackupSettings | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (typeof r.enabled !== "boolean") return "Choose whether scheduled backups are on.";
  if (!BACKUP_FREQUENCIES.includes(r.frequency as BackupFrequency)) return "Choose daily or monthly backups.";
  const d = r.retentionDays;
  if (typeof d !== "number" || !Number.isInteger(d) || d < RETENTION_LIMITS.min || d > RETENTION_LIMITS.max)
    return `Keep backups for ${RETENTION_LIMITS.min} to ${RETENTION_LIMITS.max} days.`;
  return { enabled: r.enabled, frequency: r.frequency as BackupFrequency, retentionDays: d };
}

/**
 * The scheduled backup to start at this nightly tick (cron 22:00 UTC = 02:00 UAE), or null.
 * Ids are deterministic per UAE day (daily) or month (monthly), so a repeated tick never starts a
 * second backup for the same period.
 */
export function scheduledBackupId(frequency: BackupFrequency, scheduledTime: number): string | null {
  const uae = new Date(scheduledTime + 4 * 3_600_000);
  if (frequency === "daily") return `backup-${uae.toISOString().slice(0, 10)}`;
  return uae.getUTCDate() === 1 ? `backup-${uae.toISOString().slice(0, 7)}` : null;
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
