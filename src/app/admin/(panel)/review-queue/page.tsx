import { AccessDenied } from "@/components/admin/access-denied";
import { ReviewTable } from "@/components/admin/datamgmt/review-table";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { KIND_LABEL, listReview, REVIEW_KINDS, type ReviewItem, type ReviewKind } from "@/lib/datamgmt/review";
import { formatUaeTime } from "@/lib/format";
import { KIND_LABEL as PLACE_KIND, listPlaces } from "@/lib/reference/geography";
import { listNodes, nodePaths } from "@/lib/reference/taxonomy";
import { emirateName } from "@/lib/imports/transform";

export const dynamic = "force-dynamic";

const FIELD_LABEL: Record<string, string> = { "business.area": "Area", "business.emirate": "Emirate", "business.category": "Category", "business.categories": "Categories" };
const fieldLabel = (f: string) => FIELD_LABEL[f] ?? (f.startsWith("term:") ? "Category term" : f);

function describe(i: ReviewItem): string {
  const d = i.detail ?? {};
  switch (i.kind) {
    case "unknown_geography": {
      if (Array.isArray(d.candidates)) return `${d.reason}: ${(d.candidates as string[]).join(", ")}`;
      const sug = (d.suggestions as Array<{ name: string; score: number }> | undefined) ?? [];
      return sug.length ? `${d.reason}. Closest: ${sug.map((x) => `${x.name} (${Math.round(x.score * 100)}%)`).join(", ")}. Choose one only if it's right.` : String(d.reason ?? "");
    }
    case "unmapped_category":
      return i.recordKey ? `No mapped category among: ${((d.terms as string[]) ?? []).join(", ") || "none"}` : `Used by ${d.records} record(s). Mapping it fixes them all.`;
    case "damaged_value":
      return `${d.count} value(s). ${d.problem}`;
    case "invalid_format":
      return `${d.count} value(s): ${String(d.problem).replace(/_/g, " ")}`;
    case "branch_candidate":
    case "duplicate_candidate":
      return `Signal: ${d.signal}. ${((d.records as unknown[]) ?? []).length} records. A signal, not proof: confirm before linking (Phase 3.1).`;
    case "personal_field":
      return `${d.filled} value(s) · ${String(d.privacy).replace(/_/g, " ")}${d.confirmed ? " (confirmed)" : " (suggested)"}. Counted only; legal basis not reviewed (L3).`;
    case "restricted_field":
      return Array.isArray(d.columns) ? `${d.note}: ${(d.columns as string[]).length} columns` : `${d.note ?? d.licence}`;
  }
}

export default async function ReviewQueuePage({ searchParams }: PageProps<"/admin/review-queue">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const one = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const status = one(sp.status) ?? "open";
  const kind = REVIEW_KINDS.includes(one(sp.kind) as ReviewKind) ? one(sp.kind) : undefined;
  const sourceId = one(sp.source);
  const core = await getCoreDb();
  const [items, places, nodes, sources] = await Promise.all([
    listReview(core, { status: status === "all" ? undefined : status, kind, sourceId }, 501),
    listPlaces(core),
    listNodes(core),
    core.prepare("SELECT id, name FROM data_sources ORDER BY name COLLATE NOCASE").all<{ id: string; name: string }>(),
  ]);
  const paths = nodePaths(nodes);
  const counts = await core.prepare("SELECT kind, COUNT(*) AS n FROM review_items WHERE status = 'open' GROUP BY kind").all<{ kind: ReviewKind; n: number }>();
  const openBy = new Map(counts.results.map((r) => [r.kind, r.n]));

  return (
    <>
      <PageHeader title="Review queue" description="Everything a person must decide before data can move on. Mapping a place or a category term fixes every record with that value; re-run checks to confirm. No personal values are stored here." />
      <form className="mb-4 flex flex-wrap items-end gap-3 text-sm" method="get">
        <label>
          <span className="mb-1 block text-xs text-muted">Issue</span>
          <select name="kind" defaultValue={kind ?? ""} className="h-9 rounded border border-line-strong bg-white px-2">
            <option value="">All issues</option>
            {REVIEW_KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]} ({openBy.get(k) ?? 0} open)</option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted">Status</span>
          <select name="status" defaultValue={status} className="h-9 rounded border border-line-strong bg-white px-2">
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
            <option value="all">All</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted">Dataset</span>
          <select name="source" defaultValue={sourceId ?? ""} className="h-9 rounded border border-line-strong bg-white px-2">
            <option value="">All datasets</option>
            {sources.results.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-9 rounded border border-line-strong bg-white px-3 font-medium hover:border-ink">Apply</button>
      </form>
      <ReviewTable
        truncated={items.length > 500}
        rows={items.slice(0, 500).map((i) => ({
          id: i.id, kind: i.kind, kindLabel: KIND_LABEL[i.kind], sourceName: i.sourceName, record: i.recordLabel, field: fieldLabel(i.field), value: i.value,
          detail: describe(i), suggested: ((i.detail?.suggestions as Array<{ id: string }> | undefined) ?? []).map((x) => x.id), status: i.status, resolution: i.resolution, closed: i.resolvedAt ? formatUaeTime(i.resolvedAt) : null,
        }))}
        places={places.filter((p) => p.status === "active").map((p) => ({ id: p.id, label: `${p.nameEn} (${PLACE_KIND[p.kind]}, ${emirateName(p.emirateCode)})` }))}
        categories={nodes.filter((n) => n.kind === "category" && n.status === "active").map((n) => ({ id: n.id, label: paths.get(n.id) ?? n.nameEn }))}
      />
    </>
  );
}
