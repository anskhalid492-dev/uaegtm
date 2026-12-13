"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { formatBytes } from "@/lib/format";
import { api, convertXlsx, uploadFile, type UploadProgress } from "@/lib/imports/browser/client";
import { MAX_CSV_BYTES, MAX_XLSX_BYTES } from "@/lib/imports/uploads";
import { buttonClass, Notice, StatusBadge } from "@/components/ui";
import { localFiles, type WorkspaceFile } from "./shared";

type Item = {
  key: string;
  file: File;
  state: "converting" | "uploading" | "done" | "error" | "cancelled";
  label: string;
  progress: number;
  error?: string;
  warnings: string[];
  originalId?: string;
  originalDone?: boolean;
  convertedId?: string;
  convertedDone?: boolean;
  converted?: Blob;
  controller: AbortController;
};

const extOf = (name: string) => name.toLowerCase().split(".").pop();

function precheck(file: File): string | null {
  const ext = extOf(file.name);
  if (ext !== "csv" && ext !== "xlsx") return "Only .csv and .xlsx files can be imported for now. Save other formats as CSV first.";
  if (file.size === 0) return "The file is empty.";
  if (ext === "xlsx" && file.size > MAX_XLSX_BYTES) return "Excel files can be up to 100 MB. Save this one as CSV in Excel and upload the CSV.";
  if (ext === "csv" && file.size > MAX_CSV_BYTES) return "CSV files can be up to 1 GB.";
  return null;
}

