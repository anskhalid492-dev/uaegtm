import { Settings } from "lucide-react";
import { HeaderBand } from "@/components/app/skyline-art";
import { SettingsNav, type SettingsGroup } from "@/components/settings/settings-nav";
import { Icon } from "@/components/ui";
import { FinishSetup } from "@/components/onboarding/finish-setup";
import { getPreferences } from "@/lib/account/preferences";
import { getContactEmail } from "@/lib/settings/contact";
import { can } from "@/lib/workspaces/authz";
import { requireWorkspacePage } from "@/lib/workspaces/server";

// Settings center: personal settings (yours only) and workspace settings (shared, role-checked).
// Every page here is backed by server-side checks; nothing is a control that does nothing.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { resolved, core, actor } = await requireWorkspacePage();
  const role = resolved.kind === "ok" ? resolved.context.role : null;
  const [supportEmail, prefs] = await Promise.all([getContactEmail(core), getPreferences(core, actor.userId)]);
  const groups: SettingsGroup[] = [
    { label: "Personal", links: ["profile", "security", "preferences", "notifications"] },
    ...(role
      ? [
          {
            label: "Workspace",
            links: [
              "general",
              "team",
              ...(can(role, "credits.view") ? (["credits", "spending", "usage"] as const) : []),
              "resources",
              "integrations",
              "policies",
              ...(can(role, "credits.view") ? (["billing"] as const) : []),
            ],
          } satisfies SettingsGroup,
          ...(can(role, "workspace.update") ? [{ label: "Activity", links: ["activity"] } satisfies SettingsGroup] : []),
        ]
      : []),
    { label: "Help", links: ["help", "support"] },
  ];
  return (
    <div className="relative isolate mx-auto max-w-[1280px]">
      {/* The section banner runs up behind the credits and account row, like the search pages. */}
      <div className="relative -mx-4 mb-5 flex items-center gap-4 px-4 pt-1 pb-6 sm:-mx-5 sm:px-5 lg:-mx-10 lg:-mt-14 lg:px-10 lg:pt-[4.25rem]">
        <HeaderBand className="bottom-0" />
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest text-white shadow-[0_10px_22px_-14px_rgb(11_107_58/0.9)] sm:h-14 sm:w-14">
          <Icon icon={Settings} className="h-6 w-6 sm:h-7 sm:w-7" />
        </span>
        <div className="min-w-0">
          <p className="text-[24px] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">Settings</p>
          <p className="mt-0.5 text-[13.5px] text-muted sm:text-sm">Manage your account, workspace, team and billing.</p>
        </div>
      </div>
      {!prefs.onboardingCompletedAt && (
        <div className="mb-5">
          <FinishSetup step={prefs.onboardingStep} />
        </div>
      )}
      <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
        <SettingsNav groups={groups} supportEmail={supportEmail} />
        <div className="min-w-0 flex-1 rounded-2xl border border-line bg-white p-4 shadow-[0_1px_3px_rgb(16_40_28/0.06)] sm:p-6">{children}</div>
      </div>
    </div>
  );
}
