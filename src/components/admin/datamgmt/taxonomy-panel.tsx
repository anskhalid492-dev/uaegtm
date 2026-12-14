"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, DataTable, Field, Input, Notice, Panel, Select, StatusBadge, type Column } from "@/components/ui";
import { adminPost } from "./api";

export type NodeRow = { id: string; parentId: string | null; kind: "industry" | "category"; nameEn: string; status: "active" | "inactive" | "merged"; mergedInto: string | null; sortOrder: number; version: number; mappings: number; path: string; depth: number };
export type AliasRow = { id: string; nodeId: string; alias: string };
export type MappingRow = { id: string; term: string; action: "map" | "ignore"; target: string | null; updated: string };

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  async function run(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    const r = await adminPost("/api/admin/reference", body);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: r.error }), false;
    setMsg({ tone: "success", text: ok });
    router.refresh();
    return true;
  }
  return { busy, msg, run };
}

function NodeDetails({ node, aliases }: { node: NodeRow; aliases: AliasRow[] }) {
  const { busy, msg, run } = useAction();
  const [alias, setAlias] = useState("");
  const [history, setHistory] = useState<Array<{ version: number; action: string; nameEn: string; status: string; at: string; by: string }> | null>(null);
  return (
    <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
      <div className="space-y-2 text-sm">
        <h3 className="font-medium">Aliases</h3>
        <ul className="flex flex-wrap gap-1.5">
          {aliases.map((a) => (
            <li key={a.id} className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5">
              {a.alias}
              <button type="button" aria-label={`Remove alias ${a.alias}`} className="text-muted hover:text-danger" disabled={busy} onClick={() => run({ action: "node.alias.remove", id: a.id }, "Alias removed.")}>×</button>
            </li>
          ))}
          {aliases.length === 0 && <li className="text-muted">No aliases</li>}
        </ul>
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run({ action: "node.alias.add", id: node.id, alias }, "Alias added.")) setAlias(""); }}>
          <Input aria-label={`New alias for ${node.nameEn}`} value={alias} onChange={(e) => setAlias(e.target.value)} className="h-8 w-56" />
          <Button size="sm" variant="secondary" type="submit" disabled={busy || !alias.trim()}>Add alias</Button>
        </form>
        {msg && <p className={msg.tone === "error" ? "text-xs text-danger" : "text-xs text-muted"}>{msg.text}</p>}
      </div>
      <div className="space-y-2 text-sm">
        <h3 className="font-medium">Version history</h3>
        {history ? (
          <ol className="max-h-56 space-y-1 overflow-y-auto">
            {history.map((h) => (
              <li key={`${h.version}-${h.at}`} className="text-xs"><span className="font-medium">v{h.version}</span> {h.action}: {h.nameEn} ({h.status}) · <span className="text-muted">{h.at.slice(0, 16).replace("T", " ")} UTC · {h.by}</span></li>
            ))}
          </ol>
        ) : (
          <Button size="sm" variant="quiet" onClick={async () => { const r = await adminPost<{ history: typeof history }>("/api/admin/reference", { action: "node.history", id: node.id }); if (r.ok) setHistory(r.data.history); }}>Show history</Button>
        )}
      </div>
    </div>
  );
}

function NodeEditor({ nodes, editing, onDone }: { nodes: NodeRow[]; editing: NodeRow | null; onDone: () => void }) {
  const { busy, msg, run } = useAction();
  const [name, setName] = useState(editing?.nameEn ?? "");
  const [parent, setParent] = useState(editing?.parentId ?? "");
  const [sort, setSort] = useState(String(editing?.sortOrder ?? 0));
  const parents = nodes.filter((n) => n.status === "active" && n.id !== editing?.id);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run({ action: "node.save", node: { id: editing?.id, version: editing?.version, parentId: parent || null, nameEn: name, sortOrder: Number(sort) || 0 } }, editing ? "Saved." : "Added.");
    if (ok && !editing) setName("");
    if (ok && editing) onDone();
  }
  const isIndustry = editing ? editing.kind === "industry" : !parent;
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <Field label={editing ? `Rename ${editing.kind}` : "Name"} className="min-w-60 flex-1">
        <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
      </Field>
      <Field label="Parent" hint={isIndustry ? "None = a top-level industry" : undefined} className="w-72">
        <Select value={parent} onChange={(e) => setParent(e.target.value)} disabled={editing?.kind === "industry"}>
          <option value="">{editing?.kind === "category" ? "Choose a parent" : "None (industry)"}</option>
          {parents.map((p) => (
            <option key={p.id} value={p.id}>{p.path}</option>
          ))}
        </Select>
      </Field>
      <Field label="Order" className="w-24">
        <Input type="number" value={sort} onChange={(e) => setSort(e.target.value)} />
      </Field>
      <Button type="submit" disabled={busy || !name.trim()}>{editing ? "Save" : parent ? "Add category" : "Add industry"}</Button>
      {editing && (
        <Button type="button" variant="quiet" onClick={onDone}>Cancel</Button>
      )}
      {msg && <div className="w-full"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    </form>
  );
}

