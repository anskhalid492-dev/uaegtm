import type { Metadata } from "next";
import { Clock, Search } from "lucide-react";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { getPreferences } from "@/lib/account/preferences";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { PreferencesForm, TimeForm } from "./preferences";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preferences · UAEGTM" };

// Personal defaults the app uses: Home's search type, rows per search page, the emirates Habibi's
// examples start from, and how dates and times are shown (C-81). English is the only language so far.
export default async function PreferencesPage() {
  const { core, actor } = await requireWorkspacePage();
  const [p, emirates] = await Promise.all([getPreferences(core, actor.userId), core.prepare("SELECT code, name_en FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string }>()]);
  return (
    <div className="space-y-5">
      <PageHeader title="Preferences" description="Defaults for how UAEGTM opens for you. Only you see these." />
<div className="space-y-6">
        <Panel icon={Search} title="Search">
                <PreferencesForm initial={{ defaultSearch: p.defaultSearch ?? "", pageSize: p.pageSize ? String(p.pageSize) : "", targetEmirates: p.targetEmirates }} emirates={emirates.results.map((e) => ({ id: e.code, label: e.name_en }))} />
        </Panel>
        <Panel icon={Clock} title="Language and time">
          <TimeForm initial={p.time} />
        </Panel>
      </div>
    </div>
  );
}
