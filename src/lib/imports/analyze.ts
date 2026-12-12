// File analysis: streams a CSV's rows once and produces a summary.
//
// The summary is aggregates only (counts, types, fill rates, issues). Sample
// values are collected separately (`samples`) for the mapping screen and are
// never sent to the server.
// Pure module: used in a browser Web Worker and in tests.

export type ValueClass = "integer" | "decimal" | "scientific" | "email" | "url" | "phone" | "date" | "boolean" | "text";
export const VALUE_CLASSES: readonly ValueClass[] = ["integer", "decimal", "scientific", "email", "url", "phone", "date", "boolean", "text"];

export type ColumnStats = {
  header: string;
  filled: number;
  /** Non-empty values per class. */
  classes: Partial<Record<ValueClass, number>>;
  /** Most common class when it covers ≥ 90% of filled cells, else "mixed"; "empty" if nothing is filled. */
  inferred: ValueClass | "mixed" | "empty";
  distinct: number;
  distinctCapped: boolean;
  maxLength: number;
  /** Values like 9.71501E+11: Excel has rounded a long number, digits are lost. */
  scientific: number;
  /** Values starting with an apostrophe, e.g. '+971… (Excel "store as text" marker). */
  leadingApostrophe: number;
  /** Values with spaces at the start or end. */
  untrimmed: number;
  /** Values that look double-encoded (Ã©, â€™ …): text converted between encodings badly. */
  mojibake: number;
  /** U+FFFD replacement characters: bytes that weren't valid in the file's encoding. */
  invalidChars: number;
};

export type IssueCode =
  | "blank_header"
  | "duplicate_header"
  | "untrimmed_header"
  | "field_count_mismatch"
  | "empty_rows"
  | "scientific_notation"
  | "invalid_encoding"
  | "mojibake"
  | "no_data_rows"
  | "parse_errors";

export type Issue = { code: IssueCode; severity: "error" | "warning" | "info"; count: number; columns?: number[]; message: string };

export type FileAnalysis = {
  version: 1;
  delimiter: string;
  encoding: "utf-8" | "utf-8-bom";
  headers: string[];
  /** Data rows (excluding the header), including empty ones. */
  rowCount: number;
  emptyRows: number;
  fieldCountMismatches: number;
  parseErrors: number;
  columns: ColumnStats[];
  issues: Issue[];
  /** Duration of the analysis in the browser, in milliseconds. */
  durationMs: number;
};

export const MAX_DISTINCT = 10_000;
export const SAMPLE_VALUES = 5;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /^(https?:\/\/|www\.)\S+$/i;
const INT = /^[-+]?\d+$/;
const DEC = /^[-+]?(\d+\.\d*|\.\d+|\d{1,3}(,\d{3})+(\.\d+)?)$/;
const SCI = /^[-+]?\d+(\.\d+)?[eE][-+]?\d+$/;
const PHONE = /^\+?[\d\s\-().]{7,22}$/;
const DATE = /^(\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})$/;
const BOOL = /^(true|false|yes|no)$/i;
// Common double-encoding artefacts of UTF-8 read as Windows-1252/Latin-1.
const MOJIBAKE = /Ã[\u0080-¿¡-ÿ]|â€[\u0080-¿™œ\u009d“”˜]|Â[ -¿]/;

