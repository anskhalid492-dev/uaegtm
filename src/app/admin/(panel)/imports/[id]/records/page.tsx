import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { RecordsTable } from "@/components/admin/imports/records-table";
import { buttonClass, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { formatCount } from "@/lib/format";
import { importEnv } from "@/lib/imports/env";
import type { JobMapping } from "@/lib/imports/mapping";
import { countJobRecords, displayValue, listJobRecords, recordColumns } from "@/lib/imports/records";
import { getJob } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

export default async function ImportRecordsPage({ params, searchParams }: PageProps<"/admin/imports/[id]/records">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const raw = (await searchParams).after;
  const after = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : undefined;

  const env = await importEnv();
  const job = await getJob(env.core, id);
  if (!job) notFound();
  const row = await env.core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(id).first<{ mapping: string | null }>();
  const intake = env.intakeFor(job.product);
  const columns = row?.mapping ? recordColumns(job.product, JSON.parse(row.mapping) as JobMapping) : [];
  const [page, total] = await Promise.all([listJobRecords(intake, id, { after }), countJobRecords(intake, id)]);
  const fieldCount = columns.filter((c) => c.kind === "field").length;

  return (
    <>
      <PageHeader
        title={`Records of import ${job.id.slice(0, 8)}`}
        description={`${formatCount(total)} staged record${total === 1 ? "" : "s"} created or last updated by this import · ${fieldCount} mapped fields and ${columns.length - fieldCount} extra fields. Unpublished: not searchable or exportable by customers. Contact values are masked while the legal basis for personal data is under review (L3).`}
        actions={
          <div className="flex items-center gap-3 text-sm">
            <Link href={`/admin/imports/${id}`} className="text-muted hover:text-ink">
              Back to import
            </Link>
            {total > 0 && (
              <a href={`/api/admin/imports/${id}/records`} className={buttonClass()}>
                Download CSV
              </a>
            )}
          </div>
        }
      />
      <RecordsTable columns={columns} rows={page.records.map((r) => ({ id: r.id, rowNumber: r.rowNumber, values: columns.map((c) => displayValue(c, r)) }))} />
      <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-sm">
        {after !== undefined && (
          <Link href={`/admin/imports/${id}/records`} className="text-muted hover:text-ink">
            First page
          </Link>
        )}
        {page.next !== null && (
          <Link href={`/admin/imports/${id}/records?after=${page.next}`} className="text-muted hover:text-ink">
            Next {formatCount(Math.min(50, total))}
          </Link>
        )}
        <span className="text-xs text-muted">Downloads are recorded in the audit log.</span>
      </nav>
    </>
  );
}
