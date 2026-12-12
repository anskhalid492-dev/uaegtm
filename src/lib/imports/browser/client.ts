// Browser-side helpers for the Import Center: run file tasks in a Web Worker and
// upload files to the admin API in parts (parallel, retried, resumable, cancellable).

import type { AnalyzeResult, ConvertResult, WorkerRequest, WorkerResponse } from "./protocol";

let nextId = 1;

function runTask<T>(task: WorkerRequest["task"], blob: Blob, onProgress?: (f: number) => void, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const worker = new Worker(new URL("./file-worker.ts", import.meta.url), { type: "module" });
    const id = nextId++;
    const stop = () => {
      worker.terminate();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    if (signal?.aborted) return stop();
    signal?.addEventListener("abort", stop, { once: true });
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const m = e.data;
      if (m.id !== id) return;
      if (m.type === "progress") onProgress?.(m.fraction);
      else {
        signal?.removeEventListener("abort", stop);
        worker.terminate();
        if (m.type === "done") resolve(m.result as T);
        else reject(new Error(m.message));
      }
    };
    worker.onerror = (e) => {
      signal?.removeEventListener("abort", stop);
      worker.terminate();
      reject(new Error(e.message || "The file couldn't be processed in this browser."));
    };
    worker.postMessage({ id, task, blob } satisfies WorkerRequest);
  });
}

export const hashFile = (blob: Blob, onProgress?: (f: number) => void, signal?: AbortSignal) => runTask<string>("hash", blob, onProgress, signal);
export const convertXlsx = (blob: Blob, onProgress?: (f: number) => void, signal?: AbortSignal) => runTask<ConvertResult>("convert", blob, onProgress, signal);
export const analyzeCsv = (blob: Blob, onProgress?: (f: number) => void, signal?: AbortSignal) => runTask<AnalyzeResult>("analyze", blob, onProgress, signal);

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: string[],
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: json !== undefined ? { "Content-Type": "application/json", ...rest.headers } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError("Couldn't reach the server. Check your connection and try again.", 0);
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string; errors?: string[] }) | null;
  if (!res.ok) throw new ApiError(data?.error ?? `Request failed (${res.status}).`, res.status, data?.errors);
  return data as T;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Cancelled", "AbortError"));
    }, { once: true });
  });

export type UploadProgress = { phase: "hashing" | "uploading" | "finishing"; sent: number; total: number; hashed: number };

/**
 * Uploads `blob` as a file of the job. Pass `fileId` to resume an interrupted
 * upload: only missing parts are sent. Parts go 3 at a time, each retried up to
 * 3 times with backoff. Returns the file id.
 */
export async function uploadFile(opts: {
  jobId: string;
  blob: Blob;
  name: string;
  kind: "original" | "converted";
  derivedFrom?: string;
  fileId?: string;
  signal?: AbortSignal;
  onStarted?: (fileId: string) => void;
  onProgress?: (p: UploadProgress) => void;
}): Promise<string> {
  const { jobId, blob, signal } = opts;
  const base = `/api/admin/imports/${jobId}/files`;
  let fileId = opts.fileId;
  let partSize: number;
  let parts: number;
  let done = new Set<number>();

  if (fileId) {
    const r = await api<{ uploaded: number[]; partSize: number; parts: number }>(`${base}/${fileId}/parts`, { signal });
    ({ partSize, parts } = r);
    done = new Set(r.uploaded);
  } else {
    const r = await api<{ fileId: string; partSize: number; parts: number }>(base, {
      method: "POST",
      signal,
      json: { name: opts.name, size: blob.size, kind: opts.kind, derivedFrom: opts.derivedFrom, contentType: blob.type || null },
    });
    ({ fileId, partSize, parts } = r);
  }
  opts.onStarted?.(fileId);

  let hashed = 0;
  let sent = [...done].reduce((s, n) => s + Math.min(partSize, blob.size - (n - 1) * partSize), 0);
  const report = (phase: UploadProgress["phase"]) => opts.onProgress?.({ phase, sent, total: blob.size, hashed });
  const hashing = hashFile(blob, (f) => {
    hashed = f;
    report("uploading");
  }, signal);
  hashing.catch(() => undefined); // awaited below; avoids an unhandled rejection if parts fail first

  const queue = Array.from({ length: parts }, (_, i) => i + 1).filter((n) => !done.has(n));
  const worker = async () => {
    for (let n = queue.shift(); n !== undefined; n = queue.shift()) {
      const slice = blob.slice((n - 1) * partSize, Math.min(blob.size, n * partSize));
      for (let attempt = 1; ; attempt++) {
        try {
          await api(`${base}/${fileId}/parts/${n}`, { method: "PUT", body: slice, signal, headers: { "Content-Type": "application/octet-stream" } });
          break;
        } catch (e) {
          const retryable = !(e instanceof ApiError) || e.status === 0 || e.status >= 500;
          if (signal?.aborted || !retryable || attempt >= 4) throw e;
          await sleep(1000 * 3 ** (attempt - 1), signal);
        }
      }
      sent += slice.size;
      report("uploading");
    }
  };
  report("uploading");
  await Promise.all([worker(), worker(), worker()]);

  report("finishing");
  const sha256 = await hashing;
  await api(`${base}/${fileId}/complete`, { method: "POST", signal, json: { sha256 } });
  return fileId;
}
