import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { RecordHeader } from "@/components/app/record-header";
import { ExportButton } from "@/components/b2b/export";
import { ListActions, ListItems } from "@/components/lists/list-manage";
import { dataAccessFor } from "@/lib/access/server";
import { leadsForRefs } from "@/lib/leads/service";
import { resolveRefs, type Resolved } from "@/lib/lists/resolve";
import { listItems, MAX_ITEMS_PER_LIST } from "@/lib/lists/service";
import { privacyGuard, searchEnv } from "@/lib/search/env";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "List · UAEGTM" };

const KIND = { people: "People", companies: "Companies", businesses: "Local businesses" } as const;

// One list, 50 records per page (newest first). Each reference is resolved against what is published
// now: removed, unpublished or suppressed records show as "no longer available", never their details.
export default async function ListPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ after?: string }> }) {
  const [{ id }, { after }] = await Promise.all([params, searchParams]);
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await listItems(core, actor, ws, id, typeof after === "string" ? after : undefined);
  if (!r.ok) return <FeatureState kind="not_found" what="list" back={{ href: "/app/lists", label: "All lists" }} />;
  let items: Resolved[] | null = null;
  try {
    const env = await searchEnv();
    items = await resolveRefs({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard: await privacyGuard(env) }, r.refs);
  } catch {
    items = null; // the privacy check couldn't run: show nothing rather than risk a removed record
  }
  const l = r.list;
  const access = await dataAccessFor(core);
  const b2b = l.kind === "people" || l.kind === "companies";
  const canExport = access.exports && can(context.role, "exports.create");
  // Business lists export every field; email and phone are charged like reveals (C-163).
  const exportable = canExport && l.itemCount > 0 && (b2b || l.kind === "businesses");
  const unavailable = items?.filter((it) => "unavailable" in it).length ?? 0;
  const tracked = await leadsForRefs(core, actor, ws, r.refs);
  const leads = Object.fromEntries([...tracked].map(([ref, l]) => [ref, { status: l.status, followUpOn: l.followUpOn }]));
  return (
    <div className="max-w-[1200px] space-y-6">
      <RecordHeader
        crumbs={[{ label: "Saved lists", href: "/app/lists" }, { label: l.name }]}
        title={l.name}
        subtitle={`${l.itemCount.toLocaleString("en-US")} of ${MAX_ITEMS_PER_LIST.toLocaleString("en-US")} records · ${l.visibility === "workspace" ? "Shared with your workspace" : "Only you can see this list"}`}
        facts={[KIND[l.kind], l.system === "saved" ? "Your saved records" : null]}
        actions={
          exportable || l.canManage ? (
            <>
              {exportable && <ExportButton workspaceId={ws} kind={l.kind as "people" | "companies" | "businesses"} listId={l.id} label="Export list" />}
              {l.canManage && <ListActions workspaceId={ws} listId={l.id} name={l.name} />}
            </>
          ) : undefined
        }
      />
      {items === null ? (
        <FeatureState kind="unavailable" what="list" />
      ) : (
        <>
          {unavailable > 0 && (
            <p className="text-sm text-muted">
              {unavailable.toLocaleString("en-US")} {unavailable === 1 ? "record on this page is" : "records on this page are"} no longer available. They&rsquo;re left out of reveals and exports.
            </p>
          )}
          <ListItems workspaceId={ws} listId={l.id} kind={l.kind} rows={items} leads={leads} can={{ reveal: access.reveals && can(context.role, "credits.use"), export: canExport }} />
        </>
      )}
      {(after || r.next) && (
        <nav aria-label="Pagination" className="flex flex-wrap justify-between gap-3 text-sm">
          {after ? (
            <Link href={`/app/lists/${l.id}`} className="font-medium text-brand-green hover:underline">
              Back to the newest records
            </Link>
          ) : (
            <span />
          )}
          {r.next && (
            <Link href={`/app/lists/${l.id}?after=${encodeURIComponent(r.next)}`} className="font-medium text-brand-green hover:underline">
              Older records
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
