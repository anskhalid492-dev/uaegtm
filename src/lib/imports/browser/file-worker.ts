// Web Worker: heavy file work off the main thread, so the admin page stays responsive.
//   hash    → SHA-256 of a file (streamed)
//   convert → first sheet of an .xlsx as a CSV Blob
//   analyze → streaming CSV analysis (summary + in-memory sample values)

import { createSHA256 } from "hash-wasm";
import { createAnalyzer } from "../analyze";
import { CsvStreamParser, detectDelimiter } from "../csv-stream";
import { xlsxToCsv } from "../xlsx";
import type { WorkerRequest, WorkerResponse } from "./protocol";

const ctx = self as unknown as { postMessage(m: WorkerResponse): void; onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null };

function progressReporter(id: number) {
  let last = 0;
  return (fraction: number) => {
    const now = Date.now();
    if (now - last < 150 && fraction < 1) return;
    last = now;
    ctx.postMessage({ id, type: "progress", fraction: Math.min(1, fraction) });
  };
}

async function hash(id: number, blob: Blob) {
  const report = progressReporter(id);
  const h = await createSHA256();
  h.init();
  const reader = blob.stream().getReader();
  let read = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    h.update(value);
    read += value.length;
    report(read / blob.size);
  }
  return h.digest("hex");
}

async function convert(id: number, file: Blob) {
  ctx.postMessage({ id, type: "progress", fraction: 0.05 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parts: string[] = [];
  const result = xlsxToCsv(bytes, (chunk) => parts.push(chunk));
  return { blob: new Blob(parts, { type: "text/csv" }), result };
}

async function analyze(id: number, blob: Blob) {
  const report = progressReporter(id);
  const started = performance.now();
  const head = new Uint8Array(await blob.slice(0, 65_536).arrayBuffer());
  const hadBom = head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf;
  const delimiter = detectDelimiter(new TextDecoder().decode(head)); // TextDecoder drops the BOM itself

  const parser = new CsvStreamParser(delimiter);
  const decoder = new TextDecoder("utf-8"); // invalid bytes become U+FFFD, which analysis counts
  let analyzer: ReturnType<typeof createAnalyzer> | null = null;
  let pendingBlank: string[] | null = null; // a lone blank line is only a row if more data follows

  const take = (rows: string[][]) => {
    for (const row of rows) {
      if (!analyzer) {
        analyzer = createAnalyzer(row);
        continue;
      }
      if (row.length === 1 && row[0] === "") {
        if (pendingBlank) analyzer.addRow(pendingBlank);
        pendingBlank = row;
        continue;
      }
      if (pendingBlank) {
        analyzer.addRow(pendingBlank);
        pendingBlank = null;
      }
      analyzer.addRow(row);
    }
  };

  const reader = blob.stream().getReader();
  let read = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    read += value.length;
    take(parser.push(decoder.decode(value, { stream: true })));
    report(read / blob.size);
  }
  take(parser.push(decoder.decode()));
  take(parser.end());
  const a = analyzer as ReturnType<typeof createAnalyzer> | null;
  if (!a) throw new Error("The file is empty.");
  for (let i = 0; i < parser.errors; i++) a.addParseError();
  return { analysis: a.finish({ delimiter, hadBom, durationMs: performance.now() - started }), samples: a.samples() };
}

ctx.onmessage = async (e) => {
  const req = e.data;
  try {
    if (req.task === "hash") ctx.postMessage({ id: req.id, type: "done", result: await hash(req.id, req.blob) });
    else if (req.task === "convert") ctx.postMessage({ id: req.id, type: "done", result: await convert(req.id, req.blob) });
    else ctx.postMessage({ id: req.id, type: "done", result: await analyze(req.id, req.blob) });
  } catch (err) {
    ctx.postMessage({ id: req.id, type: "error", message: err instanceof Error ? err.message : "The file couldn't be processed." });
  }
};
