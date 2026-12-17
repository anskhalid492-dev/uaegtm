import type { Metadata } from "next";
import { Suspense } from "react";
import { FeatureState } from "@/components/app/feature-state";
import { PageHeader } from "@/components/ui";
import { B2BSearch } from "@/components/search/b2b-search";
import { dataAccessFor } from "@/lib/access/server";
import { listLists } from "@/lib/lists/service";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "People · UAEGTM" };

export default async function PeoplePage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  // Emirates come from the core database (never hardcoded); lists are the ones this person can add to.
  const [emirates, lists, access] = await Promise.all([
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "people"),
    dataAccessFor(core),
  ]);
  return (
    <>
      <PageHeader title="People" description="Search published UAE professionals by name, job title, seniority, function, location and company. Contact details stay partly hidden until your workspace unlocks them." />
      {(!access.reveals || !access.exports) && (
        <div className="mb-4">
          <FeatureState kind="access_off" access={access} />
        </div>
      )}
      <Suspense>
        <B2BSearch product="people" workspaceId={context.workspace.id} access={access} can={{ reveal: can(context.role, "credits.use"), export: can(context.role, "exports.create") }} emirates={emirates.results} lists={lists.ok ? lists.lists.filter((l) => !l.system).map((l) => ({ id: l.id, name: l.name })) : []} />
      </Suspense>
    </>
  );
}
