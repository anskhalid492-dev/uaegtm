import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { CreateList } from "@/components/lists/list-manage";
import { listLists } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lists · UAEGTM" };

const KIND: Record<string, string> = { people: "People", companies: "Companies", businesses: "Local businesses" };
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });

export default async function ListsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await listLists(core, actor, context.workspace.id);
  const lists = r.ok ? r.lists : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Lists" description="Your saved records and the lists you keep with your workspace. Lists hold references only: if a record is removed, it shows as no longer available." />
      <Panel title="New list">
        <CreateList workspaceId={context.workspace.id} />
      </Panel>
      <Panel title={`Lists (${lists.length})`}>
        {lists.length === 0 ? (
          <EmptyState title="No lists yet" body="Save a record from its profile, or select results in People or Companies and add them to a list." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Name</th>
                  <th className="py-2 pr-4 font-medium">Holds</th>
                  <th className="py-2 pr-4 font-medium">Who can see it</th>
                  <th className="py-2 pr-4 text-right font-medium">Records</th>
                  <th className="py-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lists.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-4">
                      <Link href={`/app/lists/${l.id}`} className="font-medium text-brand-green hover:underline">
                        {l.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-4">{KIND[l.kind]}</td>
                    <td className="py-2 pr-4">{l.visibility === "workspace" ? "Workspace" : "Only me"}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{l.itemCount.toLocaleString("en-US")}</td>
                    <td className="py-2 text-muted">{DATE.format(new Date(l.updatedAt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
