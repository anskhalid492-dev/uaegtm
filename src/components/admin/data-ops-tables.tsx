"use client";

// Client tables for the data-operations pages. Server pages load the data and
// pass plain objects in; column rendering lives here because DataTable is a client component.

import type { AuditAction } from "@/lib/audit/log";
import Link from "next/link";
import type { AuditRow } from "@/lib/audit/log";
import { CADENCE_LABELS, PRODUCT_LABELS, USAGE_LABELS } from "@/lib/data-sources/model";
import type { SourceWithCounts } from "@/lib/data-sources/repo";
import { formatBytes, formatCount, formatUaeTime } from "@/lib/format";
import type { ImportFile, ImportJob, ImportJobEvent } from "@/lib/imports/repo";
import { STATUS_LABELS, statusTone } from "@/lib/imports/state";
import { DataTable, StatusBadge } from "@/components/ui";

const linkClass = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

export function SourcesTable({ sources }: { sources: SourceWithCounts[] }) {
  return (
    <DataTable
      caption="Registered data sources"
      rows={sources}
      rowKey={(s) => s.id}
      empty={{
        title: "No data sources yet",
        body: "Register each database before importing it: who owns it, how it was collected and whether its records may be published.",
        action: (
          <Link href="/admin/data-sources/new" className="text-sm font-medium text-brand-green hover:text-brand-green-hover">
            Add a data source
          </Link>
        ),
      }}
      columns={[
        {
          key: "name",
          header: "Name",
          sortValue: (s) => s.name.toLowerCase(),
          render: (s) => (
            <Link href={`/admin/data-sources/${s.id}`} className={linkClass}>
              {s.name}
            </Link>
          ),
        },
        { key: "product", header: "Product", sortValue: (s) => s.product, render: (s) => PRODUCT_LABELS[s.product] },
        {
          key: "usage",
          header: "Usage",
          sortValue: (s) => s.usagePermission,
          render: (s) => (
            <StatusBadge tone={s.usagePermission === "approved" ? "ok" : s.usagePermission === "restricted" ? "error" : "warn"}>
              {USAGE_LABELS[s.usagePermission]}
            </StatusBadge>
          ),
        },
        {
          key: "publish",
          header: "Publishing",
          sortValue: (s) => Number(s.publishAllowed),
          render: (s) => (s.publishAllowed ? <StatusBadge tone="ok">Allowed</StatusBadge> : <StatusBadge tone="neutral">Blocked</StatusBadge>),
        },
        { key: "cadence", header: "Refresh", sortValue: (s) => s.refreshCadence, render: (s) => CADENCE_LABELS[s.refreshCadence] },
        { key: "imports", header: "Imports", align: "right", sortValue: (s) => s.importCount, render: (s) => formatCount(s.importCount) },
        {
          key: "status",
          header: "Status",
          sortValue: (s) => s.status,
          render: (s) => (s.status === "active" ? "Active" : <StatusBadge tone="neutral">Archived</StatusBadge>),
        },
        { key: "updated", header: "Last updated", sortValue: (s) => s.updatedAt, render: (s) => formatUaeTime(s.updatedAt) },
      ]}
    />
  );
}

export function JobsTable({ jobs, hrefBase = "/admin/jobs" }: { jobs: ImportJob[]; hrefBase?: string }) {
  return (
    <DataTable
      caption="Import jobs, newest first"
      rows={jobs}
      rowKey={(j) => j.id}
      empty={{
        title: "No import jobs yet",
        body: "Start one from the Import Center: choose a registered data source, upload its files, then review the analysis and map the columns.",
        action: (
          <Link href="/admin/imports/new" className="text-sm font-medium text-brand-green hover:text-brand-green-hover">
            Start an import
          </Link>
        ),
      }}
      columns={[
        {
          key: "id",
          header: "Job",
          mono: true,
          render: (j) => (
            <Link href={`${hrefBase}/${j.id}`} className={linkClass}>
              {j.id.slice(0, 8)}
            </Link>
          ),
        },
        { key: "source", header: "Source", sortValue: (j) => j.sourceName.toLowerCase(), render: (j) => j.sourceName },
        { key: "product", header: "Product", sortValue: (j) => j.product, render: (j) => PRODUCT_LABELS[j.product] },
        {
          key: "status",
          header: "Status",
          sortValue: (j) => j.status,
          render: (j) => <StatusBadge tone={statusTone(j.status)}>{STATUS_LABELS[j.status]}</StatusBadge>,
        },
        { key: "rows", header: "Rows processed", align: "right", sortValue: (j) => j.rowsProcessed ?? -1, render: (j) => formatCount(j.rowsProcessed) },
        { key: "created", header: "Created", sortValue: (j) => j.createdAt, render: (j) => formatUaeTime(j.createdAt) },
        { key: "by", header: "By", render: (j) => j.createdBy },
      ]}
    />
  );
}

