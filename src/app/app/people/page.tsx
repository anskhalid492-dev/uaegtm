import type { Metadata } from "next";
import { Suspense } from "react";
import { FeatureState } from "@/components/app/feature-state";
import { B2BSearch } from "@/components/search/b2b-search";
import { dataAccessFor } from "@/lib/access/server";
import { getAiSettings, habibiEnabled } from "@/lib/ai/settings";
import { getPreferences } from "@/lib/account/preferences";
import { loadProfile } from "@/lib/b2b/profile-load";
import { listLists } from "@/lib/lists/service";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "People · UAEGTM" };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ company?: string | string[] }> }) {
  const { company } = await searchParams;
  const { core, context, actor } = await requireActiveWorkspacePage();
  // "People at a company" (from a company profile): name the company in the filter chip. The search
  // itself filters by id on the server; the name is only a label, loaded through the same checks.
  const companyId = typeof company === "string" && /^co_[a-f0-9]{24}$/.test(company) ? company : null;
  const companyProfile = companyId
    ? await loadProfile("company", companyId, {
        userId: actor.userId,
        workspaceId: context.workspace.id,
      })
    : null;
  const companyName = companyProfile?.state === "ok" ? companyProfile.value.name : null;
  // Emirates come from the core database (never hardcoded); lists are the ones this person can add to.
  const [emirates, lists, access, ai, prefs] = await Promise.all([
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "people"),
    dataAccessFor(core),
    getAiSettings(core),
    getPreferences(core, actor.userId),
  ]);
  return (
    <Suspense>
      <B2BSearch
        banner={!access.reveals || !access.exports ? <FeatureState kind="access_off" access={access} /> : undefined}
        product="people"
        habibi={habibiEnabled(ai)}
        defaultPer={prefs.pageSize}
        workspaceId={context.workspace.id}
        companyName={companyName}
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