export function UploadPanel({ jobId, files }: { jobId: string; files: WorkspaceFile[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (key: string, patch: Partial<Item>) => setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const progressText = (p: UploadProgress) =>
    p.phase === "finishing" ? "Checking the stored file…" : `Uploading ${formatBytes(p.sent)} of ${formatBytes(p.total)}`;

  async function run(item: Item) {
    const { file, key, controller } = item;
    const signal = controller.signal;
    const isXlsx = extOf(file.name) === "xlsx";
    // An item may be retried: anything already finished is skipped, and an upload
    // that already has a file id resumes (only missing parts are sent).
    let { originalId, convertedId, converted } = item;
    try {
      if (!item.originalDone) {
        update(key, { state: "uploading", label: originalId ? "Resuming…" : "Starting upload…", error: undefined });
        originalId = await uploadFile({
          jobId,
          blob: file,
          name: file.name,
          kind: "original",
          fileId: originalId,
          signal,
          onStarted: (id) => {
            originalId = id;
            update(key, { originalId: id });
          },
          onProgress: (p) => update(key, { label: progressText(p), progress: (p.sent / p.total) * (isXlsx ? 0.6 : 1) }),
        });
        update(key, { originalId, originalDone: true });
        if (!isXlsx) localFiles.set(originalId, file);
      }
      if (isXlsx && !item.convertedDone) {
        if (!converted) {
          update(key, { state: "converting", label: "Converting the first sheet to CSV…", progress: 0.6 });
          const r = await convertXlsx(file, undefined, signal);
          converted = r.blob;
          update(key, { warnings: r.result.warnings, converted });
        }
        const blob = converted;
        update(key, { state: "uploading", label: "Uploading the converted CSV…" });
        convertedId = await uploadFile({
          jobId,
          blob,
          name: file.name.replace(/\.xlsx$/i, ".csv"),
          kind: "converted",
          derivedFrom: originalId,
          fileId: convertedId,
          signal,
          onStarted: (id) => {
            convertedId = id;
            update(key, { convertedId: id });
          },
          onProgress: (p) => update(key, { label: progressText(p), progress: 0.6 + (p.sent / p.total) * 0.4 }),
        });
        update(key, { convertedId, convertedDone: true });
        localFiles.set(convertedId, blob);
      }
      update(key, { state: "done", label: "Uploaded", progress: 1 });
      router.refresh();
    } catch (e) {
      if (signal.aborted) return;
      update(key, { state: "error", error: e instanceof Error ? e.message : "Upload failed." });
    }
  }

  function add(list: FileList | null) {
    setError(null);
    if (!list?.length) return;
    const next: Item[] = [];
    for (const file of Array.from(list)) {
      const problem = precheck(file);
      const item: Item = { key: crypto.randomUUID(), file, state: problem ? "error" : "uploading", label: "Waiting…", progress: 0, error: problem ?? undefined, warnings: [], controller: new AbortController() };
      next.push(item);
    }
    setItems((prev) => [...prev, ...next]);
    for (const item of next) if (!item.error) void run(item);
  }

  function retry(item: Item) {
    const fresh: Item = { ...item, controller: new AbortController(), state: "uploading", error: undefined };
    update(item.key, fresh);
    void run(fresh);
  }

  async function cancel(item: Item) {
    item.controller.abort();
    update(item.key, { state: "cancelled", label: "Cancelled" });
    for (const id of [item.originalId, item.convertedId]) if (id) await api(`/api/admin/imports/${jobId}/files/${id}`, { method: "DELETE" }).catch(() => undefined);
    router.refresh();
  }

  async function remove(fileId: string) {
    setError(null);
    try {
      await api(`/api/admin/imports/${jobId}/files/${fileId}`, { method: "DELETE" });
      localFiles.delete(fileId);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't remove the file.");
    }
  }

  async function resume(file: WorkspaceFile, picked: File | undefined) {
    if (!picked) return;
    if (picked.name !== file.name || picked.size !== file.size) {
      setError(`That isn't the same file. Choose "${file.name}" (${formatBytes(file.size)}).`);
      return;
    }
    const item: Item = { key: crypto.randomUUID(), file: picked, state: "uploading", label: "Resuming…", progress: 0, warnings: [], originalId: file.id, controller: new AbortController() };
    setItems((prev) => [...prev, item]);
    try {
      await uploadFile({ jobId, blob: picked, name: picked.name, kind: file.kind, derivedFrom: file.derivedFrom ?? undefined, fileId: file.id, signal: item.controller.signal, onProgress: (p) => update(item.key, { label: progressText(p), progress: p.sent / p.total }) });
      if (file.format === "csv") localFiles.set(file.id, picked);
      update(item.key, { state: "done", label: "Uploaded", progress: 1 });
      router.refresh();
    } catch (e) {
      if (!item.controller.signal.aborted) update(item.key, { state: "error", error: e instanceof Error ? e.message : "Upload failed." });
    }
  }

  async function continueToAnalysis() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/imports/${jobId}/finish-uploads`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't continue.");
      setBusy(false);
    }
  }

  const activeIds = new Set(items.filter((i) => i.state !== "cancelled").flatMap((i) => [i.originalId, i.convertedId]));
  const stored = files.filter((f) => f.status !== "cancelled" && !activeIds.has(f.id));
  const inProgress = items.some((i) => i.state === "uploading" || i.state === "converting");
  const uploaded = files.filter((f) => f.status === "uploaded");
  const missingCsv = uploaded.filter((f) => f.format === "xlsx" && !uploaded.some((c) => c.derivedFrom === f.id));
  const canContinue = uploaded.length > 0 && !inProgress && missingCsv.length === 0 && !files.some((f) => f.status === "uploading");

  return (
    <section aria-labelledby="upload-h" className="space-y-6">
      <h2 id="upload-h" className="text-base font-semibold">Upload files</h2>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
        className={`flex flex-col items-start gap-3 rounded border-2 border-dashed px-6 py-8 ${dragging ? "border-brand-green bg-brand-green-tint" : "border-line-strong"}`}
      >
        <p className="text-sm font-medium">Drag CSV or Excel files here</p>
        <p className="text-sm text-muted">
          CSV up to 1 GB, Excel (.xlsx) up to 100 MB. Excel files are converted to CSV in this browser; both the original and the CSV are kept in private storage.
        </p>
        <input ref={inputRef} type="file" multiple accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <button type="button" className={buttonClass({ variant: "secondary", size: "sm" })} onClick={() => inputRef.current?.click()}>
          Choose files
        </button>
      </div>

      {(items.length > 0 || stored.length > 0) && (
        <ul className="divide-y divide-line rounded border border-line" aria-label="Files">
          {items.map((i) => (
            <li key={i.key} className="space-y-2 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1 truncate font-medium">{i.file.name}</span>
                <span className="text-muted tabular-nums">{formatBytes(i.file.size)}</span>
                {i.state === "done" && <StatusBadge tone="ok">Uploaded</StatusBadge>}
                {i.state === "error" && <StatusBadge tone="error">Failed</StatusBadge>}
                {i.state === "cancelled" && <StatusBadge tone="neutral">Cancelled</StatusBadge>}
                {(i.state === "uploading" || i.state === "converting") && (
                  <button type="button" className={buttonClass({ variant: "quiet", size: "sm" })} onClick={() => cancel(i)}>
                    Cancel
                  </button>
                )}
                {i.state === "error" && !precheck(i.file) && (
                  <button type="button" className={buttonClass({ variant: "secondary", size: "sm" })} onClick={() => retry(i)}>
                    Retry
                  </button>
                )}
              </div>
              {(i.state === "uploading" || i.state === "converting") && (
                <div className="space-y-1">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(i.progress * 100)} aria-label={`${i.file.name} progress`}>
                    <div className="h-full bg-brand-green transition-[width]" style={{ width: `${Math.round(i.progress * 100)}%` }} />
                  </div>
                  <p className="text-xs text-muted">{i.label}</p>
                </div>
              )}
              {i.error && <p className="text-xs text-danger">{i.error}</p>}
              {i.warnings.map((w) => (
                <p key={w} className="text-xs text-warn">
                  {w}
                </p>
              ))}
            </li>
          ))}
          {stored.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium">{f.name}</span>
                {f.kind === "converted" && <span className="ml-2 text-xs text-muted">converted from Excel</span>}
              </span>
              <span className="text-muted tabular-nums">{formatBytes(f.size)}</span>
              {f.status === "uploaded" && <StatusBadge tone="ok">Uploaded</StatusBadge>}
              {f.status === "failed" && <StatusBadge tone="error">Failed</StatusBadge>}
              {f.status === "uploading" && (
                <label className={`${buttonClass({ variant: "secondary", size: "sm" })} cursor-pointer`}>
                  Resume: choose the same file
                  <input type="file" className="sr-only" onChange={(e) => resume(f, e.target.files?.[0])} />
                </label>
              )}
              {f.kind === "original" && (
                <button type="button" className={buttonClass({ variant: "quiet", size: "sm" })} onClick={() => remove(f.id)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {missingCsv.length > 0 && !inProgress && (
        <p className="text-sm text-warn">
          {missingCsv[0].name} hasn&apos;t been converted to CSV. Remove it and add it again to convert it.
        </p>
      )}
      {error && (
        <Notice tone="error" title={error} />
      )}

      <div className="flex items-center gap-4 border-t border-line pt-4">
        <button type="button" className={buttonClass()} disabled={!canContinue || busy} onClick={continueToAnalysis}>
          {busy ? "Starting analysis…" : "Continue to analysis"}
        </button>
        <span className="text-sm text-muted">The file list is locked after this step.</span>
      </div>
    </section>
  );
}
