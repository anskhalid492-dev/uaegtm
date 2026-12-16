import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { B2BSearch } from "@/components/search/b2b-search";
import { dataAccessFor } from "@/lib/access/server";
import { listLists } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Companies · UAEGTM" };

export default async function CompaniesPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  // Emirates come from the core database (never hardcoded); lists are the ones this person can add to.
  const [emirates, lists, access] = await Promise.all([
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "companies"),
    dataAccessFor(core),
  ]);
  return (
    <>
      <PageHeader title="Companies" description="Search published companies by name, domain, industry, size and headquarters." />
      <Suspense>
        <B2BSearch product="companies" workspaceId={context.workspace.id} access={access} emirates={emirates.results} lists={lists.ok ? lists.lists.filter((l) => !l.system).map((l) => ({ id: l.id, name: l.name })) : []} />
      </Suspense>
    </>
  );
}
