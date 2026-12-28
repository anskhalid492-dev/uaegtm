"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, DataTable, Field, Input, Notice, Panel, Select, StatusBadge, type Column } from "@/components/ui";
import { parseCsv } from "@/lib/imports/csv-stream";
import { adminPost } from "./api";

export type PlaceRow = { id: string; emirateCode: string; emirate: string; parentId: string | null; parentName: string | null; kind: string; kindLabel: string; nameEn: string; nameAr: string | null; externalCode: string | null; lat: number | null; lng: number | null; sourceName: string | null; status: "active" | "inactive"; version: number; aliases: Array<{ id: string; alias: string; origin: string }> };
type Opt = { code: string; name: string };
const KINDS = [["city", "City"], ["municipality", "Municipality"], ["district", "District"], ["community", "Community"], ["area", "Area"], ["neighbourhood", "Neighbourhood"], ["free_zone", "Free zone"], ["industrial_area", "Industrial area"]] as const;

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  async function run(body: Record<string, unknown>, ok: (d: Record<string, unknown>) => string) {
    setBusy(true);
    setMsg(null);
    const r = await adminPost("/api/admin/reference", body);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: r.error }), false;
    setMsg({ tone: "success", text: ok(r.data) });
    router.refresh();
    return true;
  }
  return { busy, msg, run };
}

function PlaceForm({ emirates, places, editing, onDone }: { emirates: Opt[]; places: PlaceRow[]; editing: PlaceRow | null; onDone: () => void }) {
  const { busy, msg, run } = useAction();
  const [f, setF] = useState({ emirateCode: editing?.emirateCode ?? "AE-DU", kind: editing?.kind ?? "area", nameEn: editing?.nameEn ?? "", nameAr: editing?.nameAr ?? "", parentId: editing?.parentId ?? "", externalCode: editing?.externalCode ?? "", lat: editing?.lat?.toString() ?? "", lng: editing?.lng?.toString() ?? "" });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const parents = places.filter((p) => p.emirateCode === f.emirateCode && p.id !== editing?.id && p.status === "active");
  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run({ action: "place.save", place: { ...f, id: editing?.id, version: editing?.version, parentId: f.parentId || null } }, () => (editing ? "Place saved." : "Place added."));
        if (ok && editing) onDone();
        else if (ok) setF((p) => ({ ...p, nameEn: "", nameAr: "", externalCode: "", lat: "", lng: "" }));
      }}
    >
      <Field label="Emirate"><Select value={f.emirateCode} onChange={(e) => set("emirateCode", e.target.value)}>{emirates.map((e) => <option key={e.code} value={e.code}>{e.name}</option>)}</Select></Field>
      <Field label="Type"><Select value={f.kind} onChange={(e) => set("kind", e.target.value)}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      <Field label="English name"><Input value={f.nameEn} onChange={(e) => set("nameEn", e.target.value)} required maxLength={200} /></Field>
      <Field label="Arabic name" optional><Input dir="rtl" lang="ar" value={f.nameAr} onChange={(e) => set("nameAr", e.target.value)} maxLength={200} /></Field>
      <Field label="Inside" optional><Select value={f.parentId} onChange={(e) => set("parentId", e.target.value)}><option value="">Directly in the emirate</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.nameEn} ({p.kindLabel})</option>)}</Select></Field>
      <Field label="Official code" optional hint="e.g. the authority's community number"><Input value={f.externalCode} onChange={(e) => set("externalCode", e.target.value)} maxLength={60} /></Field>
      <Field label="Latitude" optional hint="Only from a source"><Input inputMode="decimal" value={f.lat} onChange={(e) => set("lat", e.target.value)} /></Field>
      <Field label="Longitude" optional><Input inputMode="decimal" value={f.lng} onChange={(e) => set("lng", e.target.value)} /></Field>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
        <Button type="submit" disabled={busy || !f.nameEn.trim()}>{editing ? "Save place" : "Add place"}</Button>
        {editing && <Button type="button" variant="quiet" onClick={onDone}>Cancel</Button>}
      </div>
      {msg && <div className="sm:col-span-2 lg:col-span-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    </form>
  );
}

