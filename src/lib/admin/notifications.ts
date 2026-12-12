// Admin notifications architecture.
// Notifications come from sources (e.g. failed backups, finished imports).
// No source exists yet, so the list is honestly empty. Never invent notifications.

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

/** Registered sources. Phase 1B.5 adds backups; 1B.4 adds imports. */
export const notificationSources: NotificationSource[] = [];

export async function listNotifications(sources: NotificationSource[] = notificationSources) {
  const all = (await Promise.all(sources.map((s) => s.list()))).flat();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
