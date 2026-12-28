"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, DataTable, Input, Notice, Select, StatusBadge, type Column } from "@/components/ui";
import { LICENCE, LICENCE_LABEL, PRIVACY, PRIVACY_LABEL, type Licence, type Privacy } from "@/lib/reference/classify";
import { adminPost } from "./api";

export type ColumnRow = {
  header: string;
  targetLabel: string | null;
  action: string;
  inferred: string;
  filledPct: number;
  filled: number;
  distinct: string;
  damaged: number;
  issues: number;
  privacy: Privacy;
  licence: Licence;
  note: string | null;
  confirmed: boolean;
};

const ACTION: Record<string, string> = { map: "Mapped", extra: "Custom attribute", ignore: "Ignored", unmapped: "Not mapped" };

function ClassEditor({ sourceId, row }: { sourceId: string; row: ColumnRow }) {
  const router = useRouter();
  const [privacy, setPrivacy] = useState(row.privacy);
  const [licence, setLicence] = useState(row.licence);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty = privacy !== row.privacy || licence !== row.licence || !row.confirmed;
  async function save() {
    setBusy(true);
    setErr(null);
    const r = await adminPost("/api/admin/reference", { action: "class.save", sourceId, header: row.header, privacy, licence, note: row.note });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    router.refresh();
  }
  return (
    <div className="flex items-center gap-1.5">
      <Select aria-label={`Privacy class of ${row.header}`} value={privacy} onChange={(e) => setPrivacy(e.target.value as Privacy)} className="h-8 w-36 text-xs">
        {PRIVACY.map((p) => (
          <option key={p} value={p}>
            {PRIVACY_LABEL[p]}
          </option>
        ))}
      </Select>
      <Select aria-label={`Licence class of ${row.header}`} value={licence} onChange={(e) => setLicence(e.target.value as Licence)} className="h-8 w-28 text-xs">
        {LICENCE.map((l) => (
          <option key={l} value={l}>
            {LICENCE_LABEL[l]}
          </option>
        ))}
      </Select>
      <Button size="sm" variant={row.confirmed ? "quiet" : "secondary"} onClick={save} disabled={busy || !dirty}>
        {row.confirmed && !dirty ? "Confirmed" : "Confirm"}
      </Button>
      {err && <span className="text-xs text-danger">{err}</span>}
    </div>
  );
}

export function ColumnsTable({ sourceId, rows }: { sourceId: string; rows: ColumnRow[] }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "issues" | "personal" | "licence" | "unmapped">("all");
  const shown = useMemo(
    () =>
      rows.filter((r) => {
        if (q && !r.header.toLowerCase().includes(q.toLowerCase()) && !(r.targetLabel ?? "").toLowerCase().includes(q.toLowerCase())) return false;
        if (only === "issues") return r.damaged > 0 || r.issues > 0;
        if (only === "personal") return r.privacy !== "none";
        if (only === "licence") return r.licence !== "permitted";
        if (only === "unmapped") return r.action !== "map";
        return true;
      }),
    [rows, q, only],
  );
  const columns: Column<ColumnRow>[] = [
    { key: "header", header: "Source column", sortValue: (r) => r.header, render: (r) => <span className="font-medium">{r.header}</span> },
    {
      key: "target",
      header: "Mapping",
      sortValue: (r) => r.targetLabel ?? `~${ACTION[r.action]}`,
      render: (r) => (r.targetLabel ? r.targetLabel : <span className="text-muted">{ACTION[r.action] ?? r.action}</span>),
    },
    { key: "type", header: "Type", sortValue: (r) => r.inferred, render: (r) => r.inferred },
    { key: "filled", header: "Filled", align: "right", sortValue: (r) => r.filledPct, render: (r) => <span title={`${r.filled} values`}>{r.filledPct}%</span> },
    { key: "distinct", header: "Distinct", align: "right", sortValue: (r) => Number(r.distinct.replace(/\D/g, "")), render: (r) => r.distinct },
    {
      key: "damaged",
      header: "Problems",
      sortValue: (r) => r.damaged + r.issues,
      render: (r) =>
        r.damaged ? (
          <StatusBadge tone="error">{r.damaged} damaged by Excel</StatusBadge>
        ) : r.issues ? (
          <StatusBadge tone="warn">{r.issues} formatting</StatusBadge>
        ) : (
          <span className="text-muted">None</span>
        ),
    },
    {
      key: "class",
      header: "Privacy · licence",
      render: (r) => (
        <div>
          <ClassEditor sourceId={sourceId} row={r} />
          {r.note && <div className="mt-1 text-xs text-muted">{r.note}</div>}
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Search columns</span>
          <Input value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Show</span>
          <Select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} className="w-56">
            <option value="all">All columns ({rows.length})</option>
            <option value="issues">With problems</option>
            <option value="personal">Possibly personal</option>
            <option value="licence">Licence not permitted</option>
            <option value="unmapped">Not mapped to a field</option>
          </Select>
        </label>
        <span className="pb-2 text-sm text-muted">{shown.length} shown</span>
      </div>
      <Notice tone="info">Classes marked &quot;Confirm&quot; are suggestions from the column name. Confirming records your decision for this source and is audit-logged.</Notice>
      <DataTable columnsKey="source-columns" caption="Source columns" columns={columns} rows={shown} rowKey={(r) => r.header} empty={{ title: "No columns match" }} />
    </div>
  );
}
