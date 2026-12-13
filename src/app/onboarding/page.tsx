import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { pendingForEmail } from "@/lib/workspaces/invitations";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { resolveContext } from "@/lib/workspaces/service";
import { requireSignedInPage } from "@/lib/workspaces/server";
import { OnboardingForm } from "./onboarding-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up your workspace · UAEGTM" };

export default async function OnboardingPage() {
  const { core, actor, session, controls } = await requireSignedInPage("/onboarding");
  const resolved = await resolveContext(core, actor);
  const hasName = Boolean(session.user.name?.trim());
  // Invited people who already joined a workspace only need to add their name.
  const nameOnly = resolved.kind !== "none";
  if (nameOnly && hasName) redirect("/app");
  const [invites, canCreate] = await Promise.all([pendingForEmail(core, actor.email), canCreateWorkspace(core, controls, actor.email)]);

  return (
    <main className="min-h-screen bg-surface">
      <div className="mx-auto max-w-xl px-5 py-12">
        <Logo size={18} />
        <div className="mt-8 rounded border border-line bg-white p-6 sm:p-7">
          <h1 className="text-xl font-semibold">Set up UAEGTM</h1>
          <p className="mt-1 text-sm text-muted">
            Signed in as <span className="font-medium text-ink">{actor.email}</span>. Everything you do in UAEGTM, like lists, exports and credits, belongs to a workspace.
          </p>
          <OnboardingForm
            initialName={session.user.name ?? ""}
            nameOnly={nameOnly}
            canCreate={canCreate}
            invites={invites.map((i) => ({ id: i.id, workspaceName: i.workspace_name, role: ROLE_LABELS[i.role ?? "member"] }))}
          />
        </div>
      </div>
    </main>
  );
}
