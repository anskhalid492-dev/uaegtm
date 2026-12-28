"use client";

// Client tables for the data-operations pages. Server pages load the data and
// pass plain objects in; column rendering lives here because DataTable is a client component.

import { ACTION_LABELS } from "@/lib/audit/labels";
import { formatAuditDetail } from "@/lib/audit/format";
import Link from "next/link";
import type { AuditRow } from "@/lib/audit/log";
import { CADENCE_LABELS, PRODUCT_LABELS, USAGE_LABELS } from "@/lib/data-sources/model";
import type { SourceWithCounts } from "@/lib/data-sources/repo";
import { formatBytes, formatCount, formatUaeTime } from "@/lib/format";
import type { ImportFile, ImportJob, ImportJobEvent } from "@/lib/imports/repo";
import { STATUS_LABELS, statusTone } from "@/lib/imports/state";
import { DataTable, StatusBadge, type Column } from "@/components/ui";

const linkClass = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

export function SourcesTable({ sources }: { sources: SourceWithCounts[] }) {
  return (
    <DataTable columnsKey="data-sources"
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
    <DataTable columnsKey="import-jobs"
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
        { key: "received", header: "Rows received", align: "right", sortValue: (j) => j.rowsTotal ?? -1, render: (j) => formatCount(j.rowsTotal) },
        {
          key: "rows",
          header: "Rows processed",
          align: "right",
          sortValue: (j) => j.rowsProcessed ?? -1,
          render: (j) => (
            <span className="inline-flex flex-col items-end gap-1">
              {formatCount(j.rowsProcessed)}
              {j.rowsTotal && j.rowsProcessed !== null && j.rowsProcessed < j.rowsTotal ? (
                <span aria-hidden className="block h-1 w-16 overflow-hidden rounded-full bg-surface">
                  <span className="block h-full bg-brand-green" style={{ width: `${Math.min(100, (j.rowsProcessed / j.rowsTotal) * 100)}%` }} />
                </span>
              ) : null}
            </span>
          ),
        },
        { key: "rejected", header: "Rejected", align: "right", sortValue: (j) => j.rowsRejected ?? -1, render: (j) => (j.rowsRejected ? <span className="font-medium text-warn">{formatCount(j.rowsRejected)}</span> : formatCount(j.rowsRejected)) },
        { key: "duplicates", header: "Duplicates", align: "right", sortValue: (j) => j.rowsDuplicate ?? -1, render: (j) => formatCount(j.rowsDuplicate) },
        { key: "created", header: "Created", sortValue: (j) => j.createdAt, render: (j) => formatUaeTime(j.createdAt) },
        { key: "finished", header: "Finished", sortValue: (j) => j.finishedAt ?? "", render: (j) => (j.finishedAt ? formatUaeTime(j.finishedAt) : "—") },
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
  return formatAuditDetail(r.detail);
}

export function AuditTable({ rows, compact = false, caption = "Admin audit log, newest first" }: { rows: AuditRow[]; compact?: boolean; caption?: string }) {
  const all: Column<AuditRow>[] = [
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
  ];
  return (
    <DataTable
      caption={caption}
      rows={rows}
      rowKey={(r) => String(r.id)}
      empty={{ title: "Nothing recorded yet", body: "Sign-ins and every change made in the admin panel are recorded here." }}
      columns={compact ? all.filter((c) => c.key !== "ip" && c.key !== "detail") : all}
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
