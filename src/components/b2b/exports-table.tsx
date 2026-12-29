"use client";

import { Download, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { act } from "@/components/app/act";
import { Button, DataTable, DescriptionList, Drawer, Icon, Notice, StatusBadge, useToast, type Column } from "@/components/ui";
import type { ExportSummary } from "@/lib/b2b/exports";
import { OUTCOME } from "./export-outcome";
import { downloadUrl } from "./export";

export type ExportRowView = {
  id: string;
  kind: "people" | "companies" | "businesses";
  fields: string[];
  records: number;
  excluded: number;
  credits: number;
  created: string;
  validUntil: string;
  expired: boolean;
  downloads: number;
  lastOutcome: string | null;
  format: "csv" | "google_sheets";
  delivery: ExportSummary["delivery"];
  refunded: boolean;
};

// Plain explanations of delivery error codes (src/lib/integrations/google/delivery.ts ERROR_TEXT).
const DELIVERY_ERROR: Record<string, string> = {
  reconnect: "Google access was removed or expired. Reconnect Google Sheets in Settings → Integrations, then retry.",
  spreadsheet_missing: "The spreadsheet was deleted or moved, or your Google account can't open it.",
  no_access: "Your Google account can't edit that spreadsheet.",
  spreadsheet_full: "The spreadsheet is full (Google's cell limit). Download the CSV, or export again to a new spreadsheet.",
  sheet_missing: "The sheet was renamed or deleted in Google Sheets.",
  google_unavailable: "Google Sheets didn't respond after several tries.",
  expired: "This export's 7-day window has ended.",
  workspace_restricted: "Exports are paused for this workspace.",
  exports_off: "Exports are switched off.",
  invalid: "Google Sheets refused the data.",
};
const sheetUrl = (id: string) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit`;

const n = (x: number) => x.toLocaleString("en-US");
const FIELDS: Record<string, Record<string, string>> = {
  people: { email: "emails", phone: "direct phones" },
  companies: { email: "general emails", phone: "main phones" },
  businesses: {},
};
const KIND_LABEL: Record<string, string> = { people: "people", companies: "companies", businesses: "local businesses" };

function DeliveryState({ r }: { r: ExportRowView }) {
  const d = r.delivery;
  if (!d) return null;
  if (d.status === "delivered") return <StatusBadge tone="ok">In Google Sheets</StatusBadge>;
  if (d.status === "failed") return <StatusBadge tone="error">Google Sheets failed</StatusBadge>;
  return <StatusBadge tone="pending">{d.rowsWritten ? `Sending… ${n(d.rowsWritten)} rows` : "Sending to Google Sheets…"}</StatusBadge>;
}

export function ExportsTable({
  rows,
  canDownload,
  workspaceId,
}: {
  rows: ExportRowView[];
  canDownload: boolean;
  workspaceId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState<ExportRowView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // While something is being sent to Google Sheets, check its progress every few seconds.
  const sending = rows.some((r) => r.delivery && (r.delivery.status === "queued" || r.delivery.status === "writing"));
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [sending, router]);
  const contents = (r: ExportRowView) => `${n(r.records)} ${KIND_LABEL[r.kind]}${r.fields.length ? ` with ${r.fields.map((f) => FIELDS[r.kind][f]).join(" and ")}` : ""}`;
  const retry = async (r: ExportRowView) => {
    setBusy(r.id);
    const x = await act({ action: "sheets.retry", workspaceId, exportId: r.id });
    setBusy(null);
    toast(x.ok ? { title: "Sending to Google Sheets again. No credits are used." } : { title: x.error, tone: "info" });
    router.refresh();
  };
  const columns: Column<ExportRowView>[] = [
    { key: "created", header: "Created", render: (r) => r.created },
    {
      key: "what",
      header: "Contents",
      render: (r) => (
        <span>
          {n(r.records)} {KIND_LABEL[r.kind]}
          {r.fields.length > 0 && (
            <span className="text-muted">
              {" "}
              with {r.fields.map((f) => FIELDS[r.kind][f]).join(" and ")}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "credits",
      header: "Credits",
      align: "right",
      render: (r) => (r.refunded ? <span className="text-muted">{n(r.credits)} (refunded)</span> : n(r.credits)),
    },
    {
      key: "to",
      header: "Destination",
      render: (r) =>
        r.format === "google_sheets" ? (
          <span className="flex flex-col items-start gap-1">
            <DeliveryState r={r} />
            {r.delivery?.spreadsheetId && r.delivery.status === "delivered" && (
              <a href={sheetUrl(r.delivery.spreadsheetId)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0b5d2e] hover:underline">
                Open in Google Sheets
                <Icon icon={ExternalLink} className="h-3.5 w-3.5" />
              </a>
            )}
            {r.delivery?.status === "failed" && !r.expired && (
              <Button size="sm" variant="secondary" busy={busy === r.id} onClick={() => void retry(r)}>
                Retry
              </Button>
            )}
          </span>
        ) : (
          "CSV"
        ),
    },
    {
      key: "last",
      header: "Last CSV download",
      render: (r) =>
        r.lastOutcome ? (
          <StatusBadge tone={OUTCOME[r.lastOutcome]?.tone ?? "neutral"}>
            {OUTCOME[r.lastOutcome]?.label ?? r.lastOutcome}
          </StatusBadge>
        ) : (
          <span className="text-muted">Not yet</span>
        ),
    },
    {
      key: "details",
      header: "",
      render: (r) => (
        <Button size="sm" variant="quiet" onClick={() => setOpen(r)} aria-label={`Details of the export created ${r.created}`}>
          Details
        </Button>
      ),
    },
    {
      key: "download",
      header: "",
      render: (r) =>
        r.expired ? (
          <span className="text-xs text-muted">
            Window ended. Export again: unlocked details are free.
          </span>
        ) : canDownload ? (
          <span className="flex flex-col items-end gap-0.5">
            <span className="flex items-center gap-1.5">
              <a href={downloadUrl(r.id, "xlsx")} aria-label={`Download export ${r.id.slice(4, 12)} as Excel`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#8cc5a3] bg-white px-2.5 text-[13px] font-semibold text-[#0b5d2e] hover:border-brand-green">
                <Icon icon={Download} className="h-3.5 w-3.5" />
                Excel
              </a>
              <a href={downloadUrl(r.id)} aria-label={`Download export ${r.id.slice(4, 12)} as CSV`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#8cc5a3] bg-white px-2.5 text-[13px] font-semibold text-[#0b5d2e] hover:border-brand-green">
                CSV
              </a>
            </span>
            <span className="text-xs text-muted">
              Free until {r.validUntil}
            </span>
          </span>
        ) : null,
    },
  ];
  return (
    <>
      <DataTable caption="Your exports" columns={columns} rows={rows} rowKey={(r) => r.id} empty={{ title: "No exports yet" }} />
      <Drawer
        open={!!open}
        title="Export details"
        onClose={() => setOpen(null)}
        footer={
          open && !open.expired && canDownload ? (
            <span className="flex gap-2">
              <a href={downloadUrl(open.id, "xlsx")} className="inline-flex h-9 items-center rounded bg-brand-green px-3.5 text-sm font-medium text-white hover:bg-brand-green-hover">
                {open.downloads ? "Download Excel again (free)" : "Download Excel"}
              </a>
              <a href={downloadUrl(open.id)} className="inline-flex h-9 items-center rounded border border-line bg-white px-3.5 text-sm font-medium text-ink hover:border-line-strong">
                CSV
              </a>
            </span>
          ) : undefined
        }
      >
        {open && (
          <div className="space-y-4 text-sm">
            {open.delivery?.status === "failed" && (
              <Notice tone="warn">
                {DELIVERY_ERROR[open.delivery.error ?? ""] ?? "Sending to Google Sheets stopped."} Nothing more is charged: retry, or download the same export as CSV for free until {open.validUntil}.
              </Notice>
            )}
            <DescriptionList
              items={[
                { term: "Contents", value: contents(open) },
                { term: "Left out (no longer available)", value: n(open.excluded) },
                { term: "Credits charged", value: n(open.credits) },
                { term: "Created", value: open.created },
                { term: open.expired ? "Free re-download ended" : "Free re-download until", value: open.validUntil },
                ...(open.delivery
                  ? [
                      { term: "Google Sheets", value: `${open.delivery.spreadsheetTitle ?? "Spreadsheet"} → ${open.delivery.sheetTitle ?? "sheet"}` },
                      { term: "Rows written", value: `${n(open.delivery.rowsWritten)}${open.delivery.rowsLeftOut ? ` (${n(open.delivery.rowsLeftOut)} no longer available, left out)` : ""}` },
                    ]
                  : []),
                { term: "CSV downloads started", value: n(open.downloads) },
                { term: "Last download", value: open.lastOutcome ? (OUTCOME[open.lastOutcome]?.label ?? open.lastOutcome) : "Not yet" },
              ]}
            />
            <p className="text-xs text-muted">
              The file is made while you download it and never kept on our servers. Re-downloads use the same records; anyone removed since is left out. After the free period, export again: details your workspace already unlocked cost nothing.
            </p>
          </div>
        )}
      </Drawer>
    </>
  );
}
