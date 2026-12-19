"use client";

// Admin → Credit management → Credit packs (C-86). Edit details, availability and best value; change a
// price (new version). Every change needs a reason; the server validates and audits it.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, DataTable, Dialog, Field, Input, Notice, Select, StatusBadge } from "@/components/ui";
import type { Pack } from "@/lib/billing/packs";

const aed = (minor: number) => `AED ${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
type Mode = { kind: "create" } | { kind: "edit"; pack: Pack } | { kind: "price"; pack: Pack };

export function PacksAdmin({ packs }: { packs: Pack[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode | null>(null);
  const [f, setF] = useState({ name: "", credits: "", catalog: "main", price: "", bestValue: false, active: true, sort: "", reason: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = (m: Mode) => {
    setErr(null);
    const p = m.kind === "create" ? null : m.pack;
    setF({ name: p?.name ?? "", credits: p ? String(p.credits) : "", catalog: p?.catalog ?? "main", price: p?.price ? String(p.price.amountMinor / 100) : "", bestValue: p?.bestValue ?? false, active: p?.active ?? true, sort: p ? String(p.sort) : "", reason: "" });
    setMode(m);
  };
  const save = async () => {
    if (!mode) return;
    setBusy(true);
    setErr(null);
    const amountMinor = Math.round(Number(f.price) * 100);
    const body =
      mode.kind === "price"
        ? { op: "price", id: mode.pack.id, amountMinor, reason: f.reason }
        : mode.kind === "create"
          ? { op: "create", name: f.name, credits: Number(f.credits), catalog: f.catalog, amountMinor, bestValue: f.bestValue, active: f.active, sort: f.sort ? Number(f.sort) : undefined, reason: f.reason }
          : { op: "update", id: mode.pack.id, name: f.name, credits: Number(f.credits), catalog: f.catalog, bestValue: f.bestValue, active: f.active, sort: Number(f.sort), reason: f.reason };
    const res = await fetch("/api/admin/billing/packs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "That didn't work. Try again.");
    setMode(null);
    router.refresh();
  };
  const table = (catalog: "main" | "topup") => (
    <DataTable<Pack>
      caption={catalog === "main" ? "Main packages" : "Top-up packages"}
      rows={packs.filter((p) => p.catalog === catalog)}
      rowKey={(p) => p.id}
      empty={{ title: "No packs" }}
      columns={[
        { key: "name", header: "Pack", render: (p) => <span className="font-medium">{p.name}{p.bestValue && <span className="ms-2"><StatusBadge tone="ok">Best value</StatusBadge></span>}</span> },
        { key: "credits", header: "Credits", align: "right", render: (p) => p.credits.toLocaleString("en-US") },
        { key: "price", header: "Price", align: "right", render: (p) => (p.price ? <span className="whitespace-nowrap">{aed(p.price.amountMinor)} <span className="text-xs text-muted">v{p.price.version}</span></span> : "—") },
        { key: "per", header: "Per credit", align: "right", render: (p) => (p.price ? `AED ${(p.price.amountMinor / 100 / p.credits).toFixed(3)}` : "—") },
        { key: "active", header: "Availability", render: (p) => (p.active ? <StatusBadge tone="ok">On sale</StatusBadge> : <StatusBadge tone="neutral">Hidden</StatusBadge>) },
        {
          key: "actions",
          header: "",
          align: "right",
          render: (p) => (
            <span className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => open({ kind: "edit", pack: p })} aria-label={`Change ${p.name}`}>
                Change
              </Button>
              <Button size="sm" variant="secondary" onClick={() => open({ kind: "price", pack: p })} aria-label={`Change price of ${p.name}`}>
                Price
              </Button>
            </span>
          ),
        },
      ]}
    />
  );
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => open({ kind: "create" })}>New pack</Button>
      </div>
      <section aria-labelledby="main-h" className="space-y-2">
        <h2 id="main-h" className="font-semibold">Main packages</h2>
        {table("main")}
      </section>
      <section aria-labelledby="topup-h" className="space-y-2">
        <h2 id="topup-h" className="font-semibold">Top-ups</h2>
        {table("topup")}
      </section>
      <Dialog
        open={mode !== null}
        title={mode?.kind === "create" ? "New credit pack" : mode?.kind === "price" ? `Price of ${mode.pack.name}` : `Change ${mode?.kind === "edit" ? mode.pack.name : ""}`}
        onClose={() => setMode(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMode(null)}>
              Cancel
            </Button>
            <Button busy={busy} onClick={() => void save()}>
              {mode?.kind === "price" ? "Save new price" : "Save"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {mode?.kind !== "price" && (
            <>
              <Field label="Name">
                <Input value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Credits">
                  <Input inputMode="numeric" value={f.credits} onChange={(e) => setF({ ...f, credits: e.target.value })} />
                </Field>
                <Field label="Group">
                  <Select value={f.catalog} onChange={(e) => setF({ ...f, catalog: e.target.value })}>
                    <option value="main">Main package</option>
                    <option value="topup">Top-up</option>
                  </Select>
                </Field>
              </div>
              <Field label="Order (lower shows first)">
                <Input inputMode="numeric" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} />
              </Field>
              <Choice label="On sale" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
              <Choice label="Best value (one per group)" checked={f.bestValue} onChange={(e) => setF({ ...f, bestValue: e.target.checked })} />
            </>
          )}
          {mode?.kind !== "edit" && (
            <Field label="Price in AED (test mode)">
              <Input inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
            </Field>
          )}
          <Field label="Reason">
            <Input value={f.reason} maxLength={300} onChange={(e) => setF({ ...f, reason: e.target.value })} />
          </Field>
          {err && <Notice tone="error">{err}</Notice>}
        </div>
      </Dialog>
    </div>
  );
}