function ImportForm({ emirates }: { emirates: Opt[] }) {
  const { busy, msg, run } = useAction();
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [cols, setCols] = useState({ en: "", ar: "", code: "", lat: "", lng: "", parentEn: "", parentAr: "" });
  const [meta, setMeta] = useState({ name: "", publisher: "", url: "", licence: "", retrievedOn: "", emirateCode: "AE-DU", kind: "community", parentKind: "municipality" });
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const headers = rows?.[0] ?? [];
  /** CSV, GeoJSON (features[].properties) or ArcGIS JSON (features[].attributes) → header row + rows. */
  function tabular(text: string, name: string): string[][] {
    const t = text.replace(/^\uFEFF/, "");
    if (/\.(geo)?json$/i.test(name) || t.trimStart().startsWith("{")) {
      const j = JSON.parse(t) as { features?: Array<{ properties?: Record<string, unknown>; attributes?: Record<string, unknown> }> };
      const feats = (j.features ?? []).map((f) => f.properties ?? f.attributes ?? {});
      const keys = [...new Set(feats.flatMap((f) => Object.keys(f)))];
      return [keys, ...feats.map((f) => keys.map((k) => (f[k] === null || f[k] === undefined ? "" : String(f[k]))))];
    }
    return parseCsv(t).rows;
  }
  async function load(file: File) {
    setLoadErr(null);
    let all: string[][];
    try {
      all = tabular(await file.text(), file.name).filter((r) => r.some((c) => c.trim()));
    } catch {
      setRows(null);
      return setLoadErr("That file couldn't be read. Upload a CSV, GeoJSON or ArcGIS JSON file.");
    }
    setRows(all);
    setFileName(file.name);
    const h = all[0] ?? [];
    const find = (re: RegExp) => String(h.findIndex((x) => re.test(x)));
    setCols({
      en: find(/^(cname_e|english_name|name_en)$|name.*(en|english)$|^name$/i),
      ar: find(/^(cname_a|arabic_name|name_ar)$|name.*(ar|arabic)$/i),
      code: find(/^(comm_num|area_id|municipality_number|code)$|code$|number$/i),
      lat: find(/^lat/i),
      lng: find(/^(lng|lon)/i),
      parentEn: find(/^mun_name_en$|municipality.*(en|english)$/i),
      parentAr: find(/^mun_name_ar$|municipality.*(ar|arabic)$/i),
    });
  }
  const pick = (r: string[], i: string) => (i !== "" && i !== "-1" ? (r[Number(i)] ?? "") : "");
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Upload an official list as CSV, GeoJSON or ArcGIS JSON (e.g. Dubai&apos;s community list from Dubai Pulse, or Abu Dhabi&apos;s districts from the AD-SDI open data service). Record where it came from and its licence; re-importing a newer version updates places instead of duplicating them. Parents named in the file (e.g. a municipality column) are linked, and created if they don&apos;t exist yet.</p>
      {loadErr && <Notice tone="error">{loadErr}</Notice>}
      <input type="file" accept=".csv,text/csv,.json,.geojson,application/json" aria-label="Reference list file" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} className="text-sm" />
      {rows && (
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const withParent = cols.parentEn !== "" && cols.parentEn !== "-1";
            const data = rows.slice(1).map((r) => ({ nameEn: pick(r, cols.en), nameAr: pick(r, cols.ar), code: pick(r, cols.code), lat: pick(r, cols.lat), lng: pick(r, cols.lng), parentEn: pick(r, cols.parentEn), parentAr: pick(r, cols.parentAr) }));
            const ok = await run(
              { action: "places.import", import: { source: meta, emirateCode: meta.emirateCode, kind: meta.kind, parentKind: withParent ? meta.parentKind : undefined, rows: data } },
              (d) => {
                const dups = (d.possibleDuplicates as string[]) ?? [];
                return `Imported ${fileName}: ${d.created} added, ${d.updated} updated, ${d.parentsCreated} parent places added, ${(d.skipped as unknown[]).length} skipped.${dups.length ? ` Check possible duplicates of other place types: ${dups.slice(0, 10).join("; ")}${dups.length > 10 ? "…" : ""}` : ""}`;
              },
            );
            if (ok) setRows(null);
          }}
        >
          <p className="text-sm sm:col-span-2 lg:col-span-4">{fileName}: {rows.length - 1} rows, {headers.length} columns.</p>
          {(["en", "ar", "code", "lat", "lng", "parentEn", "parentAr"] as const).map((k) => (
            <Field key={k} label={{ en: "English name column", ar: "Arabic name column", code: "Code column", lat: "Latitude column", lng: "Longitude column", parentEn: "Parent name column (English)", parentAr: "Parent name column (Arabic)" }[k]} optional={k !== "en"}>
              <Select value={cols[k]} onChange={(e) => setCols((p) => ({ ...p, [k]: e.target.value }))} required={k === "en"}>
                <option value="-1">{k === "en" ? "Choose…" : "None"}</option>
                {headers.map((h, i) => <option key={i} value={String(i)}>{h}</option>)}
              </Select>
            </Field>
          ))}
          <Field label="Emirate of these places"><Select value={meta.emirateCode} onChange={(e) => setMeta({ ...meta, emirateCode: e.target.value })}>{emirates.map((e) => <option key={e.code} value={e.code}>{e.name}</option>)}</Select></Field>
          <Field label="Type of these places"><Select value={meta.kind} onChange={(e) => setMeta({ ...meta, kind: e.target.value })}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Type of the parent places" optional hint="Used when a parent column is chosen"><Select value={meta.parentKind} onChange={(e) => setMeta({ ...meta, parentKind: e.target.value })}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Source name"><Input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} required placeholder="e.g. Dubai Municipality communities" /></Field>
          <Field label="Publisher" optional><Input value={meta.publisher} onChange={(e) => setMeta({ ...meta, publisher: e.target.value })} /></Field>
          <Field label="Source URL" optional><Input value={meta.url} onChange={(e) => setMeta({ ...meta, url: e.target.value })} /></Field>
          <Field label="Licence / terms of use"><Input value={meta.licence} onChange={(e) => setMeta({ ...meta, licence: e.target.value })} required placeholder="e.g. Dubai Pulse open data, attribution required" /></Field>
          <Field label="Retrieved on" optional><Input type="date" value={meta.retrievedOn} onChange={(e) => setMeta({ ...meta, retrievedOn: e.target.value })} /></Field>
          <div className="flex items-end"><Button type="submit" disabled={busy || cols.en === "" || cols.en === "-1" || !meta.name || !meta.licence}>Import places</Button></div>
        </form>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}

