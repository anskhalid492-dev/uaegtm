import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getPreferences } from "@/lib/account/preferences";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { ProfileForm } from "./profile";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile · UAEGTM" };

// Your own details. Name and photo are shown to people in your workspaces; job title and phone are
// yours (phone is never shown to others here).
export default async function ProfilePage() {
  const { core, actor, session } = await requireWorkspacePage();
  const p = await getPreferences(core, actor.userId);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" description="How you appear to people in your workspaces." />
      <ProfileForm userId={actor.userId} initial={{ name: session.user.name ?? "", email: session.user.email, jobTitle: p.jobTitle ?? "", phone: p.phone ?? "", hasAvatar: p.hasAvatar }} />
    </div>
  );
}
