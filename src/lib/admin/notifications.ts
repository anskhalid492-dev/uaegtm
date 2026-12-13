// Admin notifications architecture.
// Notifications come from sources (e.g. failed backups, finished imports).
// Sources read real records only (e.g. src/lib/backups/notifications.ts). Never invent notifications.

export type NotificationLevel = "info" | "success" | "warning" | "error";

export type AdminNotification = {
  id: string;
  level: NotificationLevel;
  title: string;
  body?: string;
  /** ISO-8601 UTC */
  createdAt: string;
  href?: string;
  read: boolean;
};

export interface NotificationSource {
  id: string;
  list(): Promise<AdminNotification[]>;
}

/** Default sources (none); the admin layout passes the live ones, such as backups. */
export const notificationSources: NotificationSource[] = [];

export async function listNotifications(sources: NotificationSource[] = notificationSources) {
  const all = (await Promise.all(sources.map((s) => s.list()))).flat();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
