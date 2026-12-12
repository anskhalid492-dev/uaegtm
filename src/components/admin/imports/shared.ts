// Session memory for the Import Center: file contents and sample values stay in
// this browser tab only (never sent to the server), keyed by file id.
export const localFiles = new Map<string, Blob>();
export const localSamples = new Map<string, string[][]>();

export type WorkspaceFile = {
  id: string;
  kind: "original" | "converted";
  derivedFrom: string | null;
  format: "csv" | "xlsx";
  name: string;
  size: number;
  status: "uploading" | "uploaded" | "failed" | "cancelled";
  sha256: string | null;
  analysis: import("@/lib/imports/analyze").FileAnalysis | null;
};

export const buttonPrimary =
  "inline-flex items-center justify-center rounded bg-brand-green px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-green-hover disabled:cursor-not-allowed disabled:opacity-50";
export const buttonSecondary =
  "inline-flex items-center justify-center rounded border border-line-strong bg-white px-3 py-1.5 text-sm text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-50";
export const buttonQuiet = "rounded px-2 py-1 text-sm text-muted hover:text-ink disabled:opacity-50";
