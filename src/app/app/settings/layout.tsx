import { SettingsNav, type SettingsGroup } from "@/components/settings/settings-nav";
import { can } from "@/lib/workspaces/authz";
import { requireWorkspacePage } from "@/lib/workspaces/server";

// Settings center: personal settings (yours only) and workspace settings (shared, role-checked).
// Pages without a working backend (notifications, integrations, security policies, billing) are
// not listed rather than shown as controls that do nothing.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { resolved } = await requireWorkspacePage();
  const role = resolved.kind === "ok" ? resolved.context.role : null;
  const groups: SettingsGroup[] = [
    {
      label: "Personal",
      links: [
        { href: "/app/settings/profile", label: "Profile" },
        { href: "/app/settings/security", label: "Login & security" },
        { href: "/app/settings/preferences", label: "Preferences" },
      ],
    },
    ...(role
      ? [
          {
            label: "Workspace",
            links: [
              { href: "/app/settings", label: "General" },
              { href: "/app/settings/team", label: "Team & permissions" },
              ...(can(role, "credits.view") ? [{ href: "/app/settings/credits", label: "Credits & spending" }] : []),
              { href: "/app/settings/resources", label: "Data & resources" },
              ...(can(role, "workspace.update") ? [{ href: "/app/settings/activity", label: "Activity log" }] : []),
            ],
          },
        ]
      : []),
  ];
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 lg:flex-row lg:gap-10">
      <SettingsNav groups={groups} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
