import type { Metadata } from "next";
import { Suspense } from "react";
import { LocalSearch } from "@/components/search/local-search";
import { getAiSettings, habibiEnabled } from "@/lib/ai/settings";
import { getPreferences } from "@/lib/account/preferences";
import { listLists } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { redirect } from "next/navigation";
import { DEFAULT_FILTERS } from "@/lib/opportunities/model";
import { dataAccessFor } from "@/lib/access/server";
import { can } from "@/lib/workspaces/authz";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Opportunity Finder · UAEGTM" };

// Opportunity Finder (C-10, founder approval 2026-12-20): local businesses by what they have and don't
// have on file. The same Local Business search (same workspace check, rate limits, privacy guard and
// published records only); saving uses the existing Lists service. Export holds basic business
// details only (no contact columns, no credits, C-91 A). No reveals.
export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { core, context, actor } = await requireActiveWorkspacePage();
  // A first visit opens on the first opportunity (No website) rather than every business.
  const sp = await searchParams;
  if (Object.keys(sp).length === 0) redirect(`/app/opportunities?${DEFAULT_FILTERS}`);
  const [{ results }, emirates, lists, places, ai, prefs, access] = await Promise.all([
    core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE kind = 'category' AND status = 'active' ORDER BY name_en LIMIT 500").all<{ id: string; name_en: string }>(),
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "businesses"),
    core.prepare("SELECT id, name_en AS label FROM geo_places WHERE status = 'active' ORDER BY name_en LIMIT 5000").all<{ id: string; label: string }>(),
    getAiSettings(core),
    getPreferences(core, actor.userId),
    dataAccessFor(core),
  ]);
  return (
    <Suspense>
      <LocalSearch
        opportunity
        workspaceId={context.workspace.id}
        emirates={emirates.results}
        categories={results.map((r) => ({ id: r.id, label: r.name_en }))}
        places={places.results}
        habibi={habibiEnabled(ai)}
        defaultPer={prefs.pageSize}
        canExport={access.exports && can(context.role, "exports.create")}
          canReveal={access.reveals && can(context.role, "credits.use")}
        lists={lists.ok ? lists.lists.filter((l) => !l.system).map((l) => ({ id: l.id, name: l.name })) : []}
      />
    </Suspense>
  );
}
