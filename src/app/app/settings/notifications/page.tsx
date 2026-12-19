import type { Metadata } from "next";
import { SettingsPageHeader as PageHeader } from "@/components/settings/kit";
import { getPreferences } from "@/lib/account/preferences";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { NotificationsForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notifications · UAEGTM" };

// Personal email notifications (C-81). Each switch is read by the notification job (every 15 minutes);
// these emails go to workspace owners and admins.
export default async function NotificationsPage() {
  const { core, actor, resolved } = await requireWorkspacePage();
  const p = await getPreferences(core, actor.userId);
  const manager = resolved.kind === "ok" && (resolved.context.role === "owner" || resolved.context.role === "admin");
  return (
    <div className="space-y-5">
      <PageHeader title="Notifications" description={`Emails we send to ${actor.email}. Only you see these settings.`} />
      <NotificationsForm initial={p.notify} manager={manager} />
    </div>
  );
}
