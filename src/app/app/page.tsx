import type { Metadata } from "next";
import Link from "next/link";
import { Notice, PageHeader } from "@/components/ui";
import { can } from "@/lib/workspaces/authz";
import { requireWorkspacePage } from "@/lib/workspaces/server";

export const metadata: Metadata = { title: "Home · UAEGTM" };

export default async function AppHome() {
  const { resolved, session } = await requireWorkspacePage();
  if (resolved.kind !== "ok") return null; // the layout shows the suspension notice
  const { workspace, role } = resolved.context;
  const first = session.user.name?.trim().split(/\s+/)[0];
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title={first ? `Welcome, ${first}` : "Welcome to UAEGTM"} description={`You're working in ${workspace.name}.`} />
      <Notice tone="info" title="Search opens here at launch">
        People, company and local business search for the UAE will appear in this workspace when the product launches. Lists, exports and credits will belong to the workspace, so your team shares them.
      </Notice>
      {can(role, "members.invite") && (
        <p className="text-sm text-muted">
          Working with colleagues?{" "}
          <Link href="/app/settings/team" className="font-medium text-brand-green underline-offset-2 hover:underline">
            Invite them to {workspace.name}
          </Link>
          .
        </p>
      )}
    </div>
  );
}
