import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Notice, PageHeader, Panel } from "@/components/ui";
import { ExportButton } from "@/components/b2b/export";
import { ListActions, RemoveItem } from "@/components/lists/list-manage";
import { dataAccessFor } from "@/lib/access/server";
import { resolveRefs, type Resolved } from "@/lib/lists/resolve";
import { listItems } from "@/lib/lists/service";
import { privacyGuard, searchEnv } from "@/lib/search/env";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "List · UAEGTM" };

export default async function ListPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ after?: string }> }) {
  const [{ id }, { after }] = await Promise.all([params, searchParams]);
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await listItems(core, actor, ws, id, typeof after === "string" ? after : undefined);
  if (!r.ok) return <EmptyState title="List not found" body="It may have been deleted, or it's private to someone else." action={<Link href="/app/lists" className="text-primary hover:underline">All lists</Link>} />;
  let items: Resolved[] | null = null;
  try {
    const env = await searchEnv();
    items = await resolveRefs({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard: await privacyGuard(env) }, r.refs);
  } catch {
    items = null; // the privacy check couldn't run: show nothing rather than risk a removed record
  }
  const l = r.list;
  const access = await dataAccessFor(core);
  const exportable = access.exports && l.itemCount > 0 && (l.kind === "people" || l.kind === "companies");
  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/app/lists" className="text-primary hover:underline">
          ← Lists
        </Link>
      </p>
      <PageHeader title={l.name} description={`${l.itemCount.toLocaleString("en-US")} records · ${l.visibility === "workspace" ? "Shared with your workspace" : "Only you can see this list"}`} actions={
          exportable || l.canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              {exportable && <ExportButton workspaceId={ws} kind={l.kind as "people" | "companies"} listId={l.id} />}
              {l.canManage && <ListActions workspaceId={ws} listId={l.id} name={l.name} />}
            </div>
          ) : undefined
        }
      />
      <Panel>
        {items === null ? (
          <Notice tone="warn" title="Temporarily unavailable">We couldn&rsquo;t load this list right now. Reload in a moment.</Notice>
        ) : items.length === 0 ? (
          <EmptyState title="This list is empty" body="Add records from search results or from a profile." />
        ) : (
          <ul className="divide-y divide-line text-sm">
            {items.map((it) => (
              <li key={it.ref} className="flex flex-wrap items-center justify-between gap-2 py-2">
                {"unavailable" in it ? (
                  <span className="text-muted">No longer available</span>
                ) : (
                  <span>
                    <Link href={it.href} className="font-medium text-primary hover:underline">
                      {it.name}
                    </Link>
                    {it.detail && <span className="text-muted"> · {it.detail}</span>}
                  </span>
                )}
                <RemoveItem workspaceId={ws} listId={l.id} refId={it.ref} />
              </li>
            ))}
          </ul>
        )}
        {r.next && (
          <p className="mt-3 text-sm">
            <Link href={`/app/lists/${l.id}?after=${encodeURIComponent(r.next)}`} className="text-primary hover:underline">
              Older records →
            </Link>
          </p>
        )}
      </Panel>
    </div>
  );
}
