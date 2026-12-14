"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input } from "@/components/ui";
import { adminPost } from "./api";

type Option = { value: string; label: string };

/** Admin correction of one field. The correction wins over every source and survives re-normalising. */
export function CorrectField({ id, version, fields, places }: { id: string; version: number; fields: { key: string; label: string; current: string | null }[]; places: Option[] }) {
  const router = useRouter();
  const [field, setField] = useState(fields[0].key);
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const control =
    field === "business_status" ? (
      <select value={value} onChange={(e) => setValue(e.target.value)} className="h-9 w-full rounded border border-line-strong bg-white px-2">
        <option value="">Choose…</option>
        {["operational", "temporarily_closed", "permanently_closed", "unknown"].map((s) => (
          <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
        ))}
      </select>
    ) : field === "place_id" ? (
      <select value={value} onChange={(e) => setValue(e.target.value)} className="h-9 w-full rounded border border-line-strong bg-white px-2">
        <option value="">No place</option>
        {places.map((p) => (
          <option key={p.value} value={p.value}>{p.label}</option>
        ))}
      </select>
    ) : (
      <Input value={value} onChange={(e) => setValue(e.target.value)} maxLength={300} />
    );
  return (
    <form
      className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr_1fr_auto] sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const r = await adminPost("/api/admin/datamgmt", { action: "record.correct", id, field, value, reason, version });
        setBusy(false);
        if (!r.ok) return setErr(r.error);
        setValue("");
        setReason("");
        router.refresh();
      }}
    >
      <label>
        <span className="mb-1 block text-xs text-muted">Field</span>
        <select value={field} onChange={(e) => { setField(e.target.value); setValue(""); }} className="h-9 w-full rounded border border-line-strong bg-white px-2">
          {fields.map((f) => (
            <option key={f.key} value={f.key}>{f.label}</option>
          ))}
        </select>
      </label>
      <label>
        <span className="mb-1 block text-xs text-muted">Correct value</span>
        {control}
      </label>
      <label>
        <span className="mb-1 block text-xs text-muted">Reason (required)</span>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </label>
      <Button type="submit" size="sm" disabled={busy || reason.trim().length < 3}>{busy ? "Saving…" : "Save correction"}</Button>
      {err && <p className="text-danger sm:col-span-4">{err}</p>}
    </form>
  );
}
