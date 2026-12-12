import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { JobEventsTable, JobFilesTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { getAdminAccess } from "@/lib/admin/guard";
import { PRODUCT_LABELS } from "@/lib/data-sources/model";
import { getCoreDb } from "@/lib/db/core";
import { formatCount, formatUaeTime } from "@/lib/format";
import { getJob, getJobEvents, getJobFiles } from "@/lib/imports/repo";
import { STATUS_LABELS, statusTone } from "@/lib/imports/state";

export const dynamic = "force-dynamic";

export default async function JobPage({ params }: PageProps<"/admin/jobs/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const db = await getCoreDb();
  const job = await getJob(db, id);
  if (!job) notFound();
  const [events, files] = await Promise.all([getJobEvents(db, id), getJobFiles(db, id)]);

  const facts: Array<[string, React.ReactNode]> = [
    ["Status", <StatusBadge key="s" tone={statusTone(job.status)}>{STATUS_LABELS[job.status]}</StatusBadge>],
    ["Source", <Link key="src" href={`/admin/data-sources/${job.sourceId}`} className="underline underline-offset-4">{job.sourceName}</Link>],
    ["Product", PRODUCT_LABELS[job.product]],
    ["Created", `${formatUaeTime(job.createdAt)} by ${job.createdBy}`],
    ["Started", formatUaeTime(job.startedAt)],
    ["Finished", formatUaeTime(job.finishedAt)],
    ["Rows in file", formatCount(job.rowsTotal)],
    ["Processed", formatCount(job.rowsProcessed)],
    ["Rejected", formatCount(job.rowsRejected)],
    ["Duplicates", formatCount(job.rowsDuplicate)],
    ["Updated", formatCount(job.rowsUpdated)],
    ["Skipped", formatCount(job.rowsSkipped)],
  ];

  return (
    <>
      <PageHeader
        title={`Import job ${job.id.slice(0, 8)}`}
        description={job.statusReason ?? undefined}
        actions={
          <Link href={`/admin/imports/${job.id}`} className="text-sm font-medium text-brand-green hover:text-brand-green-hover">
            Open in Import center
          </Link>
        }
      />
      <dl className="mb-10 grid max-w-3xl grid-cols-[9rem_1fr] gap-x-6 gap-y-2 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-2 text-sm font-medium">Files</h2>
      <div className="mb-10"><JobFilesTable files={files} /></div>
      <h2 className="mb-2 text-sm font-medium">History</h2>
      <JobEventsTable events={events} />
    </>
  );
}
