import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { JobsTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { listJobs } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: PageProps<"/admin/jobs">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const before = (await searchParams).before;
  const { jobs, nextBefore } = await listJobs(await getCoreDb(), { before: typeof before === "string" ? before : undefined });

  return (
    <>
      <PageHeader title="Background jobs" description="Import jobs and their status. Every status change is recorded with who or what made it." />
      <JobsTable jobs={jobs} />
      <Pager newer={before !== undefined ? "/admin/jobs" : null} older={nextBefore ? `/admin/jobs?before=${encodeURIComponent(nextBefore)}` : null} />
    </>
  );
}

function Pager({ newer, older }: { newer: string | null; older: string | null }) {
  if (!newer && !older) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
      {newer && <Link href={newer} className="text-muted hover:text-ink">Newest</Link>}
      {older && <Link href={older} className="text-muted hover:text-ink">Older</Link>}
    </nav>
  );
}
