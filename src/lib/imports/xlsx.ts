// XLSX → CSV conversion (runs in the browser, in a Web Worker).
//
// An .xlsx file is a zip of XML files. We read the workbook, shared strings and
// styles (to recognise dates), then stream the first worksheet twice: once to
// find the real data area (Excel files often carry thousands of formatted but
// empty rows), once to write CSV. Values are written as stored: numbers in full,
// dates as ISO (YYYY-MM-DD), booleans as TRUE/FALSE. Formulas use their cached value.

import { Unzip, UnzipInflate, unzipSync } from "fflate";

export type XlsxResult = {
  sheetName: string;
  sheetNames: string[];
  /** Rows written, including the header row. */
  rows: number;
  columns: number;
  skippedLeadingRows: number;
  warnings: string[];
};

const ENTITY: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

export function decodeXml(s: string): string {
  return s
    .replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, e: string) =>
      e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITY[e.toLowerCase()],
    )
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}

/** All <t> text in a fragment, skipping phonetic runs (<rPh>). */
function textOf(fragment: string): string {
  const clean = fragment.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let out = "";
  for (const m of clean.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) out += m[1] ? decodeXml(m[1]) : "";
  return out;
}

const ATTR_RE = new Map<string, RegExp>();
const attr = (tag: string, name: string) => {
  let re = ATTR_RE.get(name);
  if (!re) ATTR_RE.set(name, (re = new RegExp(`\\b${name}="([^"]*)"`)));
  return tag.match(re)?.[1];
};

export function columnIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.toUpperCase()) {
    const c = ch.charCodeAt(0);
    if (c < 65 || c > 90) break;
    n = n * 26 + (c - 64);
  }
  return n - 1;
}

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

