import type { Metadata } from "next";
import { NewListButton } from "@/components/lists/list-manage";
import { ListsTable } from "@/components/lists/lists-table";
import { ListLayout } from "@/components/patterns";
import { FeatureState } from "@/components/app/feature-state";
import { Notice, PageHeader } from "@/components/ui";
import { listLists, MAX_LISTS_PER_WORKSPACE } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lists · UAEGTM" };

// Lists this person can see in the workspace: their own private lists, every shared list, and their
// "Saved" lists (one per kind, made the first time they save something).
export default async function ListsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await listLists(core, actor, context.workspace.id);
  const lists = r.ok ? r.lists : [];
  const own = lists.filter((l) => !l.system).length;
  const full = own >= MAX_LISTS_PER_WORKSPACE;
  return (
    <ListLayout
      header={
        <PageHeader
          title="Lists"
          description={`Your saved records and the lists you keep with your workspace. Lists hold references only: if a record is removed, it shows as no longer available. ${own.toLocaleString("en-US")} of ${MAX_LISTS_PER_WORKSPACE} lists used.`}
          actions={<NewListButton workspaceId={context.workspace.id} disabled={full} />}
        />
      }
    >
      {full && (
        <Notice tone="info" title="List limit reached">
          This workspace has {MAX_LISTS_PER_WORKSPACE} lists. Delete one you no longer need to make a new one.
        </Notice>
      )}
      {!r.ok ? (
        <FeatureState kind="unavailable" what="lists" />
      ) : (
        <ListsTable lists={lists.map((l) => ({ id: l.id, name: l.name, kind: l.kind, shared: l.visibility === "workspace", saved: l.system === "saved", mine: l.mine, items: l.itemCount, updatedAt: l.updatedAt }))} />
      )}
    </ListLayout>
  );
}
