import type { Metadata } from "next";
import { Suspense } from "react";
import { LocalSearch } from "@/components/search/local-search";
import { getAiSettings, habibiEnabled } from "@/lib/ai/settings";
import { getPreferences } from "@/lib/account/preferences";
import { listLists } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { dataAccessFor } from "@/lib/access/server";
import { can } from "@/lib/workspaces/authz";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Local businesses · UAEGTM" };

export default async function SearchPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  // Emirates and categories come from the core database (never hardcoded).
  // Areas (reference geography) name the Area filter and column; only active, recorded places.
  const [{ results }, emirates, lists, places, ai, prefs, access] = await Promise.all([
    core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE kind = 'category' AND status = 'active' ORDER BY name_en LIMIT 10000").all<{ id: string; name_en: string }>(),
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "businesses"),
    core.prepare("SELECT id, name_en AS label FROM geo_places WHERE status = 'active' ORDER BY name_en LIMIT 5000").all<{ id: string; label: string }>(),
    getAiSettings(core),
    getPreferences(core, actor.userId),
    dataAccessFor(core),
  ]);
  return (
    <>
      <Suspense>
        <LocalSearch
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
    </>
  );
}
