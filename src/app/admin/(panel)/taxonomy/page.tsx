import { AccessDenied } from "@/components/admin/access-denied";
import { TaxonomyPanel, type NodeRow } from "@/components/admin/datamgmt/taxonomy-panel";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { listMappings, listNodeAliases, listNodes, nodePaths, type TaxNode } from "@/lib/reference/taxonomy";

export const dynamic = "force-dynamic";

/** Depth-first order: each industry followed by its categories. */
function ordered(nodes: TaxNode[]): Array<TaxNode & { depth: number }> {
  const kids = new Map<string | null, TaxNode[]>();
  for (const n of nodes) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]);
  const out: Array<TaxNode & { depth: number }> = [];
  const walk = (p: string | null, depth: number) => {
    for (const n of kids.get(p) ?? []) {
      out.push({ ...n, depth });
      walk(n.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export default async function TaxonomyPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [nodes, mappings, aliases] = await Promise.all([listNodes(core), listMappings(core), listNodeAliases(core)]);
  const paths = nodePaths(nodes);
  const rows: NodeRow[] = ordered(nodes).map((n) => ({ id: n.id, parentId: n.parentId, kind: n.kind, nameEn: n.nameEn, status: n.status, mergedInto: n.mergedInto, sortOrder: n.sortOrder, version: n.version, mappings: n.mappings, path: paths.get(n.id) ?? n.nameEn, depth: n.depth }));
  return (
    <>
      <PageHeader title="Industries & categories" description="One taxonomy for every industry. Businesses can have several categories (one primary). Everything here is data: add, rename, move, merge or deactivate without code changes. Every change is audit-logged." />
      <TaxonomyPanel nodes={rows} aliases={aliases} mappings={mappings.map((m) => ({ id: m.id, term: m.term, action: m.action, target: m.nodeId ? (paths.get(m.nodeId) ?? m.nodeId) : null, updated: `${formatUaeTime(m.updatedAt)} · ${m.updatedBy}` }))} />
    </>
  );
}
