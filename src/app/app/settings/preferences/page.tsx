import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getPreferences } from "@/lib/account/preferences";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { PreferencesForm } from "./preferences";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preferences · UAEGTM" };

// Personal defaults that the app uses today: Home's search type, rows per search page, and the
// emirates Habibi's examples start from. UAEGTM is English-only and shows UAE time (Asia/Dubai)
// everywhere, so language, timezone and date format aren't offered as settings yet.
export default async function PreferencesPage() {
  const { core, actor } = await requireWorkspacePage();
  const [p, emirates] = await Promise.all([getPreferences(core, actor.userId), core.prepare("SELECT code, name_en FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string }>()]);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Preferences" description="Defaults for how UAEGTM opens for you. Only you see these." />
      <PreferencesForm initial={{ defaultSearch: p.defaultSearch ?? "", pageSize: p.pageSize ? String(p.pageSize) : "", targetEmirates: p.targetEmirates }} emirates={emirates.results.map((e) => ({ id: e.code, label: e.name_en }))} />
    </div>
  );
}
