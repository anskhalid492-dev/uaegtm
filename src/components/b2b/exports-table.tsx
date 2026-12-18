"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Button, DataTable, DescriptionList, Drawer, Icon, StatusBadge, type Column } from "@/components/ui";
import { OUTCOME } from "./export-outcome";
import { downloadUrl } from "./export";

export type ExportRowView = {
  id: string;
  kind: "people" | "companies";
  fields: string[];
  records: number;
  excluded: number;
  credits: number;
  created: string;
  validUntil: string;
  expired: boolean;
  downloads: number;
  lastOutcome: string | null;
};

const n = (x: number) => x.toLocaleString("en-US");
const FIELDS: Record<string, Record<string, string>> = {
  people: { email: "emails", phone: "direct phones" },
  companies: { email: "general emails", phone: "main phones" },
};

export function ExportsTable({
  rows,
  canDownload,
}: {
  rows: ExportRowView[];
  canDownload: boolean;
}) {
  const [open, setOpen] = useState<ExportRowView | null>(null);
  const contents = (r: ExportRowView) => `${n(r.records)} ${r.kind}${r.fields.length ? ` with ${r.fields.map((f) => FIELDS[r.kind][f]).join(" and ")}` : ""}`;
  const columns: Column<ExportRowView>[] = [
    { key: "created", header: "Created (UAE)", render: (r) => r.created },
    {
      key: "what",
      header: "Contents",
      render: (r) => (
        <span>
          {n(r.records)} {r.kind}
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
      render: (r) => n(r.credits),
    },
    {
      key: "last",
      header: "Last download",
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
            <a href={downloadUrl(r.id)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#8cc5a3] bg-white px-2.5 text-[13px] font-semibold text-[#0b5d2e] hover:border-brand-green">
              <Icon icon={Download} className="h-3.5 w-3.5" />
              {r.downloads ? "Download again" : "Download"}
            </a>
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
            <a href={downloadUrl(open.id)} className="inline-flex h-9 items-center rounded bg-brand-green px-3.5 text-sm font-medium text-white hover:bg-brand-green-hover">
              {open.downloads ? "Download again (free)" : "Download"}
            </a>
          ) : undefined
        }
      >
        {open && (
          <div className="space-y-4 text-sm">
            <DescriptionList
              items={[
                { term: "Contents", value: contents(open) },
                { term: "Left out (no longer available)", value: n(open.excluded) },
                { term: "Credits charged", value: n(open.credits) },
                { term: "Created (UAE)", value: open.created },
                { term: open.expired ? "Free re-download ended (UAE)" : "Free re-download until (UAE)", value: open.validUntil },
                { term: "Downloads started", value: n(open.downloads) },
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
