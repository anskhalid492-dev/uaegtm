import type { Metadata } from "next";
import { SettingsPageHeader as PageHeader } from "@/components/settings/kit";
import { getPreferences } from "@/lib/account/preferences";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { ProfileForm } from "./profile";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile · UAEGTM" };

// Your own details. Name and photo are shown to people in your workspaces; job title and phone are
// yours (phone is never shown to others here).
export default async function ProfilePage() {
  const { core, actor, session, resolved } = await requireWorkspacePage();
  const role = resolved.kind === "ok" ? ROLE_LABELS[resolved.context.role] : null;
  const p = await getPreferences(core, actor.userId);
  return (
    <div className="space-y-5">
      <PageHeader title="Profile" description="How you appear to people in your workspaces." />
      <ProfileForm userId={actor.userId} role={role} initial={{ name: session.user.name ?? "", email: session.user.email, jobTitle: p.jobTitle ?? "", phone: p.phone ?? "", hasAvatar: p.hasAvatar }} />
    </div>
  );
}
