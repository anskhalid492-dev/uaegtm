"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, DataTable, Input, Notice, Select, StatusBadge, type Column } from "@/components/ui";
import { adminPost } from "./api";

export type ReviewRow = {
  id: string;
  kindLabel: string;
  kind: string;
  sourceName: string;
  record: string | null;
  field: string;
  value: string | null;
  detail: string;
  suggested: string[];
  status: "open" | "resolved" | "dismissed";
  resolution: string | null;
  closed: string | null;
  reviewer: string | null;
};
type Option = { id: string; label: string };

function Actions({ row, places, categories }: { row: ReviewRow; places: Option[]; categories: Option[] }) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (row.status !== "open") return <span className="text-xs text-muted">{row.resolution}{row.reviewer ? ` · by ${row.reviewer}` : ""}{row.closed ? ` · ${row.closed}` : ""}</span>;
  async function send(input: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    const r = await adminPost("/api/admin/datamgmt", { action: "review.resolve", input: { id: row.id, ...input } });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    router.refresh();
  }
  const mapPlace = row.kind === "unknown_geography" && row.value;
  const mapCat = row.kind === "unmapped_category" && row.value && !row.record;
  return (
    <div className="space-y-1.5">
      {mapPlace && (
        <div className="flex gap-2">
          <Select aria-label="Place" value={choice} onChange={(e) => setChoice(e.target.value)} className="h-8 w-52">
            <option value="">Map to place…</option>
            {row.suggested.length > 0 && (
              <optgroup label="Closest names">
                {row.suggested.map((id) => {
                  const p = places.find((x) => x.id === id);
                  return p ? <option key={`s-${id}`} value={id}>{p.label}</option> : null;
                })}
              </optgroup>
            )}
            <optgroup label="All places">
              {places.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </optgroup>
          </Select>
          <Button size="sm" variant="secondary" disabled={!choice || busy} onClick={() => send({ action: "map_place", placeId: choice })}>Map</Button>
        </div>
      )}
      {mapCat && (
        <div className="flex gap-2">
          <Select aria-label="Category" value={choice} onChange={(e) => setChoice(e.target.value)} className="h-8 w-52">
            <option value="">Map term to…</option>
            <option value="__ignore">Ignore this term</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </Select>
          <Button size="sm" variant="secondary" disabled={!choice || busy} onClick={() => send({ action: "map_category", nodeId: choice === "__ignore" ? null : choice })}>Save</Button>
        </div>
      )}
      <div className="flex gap-2">
        <Input aria-label="Note" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} className="h-8 w-40" />
        <Button size="sm" variant="quiet" disabled={busy || note.trim().length < 3} onClick={() => send({ action: "close", status: "resolved", note })}>Resolve</Button>
        <Button size="sm" variant="quiet" disabled={busy || note.trim().length < 3} onClick={() => send({ action: "close", status: "dismissed", note })}>Dismiss</Button>
      </div>
      {err && <p className="text-xs text-danger">{err}</p>}
    </div>
  );
}

export function ReviewTable({ rows, places, categories, truncated }: { rows: ReviewRow[]; places: Option[]; categories: Option[]; truncated: boolean }) {
  const columns: Column<ReviewRow>[] = [
    { key: "kind", header: "Issue", sortValue: (r) => r.kindLabel, render: (r) => <span className="whitespace-nowrap"><StatusBadge tone={r.status === "open" ? "warn" : "neutral"}>{r.kindLabel}</StatusBadge></span> },
    { key: "record", header: "Record / scope", sortValue: (r) => r.record ?? "", render: (r) => (r.record ? <span dir="auto">{r.record}</span> : <span className="text-muted">Whole dataset</span>) },
    { key: "what", header: "Field · value", sortValue: (r) => `${r.field}${r.value ?? ""}`, render: (r) => (<div><div className="text-xs text-muted">{r.field}</div>{r.value && <div dir="auto" className="font-medium">{r.value}</div>}</div>) },
    { key: "detail", header: "Details", render: (r) => <span className="text-xs text-muted">{r.detail}</span> },
    { key: "source", header: "Dataset", sortValue: (r) => r.sourceName, render: (r) => r.sourceName },
    { key: "act", header: "Action", render: (r) => <Actions row={r} places={places} categories={categories} /> },
  ];
  return (
    <div className="space-y-3">
      {truncated && <Notice tone="info">Showing the first 500 items. Narrow the filters to see the rest.</Notice>}
      <DataTable columnsKey="review-queue" caption="Review items" columns={columns} rows={rows} rowKey={(r) => r.id} empty={{ title: "Nothing to review", body: "No items match these filters. Run checks on a dataset in the Data overview to find items." }} />
    </div>
  );
}
