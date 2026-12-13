"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatBytes } from "@/lib/format";
import { analyzeCsv, api } from "@/lib/imports/browser/client";
import { buttonClass, StatusBadge } from "@/components/ui";
import { localFiles, localSamples, type WorkspaceFile } from "./shared";

/** The file's contents: from this tab's memory if uploaded here, otherwise downloaded from private storage. */
export async function fileBlob(jobId: string, fileId: string, signal?: AbortSignal): Promise<Blob> {
  const local = localFiles.get(fileId);
  if (local) return local;
  const res = await fetch(`/api/admin/imports/${jobId}/files/${fileId}/content`, { signal });
  if (!res.ok) throw new Error("Couldn't load the stored file.");
  const blob = await res.blob();
  localFiles.set(fileId, blob);
  return blob;
}

type RowState = { phase: "waiting" | "loading" | "analysing" | "saving" | "done" | "error"; progress: number; error?: string };

export function AnalysisPanel({ jobId, status, files }: { jobId: string; status: "uploaded" | "analyzing"; files: WorkspaceFile[] }) {
  const router = useRouter();
  const targets = files.filter((f) => f.status === "uploaded" && f.format === "csv");
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [run, setRun] = useState(0);
  const started = useRef(-1);

  useEffect(() => {
    if (started.current === run) return;
    started.current = run;
    const controller = new AbortController();
    const set = (id: string, s: RowState) => setRows((prev) => ({ ...prev, [id]: s }));

    (async () => {
      if (status === "uploaded") {
        try {
          await api(`/api/admin/imports/${jobId}/start-analysis`, { method: "POST", signal: controller.signal });
        } catch (e) {
          for (const f of targets) set(f.id, { phase: "error", progress: 0, error: e instanceof Error ? e.message : "Couldn't start analysis." });
          return;
        }
      }
      for (const f of targets) {
        if (f.analysis && localSamples.has(f.id)) {
          set(f.id, { phase: "done", progress: 1 });
          continue;
        }
        try {
          set(f.id, { phase: "loading", progress: 0 });
          const blob = await fileBlob(jobId, f.id, controller.signal);
          set(f.id, { phase: "analysing", progress: 0 });
          const { analysis, samples } = await analyzeCsv(blob, (p) => set(f.id, { phase: "analysing", progress: p }), controller.signal);
          localSamples.set(f.id, samples);
          set(f.id, { phase: "saving", progress: 1 });
          await api(`/api/admin/imports/${jobId}/files/${f.id}/analysis`, { method: "PUT", json: analysis, signal: controller.signal });
          set(f.id, { phase: "done", progress: 1 });
        } catch (e) {
          if (controller.signal.aborted) return;
          set(f.id, { phase: "error", progress: 0, error: e instanceof Error ? e.message : "Analysis failed." });
        }
      }
      if (!controller.signal.aborted) router.refresh();
    })();
    return () => controller.abort();
    // targets is derived from props; re-running is driven by `run` (Retry).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, jobId, status]);

  const label: Record<RowState["phase"], string> = {
    waiting: "Waiting",
    loading: "Loading the file…",
    analysing: "Analysing…",
    saving: "Saving results…",
    done: "Analysed",
    error: "Failed",
  };
  const anyError = Object.values(rows).some((r) => r.phase === "error");

  return (
    <section aria-labelledby="analysis-h" className="space-y-4">
      <h2 id="analysis-h" className="text-base font-semibold">Analysing files</h2>
      <p className="max-w-prose text-sm text-muted">
        Each file is read once in this browser to count rows, detect the delimiter and encoding, and profile every column. Only the summary is saved, not the rows.
      </p>
      <ul className="divide-y divide-line rounded border border-line">
        {targets.map((f) => {
          const r = rows[f.id] ?? { phase: "waiting", progress: 0 };
          return (
            <li key={f.id} className="space-y-2 px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                <span className="text-muted tabular-nums">{formatBytes(f.size)}</span>
                {r.phase === "done" ? <StatusBadge tone="ok">Analysed</StatusBadge> : r.phase === "error" ? <StatusBadge tone="error">Failed</StatusBadge> : <span className="text-xs text-muted">{label[r.phase]}</span>}
              </div>
              {(r.phase === "analysing" || r.phase === "loading") && (
                <div className="h-1.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.progress * 100)} aria-label={`${f.name} analysis progress`}>
                  <div className="h-full bg-brand-green transition-[width]" style={{ width: `${Math.round(r.progress * 100)}%` }} />
                </div>
              )}
              {r.error && <p className="text-xs text-danger">{r.error}</p>}
            </li>
          );
        })}
      </ul>
      {anyError && (
        <button type="button" className={buttonClass({ variant: "secondary", size: "sm" })} onClick={() => setRun((n) => n + 1)}>
          Retry analysis
        </button>
      )}
    </section>
  );
}
