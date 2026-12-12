import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { JobsTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { listJobs } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

export default async function ImportsPage({ searchParams }: PageProps<"/admin/imports">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const before = (await searchParams).before;
  const { jobs, nextBefore } = await listJobs(await getCoreDb(), { before: typeof before === "string" ? before : undefined });

  return (
    <>
      <PageHeader
        title="Import center"
        description="Upload a source's files, check what's in them and map their columns. Profiling, validation and the import itself arrive in Phase 1B.4."
        actions={
          <Link href="/admin/imports/new" className="rounded bg-brand-green px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-green-hover">
            New import
          </Link>
        }
      />
      <JobsTable jobs={jobs} hrefBase="/admin/imports" />
      {(before !== undefined || nextBefore) && (
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {before !== undefined && <Link href="/admin/imports" className="text-muted hover:text-ink">Newest</Link>}
          {nextBefore && <Link href={`/admin/imports?before=${encodeURIComponent(nextBefore)}`} className="text-muted hover:text-ink">Older</Link>}
        </nav>
      )}
    </>
  );
}
