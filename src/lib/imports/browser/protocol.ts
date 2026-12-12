import type { FileAnalysis } from "../analyze";
import type { XlsxResult } from "../xlsx";

export type WorkerRequest = { id: number; task: "hash" | "convert" | "analyze"; blob: Blob };

export type WorkerResponse =
  | { id: number; type: "progress"; fraction: number }
  | { id: number; type: "done"; result: unknown }
  | { id: number; type: "error"; message: string };

export type ConvertResult = { blob: Blob; result: XlsxResult };
export type AnalyzeResult = { analysis: FileAnalysis; samples: string[][] };
