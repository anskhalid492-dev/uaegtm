import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { ImportList } from "@/components/admin/import-list";
import { buttonClass, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatCount } from "@/lib/format";
import { KpiStrip } from "@/components/admin/metrics";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: PageProps<"/admin/imports">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const t = await core
    .prepare(
      `SELECT COUNT(*) AS jobs,
              SUM(status IN ('draft','uploaded','mapping','ready')) AS setup,
              SUM(status IN ('analyzing','validating','processing')) AS running,
              SUM(status = 'completed') AS completed, SUM(status = 'failed') AS failed,
              SUM(rows_total) AS received, SUM(rows_rejected) AS rejected
       FROM import_jobs`,
    )
    .first<Record<"jobs" | "setup" | "running" | "completed" | "failed" | "received" | "rejected", number | null>>();
  const c = (v: number | null | undefined) => formatCount(Number(v ?? 0));
  return (
    <>
      <PageHeader
        title="Import center"
        description="Upload a source's files, map their columns, profile and validate them, then import them as staged (unpublished) records. Refreshing a source isn't built yet: upload the new file as a new import."
        actions={
          <Link href="/admin/imports/new" className={buttonClass()}>
            New import
          </Link>
        }
      />
      <KpiStrip
        label="Import totals"
        items={[
          { label: "Import jobs", value: c(t?.jobs) },
          { label: "Being set up", value: c(t?.setup), hint: "Uploaded, mapping or ready" },
          { label: "Running", value: c(t?.running), hint: "Analysing, validating, processing" },
          { label: "Completed", value: c(t?.completed), href: "/admin/imports?status=completed" },
          { label: "Failed", value: c(t?.failed), href: "/admin/imports?status=failed" },
          { label: "Rows received", value: c(t?.received), hint: `${c(t?.rejected)} rejected` },
        ]}
      />
      <ImportList core={core} sp={await searchParams} path="/admin/imports" hrefBase="/admin/imports" />
    </>
  );
}
