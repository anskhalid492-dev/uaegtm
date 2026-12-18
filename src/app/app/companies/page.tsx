import type { Metadata } from "next";
import { Suspense } from "react";
import { FeatureState } from "@/components/app/feature-state";
import { B2BSearch } from "@/components/search/b2b-search";
import { dataAccessFor } from "@/lib/access/server";
import { getAiSettings, habibiEnabled } from "@/lib/ai/settings";
import { getPreferences } from "@/lib/account/preferences";
import { listLists } from "@/lib/lists/service";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Companies · UAEGTM" };

export default async function CompaniesPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  // Emirates come from the core database (never hardcoded); lists are the ones this person can add to.
  const [emirates, lists, access, ai, prefs] = await Promise.all([
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "companies"),
    dataAccessFor(core),
    getAiSettings(core),
    getPreferences(core, actor.userId),
  ]);
  return (
    <Suspense>
      <B2BSearch
        banner={!access.reveals || !access.exports ? <FeatureState kind="access_off" access={access} /> : undefined}
        product="companies"
        habibi={habibiEnabled(ai)}
        defaultPer={prefs.pageSize}
        workspaceId={context.workspace.id}
        access={access}
        can={{
          reveal: can(context.role, "credits.use"),
          export: can(context.role, "exports.create"),
        }}
        emirates={emirates.results}
        lists={lists.ok ? lists.lists.filter((l) => !l.system).map((l) => ({ id: l.id, name: l.name })) : []}
      />
    </Suspense>
  );
}