export function JobEventsTable({ events }: { events: ImportJobEvent[] }) {
  return (
    <DataTable
      caption="Status history"
      rows={events}
      rowKey={(e) => String(e.id)}
      empty={{ title: "No history recorded" }}
      columns={[
        { key: "at", header: "When", render: (e) => formatUaeTime(e.at) },
        {
          key: "change",
          header: "Change",
          render: (e) => (
            <span>
              {e.fromStatus ? `${STATUS_LABELS[e.fromStatus]} → ` : ""}
              <span className="font-medium">{STATUS_LABELS[e.toStatus]}</span>
            </span>
          ),
        },
        { key: "actor", header: "By", render: (e) => e.actor },
        { key: "reason", header: "Reason", render: (e) => (typeof e.detail?.reason === "string" ? e.detail.reason : "—") },
      ]}
    />
  );
}

export function JobFilesTable({ files }: { files: ImportFile[] }) {
  return (
    <DataTable
      caption="Files in this job"
      rows={files}
      rowKey={(f) => f.id}
      empty={{ title: "No files attached to this job yet" }}
      columns={[
        { key: "name", header: "File", render: (f) => f.originalName },
        { key: "size", header: "Size", align: "right", render: (f) => formatBytes(f.sizeBytes) },
        {
          key: "status",
          header: "Upload",
          render: (f) => (
            <StatusBadge tone={f.status === "uploaded" ? "ok" : f.status === "failed" ? "error" : "neutral"}>
              {f.status === "uploaded" ? "Uploaded" : f.status === "failed" ? "Failed" : "Pending"}
            </StatusBadge>
          ),
        },
        { key: "sha", header: "SHA-256", mono: true, render: (f) => (f.sha256 ? `${f.sha256.slice(0, 12)}…` : "—") },
        { key: "at", header: "Added", render: (f) => formatUaeTime(f.createdAt) },
      ]}
    />
  );
}