export function classify(raw: string): ValueClass {
  const v = raw.trim().replace(/^'/, "");
  if (SCI.test(v)) return "scientific";
  if (EMAIL.test(v)) return "email";
  if (URL_RE.test(v)) return "url";
  if (BOOL.test(v)) return "boolean";
  if (DATE.test(v)) return "date";
  const digits = v.replace(/\D/g, "").length;
  // A leading + or 00/0 with enough digits, or spaced/dashed digit groups, reads as a phone number.
  if (PHONE.test(v) && digits >= 7 && (/^\+|^00|^0\d/.test(v) || /[\s\-()]/.test(v))) return "phone";
  if (INT.test(v)) return "integer";
  if (DEC.test(v)) return "decimal";
  return "text";
}

export function createAnalyzer(headers: string[]) {
  const width = headers.length;
  const cols = headers.map((header) => ({
    header,
    filled: 0,
    classes: {} as Partial<Record<ValueClass, number>>,
    distinct: new Set<string>(),
    distinctCapped: false,
    maxLength: 0,
    scientific: 0,
    leadingApostrophe: 0,
    untrimmed: 0,
    mojibake: 0,
    invalidChars: 0,
    samples: [] as string[],
  }));
  let rowCount = 0;
  let emptyRows = 0;
  let mismatches = 0;
  let parseErrors = 0;

  return {
    addRow(fields: string[]) {
      rowCount++;
      if (fields.every((v) => v.trim() === "")) {
        emptyRows++;
        return;
      }
      if (fields.length !== width) mismatches++;
      const n = Math.min(fields.length, width);
      for (let i = 0; i < n; i++) {
        const v = fields[i];
        if (v.trim() === "") continue;
        const c = cols[i];
        c.filled++;
        const cls = classify(v);
        c.classes[cls] = (c.classes[cls] ?? 0) + 1;
        if (cls === "scientific") c.scientific++;
        if (v.startsWith("'")) c.leadingApostrophe++;
        if (v !== v.trim()) c.untrimmed++;
        if (MOJIBAKE.test(v)) c.mojibake++;
        if (v.includes("�")) c.invalidChars++;
        if (v.length > c.maxLength) c.maxLength = v.length;
        if (!c.distinctCapped) {
          c.distinct.add(v);
          if (c.distinct.size > MAX_DISTINCT) {
            c.distinctCapped = true;
            c.distinct.clear();
          }
        }
        if (c.samples.length < SAMPLE_VALUES && !c.samples.includes(v)) c.samples.push(v);
      }
    },
    addParseError() {
      parseErrors++;
    },
    /** Up to five example values per column, for the mapping screen only. */
    samples(): string[][] {
      return cols.map((c) => [...c.samples]);
    },
    finish(meta: { delimiter: string; hadBom: boolean; durationMs: number }): FileAnalysis {
      const columns: ColumnStats[] = cols.map((c) => {
        const entries = Object.entries(c.classes) as Array<[ValueClass, number]>;
        entries.sort((a, b) => b[1] - a[1]);
        const inferred = c.filled === 0 ? "empty" : entries[0][1] / c.filled >= 0.9 ? entries[0][0] : "mixed";
        return {
          header: c.header,
          filled: c.filled,
          classes: c.classes,
          inferred,
          distinct: c.distinctCapped ? MAX_DISTINCT : c.distinct.size,
          distinctCapped: c.distinctCapped,
          maxLength: c.maxLength,
          scientific: c.scientific,
          leadingApostrophe: c.leadingApostrophe,
          untrimmed: c.untrimmed,
          mojibake: c.mojibake,
          invalidChars: c.invalidChars,
        };
      });
      return {
        version: 1,
        delimiter: meta.delimiter,
        encoding: meta.hadBom ? "utf-8-bom" : "utf-8",
        headers,
        rowCount,
        emptyRows,
        fieldCountMismatches: mismatches,
        parseErrors,
        columns,
        issues: findIssues(headers, columns, { rowCount, emptyRows, mismatches, parseErrors }),
        durationMs: Math.round(meta.durationMs),
      };
    },
  };
}

function findIssues(headers: string[], columns: ColumnStats[], t: { rowCount: number; emptyRows: number; mismatches: number; parseErrors: number }): Issue[] {
  const issues: Issue[] = [];
  const idx = (pred: (i: number) => boolean) => headers.map((_, i) => i).filter(pred);

  const blank = idx((i) => headers[i].trim() === "");
  if (blank.length) issues.push({ code: "blank_header", severity: "warning", count: blank.length, columns: blank, message: `${blank.length} column(s) have no header name.` });

  const seen = new Map<string, number>();
  const dups: number[] = [];
  headers.forEach((h, i) => {
    const k = h.trim().toLowerCase();
    if (!k) return;
    if (seen.has(k)) dups.push(i);
    else seen.set(k, i);
  });
  if (dups.length) issues.push({ code: "duplicate_header", severity: "warning", count: dups.length, columns: dups, message: `${dups.length} header(s) repeat an earlier column name.` });

  const untrimmed = idx((i) => headers[i] !== headers[i].trim() && headers[i].trim() !== "");
  if (untrimmed.length) issues.push({ code: "untrimmed_header", severity: "info", count: untrimmed.length, columns: untrimmed, message: "Some headers have spaces at the start or end." });

  if (t.rowCount - t.emptyRows === 0) issues.push({ code: "no_data_rows", severity: "error", count: 0, message: "The file has a header row but no data rows." });
  if (t.mismatches) issues.push({ code: "field_count_mismatch", severity: "warning", count: t.mismatches, message: `${t.mismatches} row(s) have a different number of values than the header.` });
  if (t.emptyRows) issues.push({ code: "empty_rows", severity: "info", count: t.emptyRows, message: `${t.emptyRows} completely empty row(s).` });
  if (t.parseErrors) issues.push({ code: "parse_errors", severity: "warning", count: t.parseErrors, message: `${t.parseErrors} row(s) couldn't be read cleanly (for example an unclosed quote).` });

  const sci = idx((i) => columns[i].scientific > 0);
  if (sci.length)
    issues.push({
      code: "scientific_notation",
      severity: "warning",
      count: sci.reduce((s, i) => s + columns[i].scientific, 0),
      columns: sci,
      message: "Some numbers are in scientific notation (e.g. 9.71E+11). Excel has already rounded them, so their last digits are lost and can't be recovered from this file.",
    });

  const bad = idx((i) => columns[i].invalidChars > 0);
  if (bad.length)
    issues.push({
      code: "invalid_encoding",
      severity: "error",
      count: bad.reduce((s, i) => s + columns[i].invalidChars, 0),
      columns: bad,
      message: "The file contains characters that aren't valid UTF-8. Re-save it as \"CSV UTF-8\" and upload it again.",
    });

  const moji = idx((i) => columns[i].mojibake > 0);
  if (moji.length)
    issues.push({
      code: "mojibake",
      severity: "warning",
      count: moji.reduce((s, i) => s + columns[i].mojibake, 0),
      columns: moji,
      message: "Some text looks garbled (e.g. \"Ã¼\" instead of \"ü\"), usually from an earlier encoding conversion.",
    });
  return issues;
}

const isInt = (v: unknown, max = Number.MAX_SAFE_INTEGER) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

/** Server-side check of an analysis the browser sends: shape, sizes and consistency. */
export function validateAnalysis(raw: unknown): FileAnalysis | null {
  const a = raw as FileAnalysis;
  if (!a || typeof a !== "object" || a.version !== 1) return null;
  if (typeof a.delimiter !== "string" || a.delimiter.length !== 1) return null;
  if (a.encoding !== "utf-8" && a.encoding !== "utf-8-bom") return null;
  if (!Array.isArray(a.headers) || a.headers.length === 0 || a.headers.length > 2000) return null;
  if (!a.headers.every((h) => typeof h === "string" && h.length <= 500)) return null;
  if (![a.rowCount, a.emptyRows, a.fieldCountMismatches, a.parseErrors, a.durationMs].every((n) => isInt(n))) return null;
  if (a.emptyRows > a.rowCount) return null;
  if (!Array.isArray(a.columns) || a.columns.length !== a.headers.length) return null;
  for (let i = 0; i < a.columns.length; i++) {
    const c = a.columns[i];
    if (!c || c.header !== a.headers[i] || !isInt(c.filled, a.rowCount) || !isInt(c.distinct) || !isInt(c.maxLength)) return null;
    if (c.inferred !== "mixed" && c.inferred !== "empty" && !VALUE_CLASSES.includes(c.inferred)) return null;
    if (!c.classes || typeof c.classes !== "object") return null;
    for (const [k, v] of Object.entries(c.classes)) if (!VALUE_CLASSES.includes(k as ValueClass) || !isInt(v, c.filled)) return null;
    if (![c.scientific, c.leadingApostrophe, c.untrimmed, c.mojibake, c.invalidChars].every((n) => isInt(n, c.filled))) return null;
  }
  if (!Array.isArray(a.issues) || a.issues.length > 50) return null;
  for (const i of a.issues) if (!i || typeof i.code !== "string" || typeof i.message !== "string" || i.message.length > 500 || !isInt(i.count)) return null;
  return a;
}
