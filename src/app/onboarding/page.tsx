import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getPreferences } from "@/lib/account/preferences";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { pendingForEmail } from "@/lib/workspaces/invitations";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { listMemberships } from "@/lib/workspaces/service";
import { requireSignedInPage } from "@/lib/workspaces/server";
import { OnboardingWizard } from "./onboarding-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up UAEGTM" };

// First-time setup in five steps (founder brief, 2026-12-18). Every step is saved as you go and the
// flow resumes at the first unfinished step. Personal answers go to the person's own preferences,
// company facts to the workspace (through the existing workspace service), and nobody gets a second
// workspace: people who already belong to one, or have a pending invitation, join instead.
export default async function OnboardingPage() {
  const { core, actor, session, controls } = await requireSignedInPage("/onboarding");
  const [prefs, memberships, invites, canCreate, emirates] = await Promise.all([
    getPreferences(core, actor.userId),
    listMemberships(core, actor.userId),
    pendingForEmail(core, actor.email),
    canCreateWorkspace(core, controls, actor.email),
    core.prepare("SELECT code, name_en FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string }>(),
  ]);
  const name = session.user.name?.trim() ?? "";
  if (prefs.onboardingCompletedAt && name && memberships.length) redirect("/app");
  const mine = memberships.find((m) => m.role === "owner") ?? memberships[0] ?? null;
  // Resume at the saved step, but never past a step whose answer is missing (name, workspace).
  const step = !name ? 1 : !memberships.length ? Math.min(prefs.onboardingStep, 2) : Math.max(1, prefs.onboardingStep);

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#fbfdfc,#f2f8f4)]">
      <div className="mx-auto max-w-2xl px-5 py-8 sm:py-12">
        <Logo size={18} />
        <OnboardingWizard
          email={actor.email}
          initial={{
            step,
            name,
            jobTitle: prefs.jobTitle ?? "",
            hasAvatar: prefs.hasAvatar,
            userId: actor.userId,
            objectives: prefs.objectives,
            targetEmirates: prefs.targetEmirates,
          }}
          workspace={
            mine
              ? {
                  id: mine.workspace.id,
                  name: mine.workspace.name,
                  website: mine.workspace.website ?? "",
                  industry: mine.workspace.industry ?? "",
                  companySize: mine.workspace.company_size ?? "",
                  role: ROLE_LABELS[mine.role],
                  // Only the owner fills in company details at setup; invited admins and members just join.
                  canEdit: mine.role === "owner",
                }
              : null
          }
          invites={invites.map((i) => ({ id: i.id, workspaceName: i.workspace_name, role: ROLE_LABELS[i.role ?? "member"] }))}
          canCreate={canCreate}
          emirates={emirates.results.map((e) => ({ id: e.code, label: e.name_en }))}
        />
      </div>
    </main>
  );
}