function Aliases({ place }: { place: PlaceRow }) {
  const { busy, msg, run } = useAction();
  const [alias, setAlias] = useState("");
  return (
    <div className="space-y-2 text-sm">
      <ul className="flex flex-wrap gap-1.5">
        {place.aliases.map((a) => (
          <li key={a.id} className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5" dir="auto">
            {a.alias}
            <span className="text-xs text-muted">({a.origin})</span>
            <button type="button" aria-label={`Remove alias ${a.alias}`} className="text-muted hover:text-danger" disabled={busy} onClick={() => run({ action: "alias.remove", id: a.id }, () => "Alias removed.")}>×</button>
          </li>
        ))}
        {place.aliases.length === 0 && <li className="text-muted">No aliases</li>}
      </ul>
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run({ action: "alias.add", id: place.id, alias }, () => "Alias added.")) setAlias(""); }}>
        <Input aria-label={`New alias for ${place.nameEn}`} value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Other spelling or Arabic name" className="h-8 w-64" dir="auto" />
        <Button size="sm" variant="secondary" type="submit" disabled={busy || !alias.trim()}>Add alias</Button>
      </form>
      {msg && <p className={msg.tone === "error" ? "text-xs text-danger" : "text-xs text-muted"}>{msg.text}</p>}
    </div>
  );
}

