"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Product } from "@/lib/data-sources/model";
import { formatCount, formatUaeTime } from "@/lib/format";
import type { FileAnalysis, Issue } from "@/lib/imports/analyze";
import { analyzeCsv, api, ApiError } from "@/lib/imports/browser/client";
import { suggestMappings, type CatalogField } from "@/lib/imports/catalog";
import { applyTemplate, initialFileMapping, toTemplate, type ColumnMapping, type FileMapping, type JobMapping } from "@/lib/imports/mapping";
import type { MappingTemplate } from "@/lib/imports/workflow";
import { StatusBadge } from "../status-badge";
import { fileBlob } from "./analysis-panel";
import { buttonPrimary, buttonSecondary, localSamples, type WorkspaceFile } from "./shared";

const DELIMITERS: Record<string, string> = { ",": "Comma", ";": "Semicolon", "\t": "Tab", "|": "Pipe" };
const TYPE_LABELS: Record<string, string> = {
  integer: "Whole number",
  decimal: "Decimal",
  scientific: "Scientific notation",
  email: "Email",
  url: "URL",
  phone: "Phone",
  date: "Date",
  boolean: "Yes / no",
  text: "Text",
  mixed: "Mixed",
  empty: "Empty",
};

function IssueList({ issues, headers }: { issues: Issue[]; headers: string[] }) {
  if (issues.length === 0) return <p className="text-sm text-muted">No problems found.</p>;
  return (
    <ul className="space-y-2">
      {issues.map((i) => (
        <li key={i.code} className="flex gap-2 text-sm">
          <StatusBadge tone={i.severity === "error" ? "error" : i.severity === "warning" ? "warn" : "neutral"}>
            {i.severity === "error" ? "Problem" : i.severity === "warning" ? "Warning" : "Note"}
          </StatusBadge>
          <span>
            {i.message}
            {i.columns && i.columns.length > 0 && (
              <span className="text-muted">
                {" "}
                Columns: {i.columns.slice(0, 8).map((c) => headers[c] || `#${c + 1}`).join(", ")}
                {i.columns.length > 8 ? ` and ${i.columns.length - 8} more` : ""}.
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function AnalysisSummary({ a }: { a: FileAnalysis }) {
  const dataRows = a.rowCount - a.emptyRows;
  const facts: Array<[string, string]> = [
    ["Data rows", formatCount(dataRows)],
    ["Empty rows", formatCount(a.emptyRows)],
    ["Columns", formatCount(a.headers.length)],
    ["Delimiter", DELIMITERS[a.delimiter] ?? a.delimiter],
    ["Encoding", a.encoding === "utf-8-bom" ? "UTF-8 (with BOM)" : "UTF-8"],
    ["Rows with a different column count", formatCount(a.fieldCountMismatches)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
      {facts.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted">{k}</dt>
          <dd className="font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

type Decision = "accepted" | "rejected";

function FileMappingEditor({
  file,
  product,
  catalog,
  mapping,
  onChange,
  samples,
}: {
  file: WorkspaceFile & { analysis: FileAnalysis };
  product: Product;
  catalog: CatalogField[];
  mapping: FileMapping;
  onChange: (m: FileMapping) => void;
  samples: string[][] | undefined;
}) {
  const a = file.analysis;
  const dataRows = Math.max(1, a.rowCount - a.emptyRows);
  const suggestions = useMemo(() => suggestMappings(product, a.headers, a.columns.map((c) => c.filled)), [product, a.headers, a.columns]);
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const groups = useMemo(() => [...new Set(catalog.map((f) => f.group))], [catalog]);
  const used = new Map(mapping.columns.filter((c) => c.action === "map").map((c) => [c.action === "map" ? c.target : "", c.index]));

  const set = (index: number, value: string) => {
    const col = mapping.columns[index];
    let next: ColumnMapping;
    if (value === "__extra") next = { index, header: col.header, action: "extra" };
    else if (value === "__ignore") next = { index, header: col.header, action: "ignore" };
    else next = { index, header: col.header, action: "map", target: value };
    // A field can only take one column: the column that had it falls back to "extra".
    const columns = mapping.columns.map((c) =>
      c.index === index ? next : next.action === "map" && c.action === "map" && c.target === next.target ? { index: c.index, header: c.header, action: "extra" as const } : c,
    );
    onChange({ columns });
  };

  const counts = { map: 0, extra: 0, ignore: 0 };
  for (const c of mapping.columns) counts[c.action]++;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {counts.map} mapped to known fields · {counts.extra} kept as extra fields · {counts.ignore} ignored
      </p>
      <div className="overflow-x-auto rounded border border-line">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Column mapping for {file.name}</caption>
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-line-strong text-left text-xs text-muted">
              <th scope="col" className="px-3 py-2 font-medium">Column in file</th>
              <th scope="col" className="px-3 py-2 font-medium">Examples</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Filled</th>
              <th scope="col" className="px-3 py-2 font-medium">Looks like</th>
              <th scope="col" className="w-[22rem] px-3 py-2 font-medium">Import as</th>
            </tr>
          </thead>
          <tbody>
            {mapping.columns.map((c) => {
              const col = a.columns[c.index];
              const s = suggestions[c.index];
              const value = c.action === "map" ? c.target : c.action === "extra" ? "__extra" : "__ignore";
              const pending = s && !decisions[c.index] && c.action === "map" && c.target === s.target;
              const flagged = col.scientific > 0 || col.invalidChars > 0 || col.mojibake > 0;
              return (
                <tr key={c.index} className="border-b border-line align-top last:border-0">
                  <td className="px-3 py-2">
                    <span className="font-medium">{c.header || <span className="text-muted italic">(no header)</span>}</span>
                    {flagged && (
                      <span className="mt-1 block text-xs text-warn">
                        {col.scientific > 0 && `${col.scientific} value(s) in scientific notation. `}
                        {col.mojibake > 0 && `${col.mojibake} garbled value(s). `}
                        {col.invalidChars > 0 && `${col.invalidChars} value(s) with invalid characters.`}
                      </span>
                    )}
                  </td>
                  <td className="max-w-[16rem] px-3 py-2 text-xs text-muted">
                    {samples?.[c.index]?.length ? (
                      <ul className="space-y-0.5">
                        {samples[c.index].slice(0, 3).map((v, i) => (
                          <li key={i} className="truncate" title={v}>
                            {v}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{Math.round((col.filled / dataRows) * 100)}%</td>
                  <td className="px-3 py-2">{TYPE_LABELS[col.inferred] ?? col.inferred}</td>
                  <td className="space-y-1.5 px-3 py-2">
                    <select
                      aria-label={`Import "${c.header}" as`}
                      className="block w-full rounded border border-line-strong bg-white px-2 py-1.5 text-sm focus:border-brand-green focus:outline-none"
                      value={value}
                      onChange={(e) => {
                        setDecisions((d) => ({ ...d, [c.index]: "accepted" }));
                        set(c.index, e.target.value);
                      }}
                    >
                      <option value="__extra">Keep as extra field</option>
                      <option value="__ignore">Ignore this column</option>
                      {groups.map((g) => (
                        <optgroup key={g} label={g}>
                          {catalog
                            .filter((f) => f.group === g)
                            .map((f) => (
                              <option key={f.key} value={f.key}>
                                {f.label}
                                {used.has(f.key) && used.get(f.key) !== c.index ? " (in use)" : ""}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                    {pending && (
                      <div className="flex items-center gap-2 text-xs">
                        <StatusBadge tone={s.confidence === "high" ? "ok" : "warn"}>{s.confidence === "high" ? "Suggested" : "Possible match"}</StatusBadge>
                        <button type="button" className="font-medium text-brand-green hover:text-brand-green-hover" onClick={() => setDecisions((d) => ({ ...d, [c.index]: "accepted" }))}>
                          Accept
                        </button>
                        <button
                          type="button"
                          className="text-muted hover:text-ink"
                          onClick={() => {
                            setDecisions((d) => ({ ...d, [c.index]: "rejected" }));
                            set(c.index, "__extra");
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MappingPanel({
  jobId,
  sourceId,
  product,
  catalog,
  files,
  saved,
  templates,
  updatedAt,
  statusReason,
}: {
  jobId: string;
  sourceId: string;
  product: Product;
  catalog: CatalogField[];
  files: WorkspaceFile[];
  saved: JobMapping | null;
  templates: MappingTemplate[];
  updatedAt: string;
  statusReason: string | null;
}) {
  const analysed = files.filter((f): f is WorkspaceFile & { analysis: FileAnalysis } => f.status === "uploaded" && f.format === "csv" && f.analysis !== null);
  const [mappings, setMappings] = useState<Record<string, FileMapping>>(() =>
    Object.fromEntries(
      analysed.map((f) => {
        const prev = saved?.files[f.id];
        return [f.id, prev && prev.columns.length === f.analysis.headers.length ? prev : initialFileMapping(product, f.analysis.headers, f.analysis.columns.map((c) => c.filled))];
      }),
    ),
  );
  const [samples, setSamples] = useState<Record<string, string[][]>>(() =>
    Object.fromEntries(analysed.flatMap((f) => (localSamples.has(f.id) ? [[f.id, localSamples.get(f.id)!]] : []))),
  );
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string; details?: string[] }>({ kind: "idle" });
  const [templateId, setTemplateId] = useState("");
  const [templateNote, setTemplateNote] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [templateFile, setTemplateFile] = useState(analysed[0]?.id ?? "");
  const [savingTemplate, setSavingTemplate] = useState(false);

  const change = (fileId: string, m: FileMapping) => {
    setMappings((prev) => ({ ...prev, [fileId]: m }));
    setState({ kind: "idle" });
  };

  async function loadSamples() {
    setLoadingSamples(true);
    const next: Record<string, string[][]> = {};
    for (const f of analysed) {
      try {
        const r = await analyzeCsv(await fileBlob(jobId, f.id));
        localSamples.set(f.id, r.samples);
        next[f.id] = r.samples;
      } catch {
        // Examples are optional; mapping works without them.
      }
    }
    setSamples((prev) => ({ ...prev, ...next }));
    setLoadingSamples(false);
  }

  function applyChosenTemplate() {
    const t = templates.find((x) => x.id === templateId);
    if (!t) return;
    const notes: string[] = [];
    const next = { ...mappings };
    for (const f of analysed) {
      const { mapping, matched } = applyTemplate(product, f.analysis.headers, t.mapping, f.analysis.columns.map((c) => c.filled));
      next[f.id] = mapping;
      notes.push(`${f.name}: ${matched} of ${f.analysis.headers.length} columns matched`);
    }
    setMappings(next);
    setTemplateNote(`Applied "${t.name}" (version ${t.version}). ${notes.join("; ")}. Columns the template doesn't know keep their suggestions or stay as extra fields.`);
    setState({ kind: "idle" });
  }

  async function saveTemplate() {
    if (!templateName.trim() || !mappings[templateFile]) return;
    setSavingTemplate(true);
    try {
      const r = await api<{ template: MappingTemplate }>("/api/admin/mapping-templates", {
        method: "POST",
        json: { sourceId, name: templateName.trim(), mapping: toTemplate(mappings[templateFile]) },
      });
      setTemplateNote(`Saved template "${r.template.name}" (version ${r.template.version}).`);
      setTemplateName("");
    } catch (e) {
      setTemplateNote(e instanceof Error ? e.message : "Couldn't save the template.");
    }
    setSavingTemplate(false);
  }

  async function save() {
    setState({ kind: "saving" });
    try {
      await api(`/api/admin/imports/${jobId}/mapping`, { method: "PUT", json: { files: mappings } });
      setState({ kind: "saved" });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "Couldn't save.", details: e instanceof ApiError ? e.details : undefined });
    }
  }

  const [validating, setValidating] = useState(false);
  const router = useRouter();

  async function runValidation() {
    setValidating(true);
    try {
      await api(`/api/admin/imports/${jobId}/mapping`, { method: "PUT", json: { files: mappings } });
      await api(`/api/admin/imports/${jobId}/validate`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "Couldn't start validation.", details: e instanceof ApiError ? e.details : undefined });
      setValidating(false);
    }
  }

  const productTemplates = templates.filter((t) => t.product === product);
  const haveAllSamples = analysed.every((f) => samples[f.id]);

  return (
    <div className="space-y-12">
      {statusReason?.startsWith("Validation failed") && (
        <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
          {statusReason}
        </p>
      )}
      {analysed.map((f) => (
        <section key={f.id} aria-labelledby={`f-${f.id}`} className="space-y-6">
          <div>
            <h2 id={`f-${f.id}`} className="text-base font-semibold">
              {f.name}
            </h2>
            <p className="text-xs text-muted">Analysed in {formatCount(f.analysis.durationMs)} ms</p>
          </div>
          <AnalysisSummary a={f.analysis} />
          <div className="space-y-2">
            <h3 className="text-sm font-medium">What we found</h3>
            <IssueList issues={f.analysis.issues} headers={f.analysis.headers} />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Column mapping</h3>
            <FileMappingEditor file={f} product={product} catalog={catalog} mapping={mappings[f.id]} onChange={(m) => change(f.id, m)} samples={samples[f.id]} />
          </div>
        </section>
      ))}

      {!haveAllSamples && (
        <p className="text-sm text-muted">
          Example values aren&apos;t stored on the server.{" "}
          <button type="button" className="font-medium text-brand-green hover:text-brand-green-hover disabled:opacity-50" disabled={loadingSamples} onClick={loadSamples}>
            {loadingSamples ? "Loading examples…" : "Show example values"}
          </button>{" "}
          (re-reads the stored file in this browser).
        </p>
      )}

      <section aria-labelledby="tpl-h" className="space-y-4 rounded border border-line p-4">
        <h2 id="tpl-h" className="text-sm font-semibold">Mapping templates</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm">
            <span className="block text-muted">Apply a saved template</span>
            <select className="rounded border border-line-strong bg-white px-2 py-1.5" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">Choose a template…</option>
              {productTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (v{t.version}{t.sourceName ? `, ${t.sourceName}` : ""})
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={buttonSecondary} disabled={!templateId} onClick={applyChosenTemplate}>
            Apply
          </button>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm">
            <span className="block text-muted">Save the mapping as a template</span>
            <input className="rounded border border-line-strong px-2 py-1.5" placeholder="Template name" maxLength={120} value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
          </label>
          {analysed.length > 1 && (
            <label className="space-y-1 text-sm">
              <span className="block text-muted">From file</span>
              <select className="rounded border border-line-strong bg-white px-2 py-1.5" value={templateFile} onChange={(e) => setTemplateFile(e.target.value)}>
                {analysed.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" className={buttonSecondary} disabled={!templateName.trim() || savingTemplate} onClick={saveTemplate}>
            {savingTemplate ? "Saving…" : "Save template"}
          </button>
        </div>
        <p className="text-xs text-muted">Saving under an existing name creates a new version; earlier versions are kept.</p>
        {templateNote && (
          <p role="status" className="text-sm">
            {templateNote}
          </p>
        )}
      </section>

      <div className="space-y-3 border-t border-line pt-4">
        {state.kind === "error" && (
          <div role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
            <p>{state.message}</p>
            {state.details && (
              <ul className="mt-1 list-disc pl-5">
                {state.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={buttonPrimary} disabled={validating || state.kind === "saving"} onClick={runValidation}>
            {validating ? "Starting validation…" : "Save and validate"}
          </button>
          <button type="button" className={buttonSecondary} disabled={validating || state.kind === "saving"} onClick={save}>
            {state.kind === "saving" ? "Saving…" : "Save mapping only"}
          </button>
          {state.kind === "saved" ? (
            <span role="status" className="text-sm text-brand-green-hover">
              Mapping saved.
            </span>
          ) : (
            saved && <span className="text-sm text-muted">Last saved {formatUaeTime(updatedAt)}</span>
          )}
        </div>
        <p className="text-xs text-muted">
          Validation is a dry run on the server: it cleans and checks every row and shows a profile and preview. Nothing is imported until you approve.
        </p>
      </div>
    </div>
  );
}

