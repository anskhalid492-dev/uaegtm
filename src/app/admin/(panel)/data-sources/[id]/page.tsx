import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { JobsTable } from "@/components/admin/data-ops-tables";
import { PageHeader, Panel, StatusBadge } from "@/components/ui";
import { SourceForm } from "@/components/admin/source-form";
import { getAdminAccess } from "@/lib/admin/guard";
import { publicationBlockers } from "@/lib/data-sources/filter";
import { getSource } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { listJobs } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

export default async function DataSourcePage({ params }: PageProps<"/admin/data-sources/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const core = await getCoreDb();
  const source = await getSource(core, id);
  if (!source) notFound();
  const { jobs, nextBefore } = await listJobs(core, { sourceId: id, limit: 10 });
  const blockers = publicationBlockers(source);

  return (
    <div className="space-y-6">
      <PageHeader title={source.name} description={`Created ${formatUaeTime(source.createdAt)} by ${source.createdBy} · last updated ${formatUaeTime(source.updatedAt)} by ${source.updatedBy}`} />
      <Panel title="Publication readiness" description="Read from this source's record when the page loaded. Publishing a batch also checks this on the server.">
        {blockers.length === 0 ? (
          <p className="flex items-center gap-2 text-sm"><StatusBadge tone="ok">Ready</StatusBadge> Usage is approved and publishing is allowed.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {blockers.map((b) => (
              <li key={b} className="flex items-start gap-2"><StatusBadge tone="warn">Blocked</StatusBadge><span>{b}</span></li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted">
          {source.dataKind === "synthetic" ? "Synthetic (test) data." : "Real data: can be normalised and published once usage is approved and publishing is allowed (C-148)."}
        </p>
      </Panel>
      <Panel title="Imports from this source" description="Newest first. Staged and published record counts are on Data overview.">
        <JobsTable jobs={jobs} hrefBase="/admin/imports" />
        <p className="mt-3 flex flex-wrap gap-x-5 text-sm">
          {nextBefore && <Link href={`/admin/imports?source=${source.id}`} className="text-brand-green underline-offset-2 hover:underline">All imports from this source</Link>}
          <Link href="/admin/data-overview" className="text-brand-green underline-offset-2 hover:underline">Data overview</Link>
        </p>
      </Panel>
      <Panel title="Details">
        {/* key: a saved edit reloads the form with the new version */}
        <SourceForm key={source.version} source={source} />
      </Panel>
    </div>
  );
}
