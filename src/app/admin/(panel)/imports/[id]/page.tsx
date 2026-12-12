import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ImportWorkspace } from "@/components/admin/imports/workspace";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { getAdminAccess } from "@/lib/admin/guard";
import { PRODUCT_LABELS } from "@/lib/data-sources/model";
import { getSource } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";
import { catalogFor } from "@/lib/imports/catalog";
import type { JobMapping } from "@/lib/imports/mapping";
import { getJob } from "@/lib/imports/repo";
import { STATUS_LABELS, statusTone } from "@/lib/imports/state";
import { listFileRows } from "@/lib/imports/uploads";
import { listTemplates, parseAnalysis } from "@/lib/imports/workflow";
import type { ImportReport, Profile } from "@/lib/imports/runs";
import type { Progress } from "@/components/admin/imports/run-panels";

export const dynamic = "force-dynamic";

export default async function ImportPage({ params }: PageProps<"/admin/imports/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const db = await getCoreDb();
  const job = await getJob(db, id);
  if (!job) notFound();
  const [source, fileRows, templates, mappingRow] = await Promise.all([
    getSource(db, job.sourceId),
    listFileRows(db, id),
    listTemplates(db, job.product),
    db.prepare("SELECT mapping, profile, report, progress FROM import_jobs WHERE id = ?").bind(id).first<{ mapping: string | null; profile: string | null; report: string | null; progress: string | null }>(),
  ]);
  if (!source) notFound();

  const files = fileRows
    .filter((f) => f.status !== "cancelled")
    .map((f) => ({
      id: f.id,
      kind: f.kind,
      derivedFrom: f.derived_from,
      format: f.format,
      name: f.original_name,
      size: f.size_bytes,
      status: f.status,
      sha256: f.sha256,
      analysis: parseAnalysis(f),
    }));

  return (
    <>
      <PageHeader
        title={`Import ${job.id.slice(0, 8)}`}
        description={`${PRODUCT_LABELS[job.product]} · ${source.name}`}
        actions={
          <div className="flex items-center gap-3 text-sm">
            <StatusBadge tone={statusTone(job.status)}>{STATUS_LABELS[job.status]}</StatusBadge>
            {(job.status === "processing" || job.status === "completed" || job.status === "failed" || job.status === "cancelled") && (
              <Link href={`/admin/imports/${job.id}/records`} className="text-muted hover:text-ink">
                Records
              </Link>
            )}
            <Link href={`/admin/jobs/${job.id}`} className="text-muted hover:text-ink">
              History
            </Link>
          </div>
        }
      />
      <ImportWorkspace
        jobId={job.id}
        status={job.status}
        statusReason={job.statusReason}
        updatedAt={job.updatedAt}
        source={{ id: source.id, name: source.name, product: source.product }}
        files={files}
        mapping={mappingRow?.mapping ? (JSON.parse(mappingRow.mapping) as JobMapping) : null}
        templates={templates}
        catalog={catalogFor(job.product)}
        profile={mappingRow?.profile ? (JSON.parse(mappingRow.profile) as Profile) : null}
        report={mappingRow?.report ? (JSON.parse(mappingRow.report) as ImportReport) : null}
        progress={mappingRow?.progress ? (JSON.parse(mappingRow.progress) as Progress) : null}
      />
    </>
  );
}
