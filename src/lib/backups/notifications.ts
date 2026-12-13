// Admin notifications from backups: failed backups and failed restore drills of the last 7 days.
import type { AdminNotification, NotificationSource } from "../admin/notifications";
import type { Db } from "../db/types";
import { DATABASE_LABELS, recentFailures } from "./backup";

export function backupNotificationSource(core: Db, now = new Date()): NotificationSource {
  return {
    id: "backups",
    async list(): Promise<AdminNotification[]> {
      const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
      const failures = await recentFailures(core, since);
      const { results: drills } = await core
        .prepare("SELECT id, started_at, error FROM restore_drills WHERE status = 'failed' AND started_at >= ? ORDER BY started_at DESC")
        .bind(since)
        .all<{ id: string; started_at: string; error: string | null }>();
      return [
        ...failures.map((f) => ({
          id: `backup:${f.id}`,
          level: "error" as const,
          title: `Backup failed: ${DATABASE_LABELS[f.database]}`,
          body: f.error ?? undefined,
          createdAt: f.startedAt,
          href: "/admin/backups",
          read: false,
        })),
        ...drills.map((d) => ({
          id: `drill:${d.id}`,
          level: "error" as const,
          title: "Restore drill failed",
          body: d.error ?? undefined,
          createdAt: d.started_at,
          href: "/admin/backups",
          read: false,
        })),
      ];
    },
  };
}
