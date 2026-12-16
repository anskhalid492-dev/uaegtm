"use client";

import { DataTable, StatusBadge, type Column } from "@/components/ui";
import type { StatusTone } from "@/components/ui/badge";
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
const OUTCOME: Record<string, { label: string; tone: StatusTone }> = {
  completed: { label: "Downloaded", tone: "ok" },
  interrupted: { label: "Interrupted", tone: "warn" },
  failed: { label: "Failed", tone: "error" },
  streaming: { label: "Downloading", tone: "neutral" },
};

export function ExportsTable({
  rows,
  canDownload,
}: {
  rows: ExportRowView[];
  canDownload: boolean;
}) {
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
      key: "download",
      header: "",
      render: (r) =>
        r.expired ? (
          <span className="text-xs text-muted">
            Window ended. Export again: unlocked details are free.
          </span>
        ) : canDownload ? (
          <span className="flex flex-col items-end gap-0.5">
            <a
              href={downloadUrl(r.id)}
              className="font-medium text-primary hover:underline"
            >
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
    <DataTable
      caption="Your exports"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No exports yet" }}
    />
  );
}
