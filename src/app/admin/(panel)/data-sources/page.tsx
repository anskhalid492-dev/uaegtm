import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminFilters } from "@/components/admin/admin-filters";
import { SourcesTable } from "@/components/admin/data-ops-tables";
import { KpiStrip } from "@/components/admin/metrics";
import { buttonClass, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { filterSources, parseSourceFilter } from "@/lib/data-sources/filter";
import { CADENCE_LABELS, PRODUCT_LABELS, USAGE_LABELS } from "@/lib/data-sources/model";
import { listSources } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function DataSourcesPage({ searchParams }: PageProps<"/admin/data-sources">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const all = await listSources(await getCoreDb());
  const f = parseSourceFilter(await searchParams);
  const sources = filterSources(all, f);
  const pending = all.filter((s) => s.status === "active" && s.usagePermission === "pending").length;
  const views = [
    { label: "All sources", href: "/admin/data-sources", on: !Object.values(f).some(Boolean) },
    { label: `Waiting for permission (${pending})`, href: "/admin/data-sources?usage=pending&status=active", on: f.usage === "pending" && f.status === "active" && !f.q && !f.product && !f.publish && !f.cadence && !f.kind },
  ];

  return (
    <>
      <PageHeader
        title="Data sources"
        description="Every database is registered here before it's imported. Records from a source can only be published once its usage is approved and publishing is switched on."
        actions={
          <Link href="/admin/data-sources/new" className={buttonClass()}>
            Add data source
          </Link>
        }
      />
      <KpiStrip
        label="Sources"
        items={[
          { label: "Active sources", value: String(all.filter((s) => s.status === "active").length), href: "/admin/data-sources?status=active" },
          { label: "Waiting for permission", value: String(pending), hint: pending ? "Needs a usage decision" : "None waiting", href: "/admin/data-sources?usage=pending&status=active" },
          { label: "Usage approved", value: String(all.filter((s) => s.status === "active" && s.usagePermission === "approved").length) },
          { label: "Restricted", value: String(all.filter((s) => s.status === "active" && s.usagePermission === "restricted").length) },
          { label: "Publishing allowed", value: String(all.filter((s) => s.status === "active" && s.publishAllowed).length) },
          { label: "Real data sources", value: String(all.filter((s) => s.dataKind === "real").length), hint: `${all.filter((s) => s.dataKind !== "real").length} synthetic` },
        ]}
      />
      <nav aria-label="Views" className="mb-3 flex w-fit gap-0.5 rounded-md border border-line bg-white p-0.5 text-sm">
        {views.map((v) => (
          <Link key={v.href} href={v.href} aria-current={v.on ? "page" : undefined} className={`rounded px-3 py-1 ${v.on ? "bg-brand-green font-medium text-white" : "text-muted hover:text-ink"}`}>
            {v.label}
          </Link>
        ))}
      </nav>
      <AdminFilters
        label="Filter data sources"
        clearHref="/admin/data-sources"
        values={f}
        fields={[
          { kind: "search", name: "q", label: "Name or owner" },
          { kind: "select", name: "product", label: "Product", all: "All products", options: Object.entries(PRODUCT_LABELS) },
          { kind: "select", name: "usage", label: "Usage permission", all: "Any permission", options: Object.entries(USAGE_LABELS) },
          { kind: "select", name: "publish", label: "Publishing", all: "Allowed or blocked", options: [["allowed", "Allowed"], ["blocked", "Blocked"]] },
          { kind: "select", name: "status", label: "Status", all: "Active or archived", options: [["active", "Active"], ["archived", "Archived"]] },
          { kind: "select", name: "cadence", label: "Refresh", all: "Any cadence", options: Object.entries(CADENCE_LABELS) },
          { kind: "select", name: "kind", label: "Data", all: "Real or synthetic", options: [["real", "Real"], ["synthetic", "Synthetic (test)"]] },
        ]}
      />
      <p className="mb-2 text-sm text-muted" aria-live="polite">
        {sources.length === all.length ? `${all.length} ${all.length === 1 ? "source" : "sources"}` : `${sources.length} of ${all.length} sources match`}
      </p>
      <SourcesTable sources={sources} />
    </>
  );
}
