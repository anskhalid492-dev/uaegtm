import type { Metadata } from "next";
import { Clock, Crosshair, Search } from "lucide-react";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { getPreferences } from "@/lib/account/preferences";
import { can } from "@/lib/workspaces/authz";
import { getWorkspacePreferences } from "@/lib/workspaces/preferences";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { PreferencesForm, TimeForm } from "./preferences";
import { TargetingForm } from "./targeting-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preferences · UAEGTM" };

// Personal defaults (Home's search type, rows per page, how times are shown; C-81) and the workspace's
// targeting from setup (core/0030). English is the only language so far.
export default async function PreferencesPage() {
  const { core, actor, resolved } = await requireWorkspacePage();
  const ctx = resolved.kind === "ok" ? resolved.context : null;
  const [p, emirates, wsPrefs] = await Promise.all([
    getPreferences(core, actor.userId),
    core.prepare("SELECT code, name_en FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string }>(),
    ctx ? getWorkspacePreferences(core, ctx.workspace.id) : Promise.resolve(null),
  ]);
  return (
    <div className="space-y-5">
      <PageHeader title="Preferences" description="Defaults for how UAEGTM opens for you, and what your workspace is looking for." />
      <div className="space-y-6">
        <Panel icon={Search} title="Search" description="Only you see these.">
          <PreferencesForm initial={{ defaultSearch: p.defaultSearch ?? "", pageSize: p.pageSize ? String(p.pageSize) : "" }} />
        </Panel>
        {ctx && wsPrefs && (
          <Panel icon={Crosshair} title="Workspace targeting" description="Shared with your workspace. Used for suggestions only; you can always search everywhere.">
            <TargetingForm
              workspaceId={ctx.workspace.id}
              canEdit={can(ctx.role, "workspace.update")}
              initial={{ targetEmirates: wsPrefs.targetEmirates, businessTypes: wsPrefs.businessTypes, contactLevels: wsPrefs.contactLevels, keywords: wsPrefs.keywords }}
              emirates={emirates.results.map((e) => ({ id: e.code, label: e.name_en }))}
            />
          </Panel>
        )}
        <Panel icon={Clock} title="Language and time">
          <TimeForm initial={p.time} />
        </Panel>
      </div>
    </div>
  );
}