export function GeographyPanel({ emirates, places, sources }: { emirates: Opt[]; places: PlaceRow[]; sources: Array<{ id: string; name: string; licence: string; url: string | null; retrievedOn: string | null }> }) {
  const { busy, msg, run } = useAction();
  const [editing, setEditing] = useState<PlaceRow | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState({ emirate: "", kind: "", q: "" });
  const shown = useMemo(() => places.filter((p) => (!filter.emirate || p.emirateCode === filter.emirate) && (!filter.kind || p.kind === filter.kind) && (!filter.q || `${p.nameEn} ${p.nameAr ?? ""} ${p.aliases.map((a) => a.alias).join(" ")}`.toLowerCase().includes(filter.q.toLowerCase()))), [places, filter]);
  const columns: Column<PlaceRow>[] = [
    { key: "name", header: "Place", sortValue: (p) => p.nameEn, render: (p) => (<div><div className="font-medium">{p.nameEn}</div>{p.nameAr && <div lang="ar" dir="rtl" className="text-muted">{p.nameAr}</div>}</div>) },
    { key: "kind", header: "Type", sortValue: (p) => p.kindLabel, render: (p) => p.kindLabel },
    { key: "emirate", header: "Emirate", sortValue: (p) => p.emirate, render: (p) => p.emirate },
    { key: "parent", header: "Inside", render: (p) => p.parentName ?? <span className="text-muted">—</span> },
    { key: "aliases", header: "Aliases", align: "right", sortValue: (p) => p.aliases.length, render: (p) => <Button size="sm" variant="quiet" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>{p.aliases.length}</Button> },
    { key: "coords", header: "Coordinates", render: (p) => (p.lat !== null ? `${p.lat.toFixed(4)}, ${p.lng!.toFixed(4)}` : <span className="text-muted">—</span>) },
    { key: "source", header: "Source", render: (p) => p.sourceName ?? <span className="text-muted">Admin</span> },
    { key: "status", header: "Status", render: (p) => <StatusBadge tone={p.status === "active" ? "ok" : "neutral"}>{p.status === "active" ? "Active" : "Inactive"}</StatusBadge> },
    {
      key: "act",
      header: "",
      render: (p) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="quiet" onClick={() => setEditing(p)}>Edit</Button>
          <Button size="sm" variant="quiet" disabled={busy} onClick={() => run({ action: "place.status", id: p.id, status: p.status === "active" ? "inactive" : "active" }, () => "Saved.")}>{p.status === "active" ? "Deactivate" : "Reactivate"}</Button>
        </div>
      ),
    },
  ];
  const openPlace = places.find((p) => p.id === open);
  return (
    <div className="space-y-6">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Panel title={editing ? `Edit ${editing.nameEn}` : "Add a place"} description="Cities, districts, areas, neighbourhoods and free zones. Add only places you can source; record official codes and coordinates only when a source provides them.">
        <PlaceForm key={editing?.id ?? "new"} emirates={emirates} places={places} editing={editing} onDone={() => setEditing(null)} />
      </Panel>
      <Panel title={`Places (${places.length})`}>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <Field label="Emirate" className="w-48"><Select value={filter.emirate} onChange={(e) => setFilter({ ...filter, emirate: e.target.value })}><option value="">All emirates</option>{emirates.map((e) => <option key={e.code} value={e.code}>{e.name}</option>)}</Select></Field>
          <Field label="Type" className="w-44"><Select value={filter.kind} onChange={(e) => setFilter({ ...filter, kind: e.target.value })}><option value="">All types</option>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Search names and aliases" className="w-64"><Input value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} /></Field>
          <span className="pb-2 text-sm text-muted">{shown.length} shown</span>
        </div>
        <DataTable columnsKey="places" caption="Places" columns={columns} rows={shown} rowKey={(p) => p.id} empty={{ title: "No places yet", body: "Import an official list below, or add places one by one. Until then, imported area values go to the review queue." }} />
        {openPlace && (
          <div className="mt-4 rounded border border-line p-3">
            <h3 className="mb-2 text-sm font-medium">Aliases of {openPlace.nameEn}</h3>
            <Aliases place={openPlace} />
          </div>
        )}
      </Panel>
      <Panel title="Import a reference list"><ImportForm emirates={emirates} /></Panel>
      <Panel title="Reference sources" description="Where imported places came from, with their licence.">
        <DataTable
          caption="Reference sources"
          rows={sources}
          rowKey={(s) => s.id}
          empty={{ title: "No reference lists imported yet" }}
          columns={[
            { key: "n", header: "Source", render: (s) => (s.url ? <a href={s.url} className="underline-offset-2 hover:underline" rel="noreferrer noopener" target="_blank">{s.name}</a> : s.name) },
            { key: "l", header: "Licence / terms", render: (s) => s.licence },
            { key: "r", header: "Retrieved", render: (s) => s.retrievedOn ?? "—" },
          ]}
        />
      </Panel>
    </div>
  );
}
