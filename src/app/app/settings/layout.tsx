import { SettingsNav, type SettingsGroup } from "@/components/settings/settings-nav";
import { can } from "@/lib/workspaces/authz";
import { requireWorkspacePage } from "@/lib/workspaces/server";

// Settings center: personal settings (yours only) and workspace settings (shared, role-checked).
// Every page here is backed by server-side checks; nothing is a control that does nothing.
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
        { href: "/app/settings/notifications", label: "Notifications" },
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
              { href: "/app/settings/integrations", label: "Integrations" },
              { href: "/app/settings/policies", label: "Security policies" },
              ...(can(role, "credits.view") ? [{ href: "/app/settings/billing", label: "Billing" }] : []),
              ...(can(role, "workspace.update") ? [{ href: "/app/settings/activity", label: "Activity log" }] : []),
            ],
          },
        ]
      : []),
    { label: "Help", links: [{ href: "/app/help", label: "Documentation" }] },
  ];
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 lg:flex-row lg:gap-10">
      <SettingsNav groups={groups} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