// Typed against every audit action: adding an action without a label fails the build.
const ACTION_LABELS: Record<AuditAction, string> = {
  "admin.login.success": "Signed in",
  "admin.login.failed": "Failed sign-in",
  "admin.login.locked": "Sign-in blocked (too many attempts)",
  "admin.login.bot_check_failed": "Sign-in blocked (bot check)",
  "data_source.created": "Data source created",
  "data_source.updated": "Data source updated",
  "import_job.created": "Import job created",
  "import_job.status_changed": "Import job status changed",
  "import_job.mapping_saved": "Column mapping saved",
  "import_file.upload_started": "File upload started",
  "import_file.uploaded": "File uploaded",
  "import_file.removed": "File removed",
  "mapping_template.saved": "Mapping template saved",
  "import_job.completed": "Import completed",
  "import_job.records_exported": "Imported records downloaded",
  "backup.settings_changed": "Backup settings changed",
  "backup.requested": "Backup requested",
  "benchmark.started": "Benchmark started",
  "benchmark.pause_requested": "Benchmark pause requested",
  "backup.succeeded": "Backup succeeded",
  "backup.failed": "Backup failed",
  "backup.downloaded": "Backup downloaded",
  "backup.drill_started": "Restore drill started",
  "backup.drill_passed": "Restore drill passed",
  "backup.drill_failed": "Restore drill failed",
  "launch.controls_changed": "Launch controls changed",
  "launch.access_granted": "Customer access granted",
  "launch.access_revoked": "Customer access removed",
  "workspace.limits_changed": "Workspace limits changed",
  "workspace.suspended": "Workspace suspended",
  "workspace.reactivated": "Workspace reactivated",
  "admin_note.added": "Internal note added",
  "invitation.platform_sent": "Beta invitation sent",
  "invitation.platform_revoked": "Beta invitation revoked",
  "credits.granted": "Credits granted",
  "credits.deducted": "Credits deducted",
  "credits.refunded": "Credits refunded",
  "credits.lot_revoked": "Credit allocation revoked",
  "credits.chargeback": "Chargeback recorded",
  "credits.taken_back": "Credits taken back (billing review)",
  "billing.settings_changed": "Billing settings changed",
  "billing.test_purchase_started": "Billing test purchase started",
  "billing.refund_requested": "Billing refund requested",
  "billing.review_decided": "Billing review decided",
  "billing.dispute_blocked": "Spending blocked (dispute opened)",
  "billing.event_retried": "Billing event retried",
  "credits.expiry_changed": "Credit expiry changed",
  "credits.hold_released": "Reserved credits released",
  "credits.spending_blocked": "Credit spending blocked",
  "credits.spending_unblocked": "Credit spending unblocked",
  "credits.review_set": "Workspace flagged for credit review",
  "credits.review_cleared": "Credit review cleared",
  "credits.shortfall_resolved": "Credit shortfall resolved",
  "credits.price_changed": "Credit price changed",
  "credits.policies_changed": "Credit allocation rules changed",
  "credits.trial_settings_changed": "Trial settings changed",
  "credits.trial_override": "Trial granted by override",
  "privacy.suppression_applied": "Suppression applied",
  "privacy.suppression_lifted": "Suppression lifted",
  "privacy.suppression_replayed": "Suppressions restored from journal",
  "settings.contact_email_changed": "Contact email changed",
  "settings.test_email_sent": "Test email sent",
  "reference.place_saved": "Place saved",
  "reference.place_status": "Place activated or deactivated",
  "reference.alias_added": "Place alias added",
  "reference.alias_removed": "Place alias removed",
  "reference.places_imported": "Places imported from a reference list",
  "reference.taxonomy_saved": "Industry or category saved",
  "reference.taxonomy_status": "Industry or category activated or deactivated",
  "reference.taxonomy_merged": "Categories merged",
  "reference.mapping_saved": "Category term mapped",
  "reference.mapping_removed": "Category term mapping removed",
  "reference.field_classified": "Source column classified",
  "datamgmt.checks_run": "Dataset checks run",
  "datamgmt.review_resolved": "Review item closed",
  "datamgmt.normalize_started": "Normalisation started",
  "datamgmt.normalize_completed": "Normalisation finished",
  "identity.match_decided": "Duplicate/branch decided",
  "identity.match_undone": "Duplicate/branch decision undone",
  "identity.group_decided": "Group of businesses decided",
  "identity.group_undone": "Group decision undone",
  "local.record_corrected": "Business record corrected",
  "datamgmt.batch_published": "Normalised batch published",
  "datamgmt.batch_withdrawn": "Published batch withdrawn",
  "settings.data_access_changed": "Reveal and export settings changed",
  "identity.operation_run": "Identity check run",
};

function targetLink(r: AuditRow) {
  if (!r.target_type || !r.target_id) return "—";
  const href =
    r.target_type === "data_source"
      ? `/admin/data-sources/${r.target_id}`
      : r.target_type === "import_job"
        ? `/admin/imports/${r.target_id}`
        : r.target_type === "mapping_template"
          ? "/admin/column-mapping"
          : r.target_type === "customer_access" || r.target_id === "launch_controls"
            ? "/admin/launch-controls"
            : null;
  // Access-list entries are identified by their email; everything else by a shortened id.
  const label = r.target_type === "customer_access" ? r.target_id : `${r.target_type.replace("_", " ")} ${r.target_id.slice(0, 8)}`;
  return href ? (
    <Link href={href} className={linkClass}>
      {label}
    </Link>
  ) : (
    label
  );
}

