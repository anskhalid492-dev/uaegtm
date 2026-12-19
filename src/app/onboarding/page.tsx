import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPreferences } from "@/lib/account/preferences";
import { getPolicies } from "@/lib/credits/settings";
import { canEditSetup, setupWorkspace, trialState } from "@/lib/onboarding/service";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { pendingForEmail } from "@/lib/workspaces/invitations";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { getWorkspacePreferences } from "@/lib/workspaces/preferences";
import { listMemberships } from "@/lib/workspaces/service";
import { requireSignedInPage } from "@/lib/workspaces/server";
import { OnboardingWizard } from "./onboarding-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up UAEGTM" };

// First-time setup v2 (founder brief and approval, 2026-12-20): Profile, Workspace, Target market,
// Preferences, Finish. Saved step by step on the server; resumes at the saved step after a refresh or
// sign-out. People who skipped can come back here from Home or Settings to finish.
export default async function OnboardingPage() {
  const { core, actor, session, controls } = await requireSignedInPage("/onboarding");
  const [prefs, memberships, invites, canCreate, emirates, policies] = await Promise.all([
    getPreferences(core, actor.userId),
    listMemberships(core, actor.userId),
    pendingForEmail(core, actor.email),
    canCreateWorkspace(core, controls, actor.email),
    core.prepare("SELECT code, name_en FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string }>(),
    getPolicies(core),
  ]);
  const name = session.user.name?.trim() ?? "";
  if (prefs.onboardingCompletedAt && name && memberships.length) redirect("/app");
  const mine = setupWorkspace(memberships);
  const [wsPrefs, trial] = mine ? await Promise.all([getWorkspacePreferences(core, mine.workspace.id), trialState(core, mine.workspace.id)]) : [null, null];
  // Resume at the saved step, but never past a step whose answer is missing (name, workspace).
  const step = !name ? 1 : !mine ? Math.min(prefs.onboardingStep, 2) : !prefs.companyRole ? Math.min(prefs.onboardingStep, 2) : Math.max(1, prefs.onboardingStep);

  return (
    <OnboardingWizard
      email={actor.email}
      initial={{
        step,
        name,
        jobTitle: prefs.jobTitle ?? "",
        phone: prefs.phone ?? "",
        companyRole: prefs.companyRole ?? "",
        markets: wsPrefs?.targetEmirates ?? [],
        businessTypes: wsPrefs?.businessTypes ?? [],
        contactLevels: wsPrefs?.contactLevels ?? [],
        keywords: wsPrefs?.keywords ?? [],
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
              owner: mine.role === "owner",
              canEdit: canEditSetup(mine),
            }
          : null
      }
      // Only the owner who created the workspace is told about its trial; invited people get none of their own.
      trial={trial && trial.status !== "revoked" && mine?.role === "owner" ? { credits: trial.credits, expiresAt: trial.expiresAt } : null}
      purchasedNeverExpire={policies.sources.purchase.expiry.mode === "never"}
      invites={invites.map((i) => ({ id: i.id, workspaceName: i.workspace_name, role: ROLE_LABELS[i.role ?? "member"] }))}
      canCreate={canCreate}
      emirates={emirates.results.map((e) => ({ id: e.code, label: e.name_en }))}
    />
  );
}
