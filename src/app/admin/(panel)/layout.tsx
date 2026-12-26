import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAppEnv } from "@/lib/app-env";
import { getAdminAccess, getAdminAuthMode } from "@/lib/admin/guard";
import { listNotifications } from "@/lib/admin/notifications";
import { backupNotificationSource } from "@/lib/backups/notifications";
import { seoNotificationSource } from "@/lib/seo/insights";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "UAEGTM Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  const { env } = await getCloudflareContext({ async: true });
  return (
    <AdminShell
      email={access.admin.email}
      appEnv={getAppEnv(env)}
      notifications={await listNotifications([backupNotificationSource(await getCoreDb()), seoNotificationSource(await getCoreDb())]).catch(() => [])}
      canSignOut={(await getAdminAuthMode()) === "password"}
    >
      {children}
    </AdminShell>
  );
}
