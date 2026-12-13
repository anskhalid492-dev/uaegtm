import type { Metadata } from "next";
import { Notice, PageHeader } from "@/components/ui";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { NewWorkspaceForm } from "./form";

export const metadata: Metadata = { title: "New workspace · UAEGTM" };

export default async function NewWorkspacePage() {
  const { core, controls, actor } = await requireWorkspacePage();
  const allowed = await canCreateWorkspace(core, controls, actor.email);
  return (
    <div className="max-w-xl">
      <PageHeader title="Create a workspace" description="A separate space with its own team, lists and, later, its own plan and credits. You'll be its owner." />
      {allowed ? <NewWorkspaceForm /> : <Notice tone="info" title="Not available during the private beta">Creating more workspaces needs beta access. Ask the UAEGTM team if you need one.</Notice>}
    </div>
  );
}