export function isDateFormat(code: string): boolean {
  const stripped = code
    .replace(/"[^"]*"/g, "")
    .replace(/\[(?!h\]|m\]|s\]|hh\]|mm\]|ss\])[^\]]*\]/gi, "")
    .replace(/\\./g, "")
    .replace(/[_*]./g, "");
  return /[dmyhs]/i.test(stripped) && !/^[#0.,%\s]*$/.test(stripped);
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

export function excelSerialToIso(serial: number, date1904: boolean): string {
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const d = new Date(base + Math.round(serial * 86_400_000));
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  if (serial < 1 && serial >= 0) return time;
  return Number.isInteger(serial) ? date : `${date} ${time}`;
}

export function csvField(v: string): string {
  return /[",\r\n]/.test(v) || v !== v.trim() ? `"${v.replace(/"/g, '""')}"` : v;
}

type Context = { shared: string[]; dateStyles: Set<number>; date1904: boolean };

function readWorkbook(files: Record<string, Uint8Array>) {
  const td = new TextDecoder();
  const wb = files["xl/workbook.xml"] ? td.decode(files["xl/workbook.xml"]) : "";
  if (!wb) throw new Error("This doesn't look like an Excel workbook (.xlsx).");
  const rels = files["xl/_rels/workbook.xml.rels"] ? td.decode(files["xl/_rels/workbook.xml.rels"]) : "";
  const relTarget = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = attr(m[0], "Id");
    const target = attr(m[0], "Target");
    if (id && target) relTarget.set(id, target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  }
  const sheets = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => ({
    name: decodeXml(attr(m[0], "name") ?? "Sheet"),
    path: relTarget.get(attr(m[0], "r:id") ?? "") ?? "",
    hidden: /state="(hidden|veryHidden)"/.test(m[0]),
  }));
  const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(wb);

  const shared: string[] = [];
  if (files["xl/sharedStrings.xml"]) {
    const ss = td.decode(files["xl/sharedStrings.xml"]);
    for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)) shared.push(m[1] ? textOf(m[1]) : "");
  }

  const dateStyles = new Set<number>();
  if (files["xl/styles.xml"]) {
    const st = td.decode(files["xl/styles.xml"]);
    const custom = new Map<number, string>();
    for (const m of st.matchAll(/<numFmt\b[^>]*>/g)) custom.set(Number(attr(m[0], "numFmtId")), decodeXml(attr(m[0], "formatCode") ?? ""));
    const xfs = st.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? "";
    [...xfs.matchAll(/<xf\b[^>]*>/g)].forEach((m, i) => {
      const id = Number(attr(m[0], "numFmtId") ?? 0);
      if (BUILTIN_DATE_FORMATS.has(id) || (custom.has(id) && isDateFormat(custom.get(id)!))) dateStyles.add(i);
    });
  }
  return { sheets, ctx: { shared, dateStyles, date1904 } satisfies Context };
}

function cellValue(attrs: string, inner: string, ctx: Context): string {
  const t = attr(attrs, "t");
  if (t === "inlineStr") return textOf(inner.match(/<is>([\s\S]*?)<\/is>/)?.[1] ?? "");
  const raw = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
  if (raw === undefined) return "";
  const v = decodeXml(raw);
  switch (t) {
    case "s":
      return ctx.shared[Number(v)] ?? "";
    case "b":
      return v === "1" ? "TRUE" : "FALSE";
    case "str":
    case "e":
    case "d":
      return v;
    default: {
      const n = Number(v);
      if (!Number.isFinite(n)) return v;
      const style = Number(attr(attrs, "s") ?? -1);
      if (ctx.dateStyles.has(style)) return excelSerialToIso(n, ctx.date1904);
      return Math.abs(n) < 1e21 ? String(n) : v;
    }
  }
}

const ROW_START = /<row[\s>/]/g;

/** Streams one zip entry's text through `onRow(rowNumber, cells)`. */
function streamSheet(bytes: Uint8Array, path: string, ctx: Context, onRow: (rowNumber: number, cells: Map<number, string>) => void) {
  const decoder = new TextDecoder();
  let buf = "";
  let lastRow = 0;
  let found = false;
  let error: Error | null = null;

  const processBuffer = (final: boolean) => {
    let pos = 0;
    for (;;) {
      ROW_START.lastIndex = pos;
      const m = ROW_START.exec(buf);
      if (!m) {
        pos = final ? buf.length : Math.max(pos, buf.length - 8);
        break;
      }
      const start = m.index;
      const tagEnd = buf.indexOf(">", start);
      if (tagEnd < 0) {
        pos = start;
        break;
      }
      const tag = buf.slice(start, tagEnd + 1);
      let inner = "";
      let next: number;
      if (tag.endsWith("/>")) next = tagEnd + 1;
      else {
        const close = buf.indexOf("</row>", tagEnd);
        if (close < 0) {
          pos = start;
          break;
        }
        inner = buf.slice(tagEnd + 1, close);
        next = close + 6;
      }
      const r = Number(attr(tag, "r"));
      const rowNumber = Number.isInteger(r) && r > 0 ? r : lastRow + 1;
      lastRow = rowNumber;
      const cells = new Map<number, string>();
      let col = -1;
      // Formatted-but-empty rows (common at the end of Excel sheets) have no <v> or <is>.
      if (inner.includes("<v>") || inner.includes("<is>")) for (const c of inner.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], "r");
        col = ref ? columnIndex(ref) : col + 1;
        const value = c[2] ? cellValue(c[1], c[2], ctx) : "";
        if (value !== "") cells.set(col, value);
      }
      onRow(rowNumber, cells);
      pos = next;
    }
    buf = buf.slice(pos);
  };

  const unzip = new Unzip((file) => {
    if (file.name !== path) return;
    found = true;
    file.ondata = (err, chunk, final) => {
      if (err) {
        error = err;
        return;
      }
      buf += decoder.decode(chunk, { stream: !final });
      processBuffer(final);
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  const STEP = 1 << 20;
  for (let i = 0; i < bytes.length; i += STEP) unzip.push(bytes.subarray(i, i + STEP), i + STEP >= bytes.length);
  if (error) throw error;
  if (!found) throw new Error("The workbook's first sheet couldn't be found.");
}

/** Converts the first worksheet to CSV, calling `write` with text chunks. */
export function xlsxToCsv(bytes: Uint8Array, write: (chunk: string) => void): XlsxResult {
  const wanted = new Set(["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml", "xl/styles.xml"]);
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => wanted.has(f.name) });
  } catch {
    throw new Error("This file couldn't be opened as an Excel workbook (.xlsx). If it's an older .xls file, save it as CSV in Excel.");
  }
  const { sheets, ctx } = readWorkbook(files);
  const first = sheets.find((s) => s.path) ?? null;
  if (!first) throw new Error("The workbook has no worksheets.");

  // Pass 1: the real data area.
  let firstRow = 0;
  let lastRow = 0;
  let maxCol = -1;
  streamSheet(bytes, first.path, ctx, (n, cells) => {
    if (cells.size === 0) return;
    if (!firstRow) firstRow = n;
    lastRow = n;
    for (const c of cells.keys()) if (c > maxCol) maxCol = c;
  });
  if (!firstRow) throw new Error(`The sheet "${first.name}" is empty.`);

  // Pass 2: write CSV from the first non-empty row to the last one.
  const width = maxCol + 1;
  const emptyLine = "\n";
  let expected = firstRow;
  let rows = 0;
  let out = "";
  const flush = (force = false) => {
    if (out.length >= 1 << 20 || (force && out)) {
      write(out);
      out = "";
    }
  };
  streamSheet(bytes, first.path, ctx, (n, cells) => {
    if (n < firstRow || n > lastRow) return;
    for (; expected < n; expected++, rows++) out += emptyLine; // rows Excel omitted entirely
    const fields: string[] = new Array(width);
    for (let i = 0; i < width; i++) fields[i] = csvField(cells.get(i) ?? "");
    out += fields.join(",") + "\n";
    rows++;
    expected = n + 1;
    flush();
  });
  for (; expected <= lastRow; expected++, rows++) out += emptyLine;
  flush(true);

  const warnings: string[] = [];
  const visible = sheets.filter((s) => !s.hidden);
  if (sheets.length > 1)
    warnings.push(`The workbook has ${sheets.length} sheets${visible.length !== sheets.length ? ` (${sheets.length - visible.length} hidden)` : ""}. Only the first, "${first.name}", was converted. Save other sheets as separate files to import them.`);
  if (firstRow > 1) warnings.push(`${firstRow - 1} empty row(s) above the header were skipped.`);

  return { sheetName: first.name, sheetNames: sheets.map((s) => s.name), rows, columns: width, skippedLeadingRows: firstRow - 1, warnings };
}
