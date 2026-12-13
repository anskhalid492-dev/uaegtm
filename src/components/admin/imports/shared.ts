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