export function TaxonomyPanel({ nodes, mappings, aliases }: { nodes: NodeRow[]; mappings: MappingRow[]; aliases: AliasRow[] }) {
  const { busy, msg, run } = useAction();
  const [editing, setEditing] = useState<NodeRow | null>(null);
  const [merging, setMerging] = useState<{ from: NodeRow; into: string } | null>(null);
  const [showMerged, setShowMerged] = useState(false);
  const [term, setTerm] = useState("");
  const [target, setTarget] = useState("");
  const [q, setQ] = useState("");
  const active = nodes.filter((n) => n.status === "active");
  const shown = nodes.filter((n) => showMerged || n.status !== "merged");
  const mShown = useMemo(() => mappings.filter((m) => !q || m.term.toLowerCase().includes(q.toLowerCase()) || (m.target ?? "").toLowerCase().includes(q.toLowerCase())), [mappings, q]);

  const nodeCols: Column<NodeRow>[] = [
    { key: "name", header: "Industry / category", render: (n) => <span style={{ paddingInlineStart: `${n.depth * 1.25}rem` }} className={n.kind === "industry" ? "font-semibold" : ""}>{n.nameEn}</span> },
    { key: "kind", header: "Type", render: (n) => (n.kind === "industry" ? "Industry" : "Category") },
    { key: "status", header: "Status", render: (n) => <StatusBadge tone={n.status === "active" ? "ok" : "neutral"}>{n.status === "merged" ? `Merged into ${nodes.find((x) => x.id === n.mergedInto)?.nameEn ?? "?"}` : n.status === "active" ? "Active" : "Inactive"}</StatusBadge> },
    { key: "maps", header: "Source terms", align: "right", render: (n) => n.mappings },
    {
      key: "act",
      header: "",
      render: (n) =>
        n.status === "merged" ? null : (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="quiet" onClick={() => setEditing(n)}>Edit</Button>
            <Button size="sm" variant="quiet" disabled={busy} onClick={() => run({ action: "node.status", id: n.id, status: n.status === "active" ? "inactive" : "active" }, n.status === "active" ? "Deactivated." : "Reactivated.")}>{n.status === "active" ? "Deactivate" : "Reactivate"}</Button>
            {n.status === "active" && <Button size="sm" variant="quiet" onClick={() => setMerging({ from: n, into: "" })}>Merge…</Button>}
          </div>
        ),
    },
  ];
  const mapCols: Column<MappingRow>[] = [
    { key: "term", header: "Source term", sortValue: (m) => m.term, render: (m) => <span className="font-medium">{m.term}</span> },
    { key: "target", header: "Maps to", sortValue: (m) => m.target ?? "~", render: (m) => (m.action === "ignore" ? <StatusBadge tone="neutral">Ignored</StatusBadge> : m.target) },
    { key: "upd", header: "Last change", render: (m) => <span className="text-xs text-muted">{m.updated}</span> },
    { key: "act", header: "", render: (m) => <div className="text-end"><Button size="sm" variant="quiet" disabled={busy} onClick={() => run({ action: "mapping.delete", id: m.id }, "Mapping removed.")}>Remove</Button></div> },
  ];

  return (
    <div className="space-y-6">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Panel title={editing ? `Edit ${editing.nameEn}` : "Add an industry or category"} description="Industries sit at the top; categories sit under an industry or another category, to any depth.">
        <NodeEditor key={editing?.id ?? "new"} nodes={nodes} editing={editing} onDone={() => setEditing(null)} />
        {editing && <NodeDetails key={`d-${editing.id}`} node={editing} aliases={aliases.filter((a) => a.nodeId === editing.id)} />}
      </Panel>
      {merging && (
        <Panel title={`Merge ${merging.from.nameEn}`} description="Its source terms and subcategories move to the item you choose; it stays listed as merged.">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Merge into" className="w-80">
              <Select value={merging.into} onChange={(e) => setMerging({ ...merging, into: e.target.value })}>
                <option value="">Choose…</option>
                {active.filter((n) => n.id !== merging.from.id && n.kind === merging.from.kind).map((n) => (
                  <option key={n.id} value={n.id}>{n.path}</option>
                ))}
              </Select>
            </Field>
            <Button variant="danger" disabled={!merging.into || busy} onClick={async () => (await run({ action: "node.merge", id: merging.from.id, into: merging.into }, "Merged.")) && setMerging(null)}>Merge</Button>
            <Button variant="quiet" onClick={() => setMerging(null)}>Cancel</Button>
          </div>
        </Panel>
      )}
      <Panel title="Taxonomy" actions={<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showMerged} onChange={(e) => setShowMerged(e.target.checked)} className="accent-brand-green" />Show merged</label>}>
        <DataTable caption="Industries and categories" columns={nodeCols} rows={shown} rowKey={(n) => n.id} empty={{ title: "No industries yet" }} />
      </Panel>
      <Panel title="Source category terms" description="How category words used by data sources map to UAEGTM categories. Unknown terms show up in the review queue.">
        <form
          className="mb-4 flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ action: "mapping.set", term, nodeId: target === "__ignore" ? null : target }, "Term saved.")) setTerm("");
          }}
        >
          <Field label="Source term" className="w-64"><Input value={term} onChange={(e) => setTerm(e.target.value)} required /></Field>
          <Field label="Maps to" className="w-80">
            <Select value={target} onChange={(e) => setTarget(e.target.value)} required>
              <option value="">Choose…</option>
              <option value="__ignore">Ignore this term</option>
              {active.filter((n) => n.kind === "category").map((n) => (
                <option key={n.id} value={n.id}>{n.path}</option>
              ))}
            </Select>
          </Field>
          <Button type="submit" disabled={busy || !term.trim() || !target}>Save term</Button>
          <Field label="Search terms" className="ms-auto w-56"><Input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        </form>
        <DataTable caption="Source category terms" columns={mapCols} rows={mShown} rowKey={(m) => m.id} empty={{ title: "No terms" }} />
      </Panel>
    </div>
  );
}
