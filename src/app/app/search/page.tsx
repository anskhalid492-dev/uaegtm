import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { LocalSearch } from "@/components/search/local-search";
import { listLists } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Local businesses · UAEGTM" };

export default async function SearchPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  // Emirates and categories come from the core database (never hardcoded).
  const [{ results }, emirates, lists] = await Promise.all([
    core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE kind = 'category' AND status = 'active' ORDER BY name_en LIMIT 500").all<{ id: string; name_en: string }>(),
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    listLists(core, actor, context.workspace.id, "businesses"),
  ]);
  return (
    <>
      <PageHeader title="Local businesses" description="Search published UAE businesses by name, category, emirate and what they have on file. Contact details are never shown here." />
      <Suspense>
        <LocalSearch workspaceId={context.workspace.id} emirates={emirates.results} categories={results.map((r) => ({ id: r.id, label: r.name_en }))} lists={lists.ok ? lists.lists.filter((l) => !l.system).map((l) => ({ id: l.id, name: l.name })) : []} />
      </Suspense>
    </>
  );
}