function describeDetail(r: AuditRow): string {
  if (!r.detail) return "—";
  try {
    const d = JSON.parse(r.detail) as Record<string, unknown>;
    if (Array.isArray(d.changed)) return `Changed: ${d.changed.join(", ")}`;
    if (typeof d.from === "string" && typeof d.to === "string") return `${d.from} → ${d.to}`;
    return Object.entries(d)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(", ");
  } catch {
    return "—";
  }
}

export function AuditTable({ rows }: { rows: AuditRow[] }) {
  return (
    <DataTable
      caption="Admin audit log, newest first"
      rows={rows}
      rowKey={(r) => String(r.id)}
      empty={{ title: "Nothing recorded yet", body: "Sign-ins and every change made in the admin panel are recorded here." }}
      columns={[
        { key: "at", header: "When", render: (r) => formatUaeTime(r.at), width: "11rem" },
        {
          key: "action",
          header: "Action",
          render: (r) => {
            const failed = r.action.startsWith("admin.login.") && r.action !== "admin.login.success";
            const label = (ACTION_LABELS as Record<string, string>)[r.action] ?? r.action; // rows from older code may hold other actions
            return failed ? <StatusBadge tone="error">{label}</StatusBadge> : label;
          },
        },
        { key: "actor", header: "By", render: (r) => r.actor },
        { key: "target", header: "Target", render: targetLink },
        { key: "detail", header: "Detail", render: describeDetail },
        { key: "ip", header: "IP address", mono: true, render: (r) => r.ip ?? "—" },
      ]}
    />
  );
}

export type EmirateRow = { code: string; nameEn: string; nameAr: string };

export function EmiratesTable({ emirates }: { emirates: EmirateRow[] }) {
  return (
    <DataTable
      caption="The seven emirates"
      rows={emirates}
      rowKey={(e) => e.code}
      empty={{ title: "Emirates reference data is missing", body: "Run the database migrations for this environment." }}
      columns={[
        { key: "en", header: "Emirate", render: (e) => e.nameEn },
        {
          key: "ar",
          header: "Arabic name",
          render: (e) => (
            <span lang="ar" dir="rtl">
              {e.nameAr}
            </span>
          ),
        },
        { key: "code", header: "ISO 3166-2 code", mono: true, render: (e) => e.code },
      ]}
    />
  );
}

export type TemplateRow = {
  id: string;
  name: string;
  version: number;
  product: keyof typeof PRODUCT_LABELS;
  sourceName: string | null;
  mapped: number;
  extra: number;
  ignored: number;
  createdAt: string;
  createdBy: string;
};

export function TemplatesTable({ templates }: { templates: TemplateRow[] }) {
  return (
    <DataTable
      caption="Mapping templates (latest version of each)"
      rows={templates}
      rowKey={(t) => t.id}
      empty={{ title: "No templates yet", body: "Save a mapping as a template from the mapping step of an import." }}
      columns={[
        { key: "name", header: "Template", sortValue: (t) => t.name.toLowerCase(), render: (t) => <Link href={`/admin/column-mapping/${t.id}`} className="font-medium underline-offset-2 hover:underline">{t.name}</Link> },
        { key: "version", header: "Version", align: "right", sortValue: (t) => t.version, render: (t) => t.version },
        { key: "source", header: "Source", sortValue: (t) => t.sourceName ?? "", render: (t) => t.sourceName ?? "—" },
        { key: "product", header: "Product", sortValue: (t) => t.product, render: (t) => PRODUCT_LABELS[t.product] },
        { key: "cols", header: "Columns", render: (t) => `${t.mapped} mapped · ${t.extra} extra · ${t.ignored} ignored` },
        { key: "created", header: "Saved", sortValue: (t) => t.createdAt, render: (t) => `${formatUaeTime(t.createdAt)} by ${t.createdBy}` },
      ]}
    />
  );
}
