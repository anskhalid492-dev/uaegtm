import { existsSync, readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { beforeEach, describe, expect, it } from "vitest";
import { listAudit } from "../audit/log";
import { createTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { createSource } from "../data-sources/repo";
import { classify, createAnalyzer, validateAnalysis, type FileAnalysis } from "./analyze";
import { CsvStreamParser, detectDelimiter, parseCsv } from "./csv-stream";
import { initialFileMapping, toTemplate } from "./mapping";
import { createJob, getJob } from "./repo";
import {
  cancelJob,
  checkNewFile,
  completeUpload,
  expectedPartSize,
  finishUploads,
  listFileRows,
  MAX_CSV_BYTES,
  MAX_XLSX_BYTES,
  partCount,
  removeFile,
  startFileUpload,
  uploadedParts,
  uploadPart,
  type BucketLike,
} from "./uploads";
import { listTemplates, saveAnalysis, saveMapping, saveTemplate, startAnalysis } from "./workflow";
import { columnIndex, csvField, decodeXml, excelSerialToIso, isDateFormat, xlsxToCsv } from "./xlsx";

const admin = { email: "support@munchreach.com", ip: "203.0.113.7" };
const MB = 1024 * 1024;

// In-memory stand-in for an R2 bucket with multipart uploads.
function fakeBucket() {
  const objects = new Map<string, number>();
  const uploads = new Map<string, { key: string; parts: Map<number, number> }>();
  let n = 0;
  const size = (v: ReadableStream | ArrayBuffer | Uint8Array) => (v instanceof ArrayBuffer ? v.byteLength : v instanceof Uint8Array ? v.length : 0);
  const bucket: BucketLike & { objects: typeof objects; uploads: typeof uploads; corrupt?: boolean } = {
    objects,
    uploads,
    async createMultipartUpload(key) {
      const id = `up-${++n}`;
      uploads.set(id, { key, parts: new Map() });
      return { uploadId: id };
    },
    resumeMultipartUpload(key, uploadId) {
      return {
        async uploadPart(partNumber, value) {
          uploads.get(uploadId)!.parts.set(partNumber, size(value));
          return { partNumber, etag: `etag-${partNumber}` };
        },
        async complete(parts) {
          const u = uploads.get(uploadId)!;
          const total = parts.reduce((s, p) => s + u.parts.get(p.partNumber)!, 0);
          objects.set(key, bucket.corrupt ? total - 1 : total);
          uploads.delete(uploadId);
        },
        async abort() {
          uploads.delete(uploadId);
        },
      };
    },
    async head(key) {
      return objects.has(key) ? { size: objects.get(key)! } : null;
    },
    async delete(key) {
      objects.delete(key);
    },
  };
  return bucket;
}

let db: Db;
let bucket: ReturnType<typeof fakeBucket>;
beforeEach(() => {
  db = createTestDb();
  bucket = fakeBucket();
});

async function draftJob(product: "b2b" | "local" = "local") {
  const s = await createSource(db, {
    name: `Source ${Math.random()}`,
    product,
    description: null,
    owner: "Team",
    collectionMethod: "Test",
    collectedOn: null,
    usagePermission: "pending",
    usageNotes: null,
    publishAllowed: false,
    refreshCadence: "one_off",
    status: "active",
  }, admin);
  if (!s.ok) throw new Error();
  const j = await createJob(db, s.source.id, admin);
  if (!j.ok) throw new Error();
  return { job: j.job, sourceId: s.source.id };
}

/** Uploads a whole file of `size` bytes through the real part logic. */
async function upload(jobId: string, name: string, size: number, extra: { kind?: "original" | "converted"; derivedFrom?: string } = {}) {
  const v = checkNewFile({ name, size, kind: extra.kind ?? "original", derivedFrom: extra.derivedFrom });
  if (!v.ok) throw new Error(v.error);
  const s = await startFileUpload(db, bucket, jobId, v.value, admin);
  if (!s.ok) throw new Error(s.error);
  for (let p = 1; p <= s.parts; p++) {
    const len = expectedPartSize(size, p);
    expect(await uploadPart(db, bucket, jobId, s.fileId, p, new Uint8Array(len), len)).toEqual({ ok: true });
  }
  expect(await completeUpload(db, bucket, jobId, s.fileId, "a".repeat(64), admin)).toEqual({ ok: true });
  return s.fileId;
}

describe("upload rules", () => {
  it("plans parts of 10 MB with a shorter last part", () => {
    expect(partCount(1)).toBe(1);
    expect(partCount(10 * MB)).toBe(1);
    expect(partCount(25 * MB)).toBe(3);
    expect(expectedPartSize(25 * MB, 1)).toBe(10 * MB);
    expect(expectedPartSize(25 * MB, 3)).toBe(5 * MB);
    expect(expectedPartSize(25 * MB, 4)).toBe(-1);
  });

  it("accepts CSV up to 1 GB and XLSX up to 100 MB, nothing else", () => {
    expect(checkNewFile({ name: "a.csv", size: MAX_CSV_BYTES, kind: "original" }).ok).toBe(true);
    expect(checkNewFile({ name: "a.csv", size: MAX_CSV_BYTES + 1, kind: "original" }).ok).toBe(false);
    expect(checkNewFile({ name: "A.XLSX", size: MAX_XLSX_BYTES, kind: "original" }).ok).toBe(true);
    expect(checkNewFile({ name: "a.xlsx", size: MAX_XLSX_BYTES + 1, kind: "original" }).ok).toBe(false);
    expect(checkNewFile({ name: "a.xls", size: 10, kind: "original" }).ok).toBe(false);
    expect(checkNewFile({ name: "a.csv", size: 0, kind: "original" }).ok).toBe(false);
    expect(checkNewFile({ name: "bad\nname.csv", size: 5, kind: "original" }).ok).toBe(false);
    expect(checkNewFile({ name: "a.csv", size: 5, kind: "converted" }).ok).toBe(false);
  });
});

describe("chunked uploads", () => {
  it("stores parts privately, resumes, verifies and audits", async () => {
    const { job } = await draftJob();
    const v = checkNewFile({ name: "big.csv", size: 25 * MB, kind: "original" });
    if (!v.ok) throw new Error();
    const s = await startFileUpload(db, bucket, job.id, v.value, admin);
    if (!s.ok) throw new Error();
    expect(s).toMatchObject({ parts: 3, partSize: 10 * MB });

    // Wrong length and wrong part number are refused.
    expect(await uploadPart(db, bucket, job.id, s.fileId, 1, new Uint8Array(5), 5)).toMatchObject({ ok: false, status: 400 });
    expect(await uploadPart(db, bucket, job.id, s.fileId, 9, new Uint8Array(5), 5)).toMatchObject({ ok: false, status: 400 });

    await uploadPart(db, bucket, job.id, s.fileId, 1, new Uint8Array(10 * MB), 10 * MB);
    await uploadPart(db, bucket, job.id, s.fileId, 3, new Uint8Array(5 * MB), 5 * MB);
    expect(await uploadedParts(db, s.fileId)).toEqual([1, 3]);
    expect(await completeUpload(db, bucket, job.id, s.fileId, "b".repeat(64), admin)).toMatchObject({ ok: false, status: 409 });

    // Resume: send only the missing part. Re-sending a part is harmless.
    await uploadPart(db, bucket, job.id, s.fileId, 2, new Uint8Array(10 * MB), 10 * MB);
    await uploadPart(db, bucket, job.id, s.fileId, 2, new Uint8Array(10 * MB), 10 * MB);
    expect(await completeUpload(db, bucket, job.id, s.fileId, "not-a-hash", admin)).toMatchObject({ ok: false, status: 400 });
    expect(await completeUpload(db, bucket, job.id, s.fileId, "b".repeat(64), admin)).toEqual({ ok: true });
    expect(await completeUpload(db, bucket, job.id, s.fileId, "b".repeat(64), admin)).toEqual({ ok: true }); // repeat is fine

    const [file] = await listFileRows(db, job.id);
    expect(file).toMatchObject({ status: "uploaded", sha256: "b".repeat(64), upload_id: null });
    expect(file.r2_key).toBe(`imports/${job.id}/${s.fileId}/original.csv`);
    expect(bucket.objects.get(file.r2_key)).toBe(25 * MB);
    expect(await uploadedParts(db, s.fileId)).toEqual([]);
    const actions = (await listAudit(db)).rows.map((r) => r.action);
    expect(actions).toContain("import_file.upload_started");
    expect(actions).toContain("import_file.uploaded");
  });

  it("removes a file whose stored size doesn't match", async () => {
    const { job } = await draftJob();
    bucket.corrupt = true;
    const v = checkNewFile({ name: "a.csv", size: 100, kind: "original" });
    if (!v.ok) throw new Error();
    const s = await startFileUpload(db, bucket, job.id, v.value, admin);
    if (!s.ok) throw new Error();
    await uploadPart(db, bucket, job.id, s.fileId, 1, new Uint8Array(100), 100);
    expect(await completeUpload(db, bucket, job.id, s.fileId, "c".repeat(64), admin)).toMatchObject({ ok: false, status: 409 });
    expect((await listFileRows(db, job.id))[0].status).toBe("failed");
    expect(bucket.objects.size).toBe(0);
  });

  it("links a converted CSV to its Excel file and removes both together", async () => {
    const { job } = await draftJob();
    const xlsx = await upload(job.id, "people.xlsx", 2000);
    expect(await finishUploads(db, job.id, admin)).toMatchObject({ ok: false, status: 409 }); // CSV missing
    const csv = await upload(job.id, "people.csv", 1500, { kind: "converted", derivedFrom: xlsx });
    const dup = checkNewFile({ name: "again.csv", size: 10, kind: "converted", derivedFrom: xlsx });
    if (!dup.ok) throw new Error();
    expect(await startFileUpload(db, bucket, job.id, dup.value, admin)).toMatchObject({ ok: false, status: 409 });

    await removeFile(db, bucket, job.id, xlsx, admin);
    const rows = await listFileRows(db, job.id);
    expect(rows.find((r) => r.id === csv)?.status).toBe("cancelled");
    expect(bucket.objects.size).toBe(0);
  });

  it("finishes uploads only when everything is in, then locks the file list", async () => {
    const { job } = await draftJob();
    expect(await finishUploads(db, job.id, admin)).toMatchObject({ ok: false, status: 400 });
    await upload(job.id, "a.csv", 100);
    expect(await finishUploads(db, job.id, admin)).toEqual({ ok: true });
    expect((await getJob(db, job.id))?.status).toBe("uploaded");
    const late = checkNewFile({ name: "late.csv", size: 10, kind: "original" });
    if (!late.ok) throw new Error();
    expect(await startFileUpload(db, bucket, job.id, late.value, admin)).toMatchObject({ ok: false, status: 409 });
  });

  it("cancelling a job aborts uploads and deletes stored files", async () => {
    const { job } = await draftJob();
    await upload(job.id, "a.csv", 100);
    const v = checkNewFile({ name: "b.csv", size: 100, kind: "original" });
    if (!v.ok) throw new Error();
    await startFileUpload(db, bucket, job.id, v.value, admin);
    expect(await cancelJob(db, bucket, job.id, admin)).toEqual({ ok: true });
    expect(bucket.objects.size).toBe(0);
    expect(bucket.uploads.size).toBe(0);
    expect((await getJob(db, job.id))?.status).toBe("cancelled");
  });
});

describe("analysis", () => {
  it("classifies values", () => {
    expect(classify("9.71501E+11")).toBe("scientific");
    expect(classify("info@example.ae")).toBe("email");
    expect(classify("https://uaegtm.com")).toBe("url");
    expect(classify("+971 50 123 4567")).toBe("phone");
    expect(classify("'+971501234567")).toBe("phone");
    expect(classify("04 123 4567")).toBe("phone");
    expect(classify("12345")).toBe("integer");
    expect(classify("4.75")).toBe("decimal");
    expect(classify("2026-12-12")).toBe("date");
    expect(classify("TRUE")).toBe("boolean");
    expect(classify("Gym")).toBe("text");
  });

  it("summarises columns and flags real-world problems", () => {
    const a = createAnalyzer(["Name", "Phone", "Name ", ""]);
    a.addRow(["Gym A", "9.71501E+11", "x", ""]);
    a.addRow(["Café Ã¼", "'+971501234567", "y", ""]);
    a.addRow(["", "", "", ""]);
    a.addRow(["Gym C", "+971 4 123 4567"]);
    a.addRow(["Bad �", "+971501112222", "z", "", "extra"]);
    const r = a.finish({ delimiter: ",", hadBom: true, durationMs: 12.4 });
    expect(r).toMatchObject({ rowCount: 5, emptyRows: 1, fieldCountMismatches: 2, encoding: "utf-8-bom", durationMs: 12 });
    expect(r.columns[0]).toMatchObject({ filled: 4, mojibake: 1, invalidChars: 1, inferred: "text" });
    expect(r.columns[1]).toMatchObject({ filled: 4, scientific: 1, leadingApostrophe: 1, inferred: "mixed" });
    expect(r.columns[3].inferred).toBe("empty");
    expect(r.issues.map((i) => i.code).sort()).toEqual(
      ["blank_header", "duplicate_header", "empty_rows", "field_count_mismatch", "invalid_encoding", "mojibake", "scientific_notation", "untrimmed_header"].sort(),
    );
    expect(a.samples()[0]).toEqual(["Gym A", "Café Ã¼", "Gym C", "Bad �"]);
    expect(validateAnalysis(JSON.parse(JSON.stringify(r)))).not.toBeNull();
  });

  it("caps distinct counting and rejects malformed or inconsistent results", () => {
    const a = createAnalyzer(["id"]);
    for (let i = 0; i < 10_005; i++) a.addRow([String(i)]);
    const r = a.finish({ delimiter: ",", hadBom: false, durationMs: 1 });
    expect(r.columns[0]).toMatchObject({ distinct: 10_000, distinctCapped: true });
    expect(validateAnalysis({ ...r, version: 2 })).toBeNull();
    expect(validateAnalysis({ ...r, columns: [{ ...r.columns[0], filled: 999_999 }] })).toBeNull();
    expect(validateAnalysis({ ...r, headers: ["other"] })).toBeNull();
    expect(validateAnalysis(null)).toBeNull();
  });
});

// A tiny but realistic workbook: shared + inline strings, a date style, a boolean,
// a formula, a skipped row and trailing formatted-but-empty rows.
function makeXlsx(opts: { extraSheet?: boolean } = {}) {
  const sheet = `<?xml version="1.0"?><worksheet><sheetData>
<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Open &amp; Verified</t></is></c><c r="D1" t="s"><v>2</v></c></row>
<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" s="1"><v>46000</v></c><c r="C2" t="b"><v>1</v></c><c r="D2"><v>971501234567</v></c></row>
<row r="4"><c r="A4" t="str"><f>A2</f><v>Gym, "B"</v></c><c r="B4" s="2"><v>46000.5</v></c><c r="D4"><v>4.75</v></c></row>
<row r="5" s="3" customFormat="1"/><row r="6"><c r="A6" s="3"/></row>
</sheetData></worksheet>`;
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8("<Types/>"),
    "xl/workbook.xml": strToU8(
      `<workbook xmlns:r="r"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/>${opts.extraSheet ? '<sheet name="Notes" sheetId="2" r:id="rId2" state="hidden"/>' : ""}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/>${opts.extraSheet ? '<Relationship Id="rId2" Target="worksheets/sheet2.xml"/>' : ""}</Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
    "xl/sharedStrings.xml": strToU8(
      `<sst><si><t>Name</t></si><si><t>Opened</t></si><si><r><t>Pho</t></r><r><t>ne</t></r><rPh><t>x</t></rPh></si><si><t xml:space="preserve"> Gym A </t></si></sst>`,
    ),
    "xl/styles.xml": strToU8(
      `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="0"/></cellXfs></styleSheet>`,
    ),
  };
  if (opts.extraSheet) files["xl/worksheets/sheet2.xml"] = strToU8("<worksheet><sheetData/></worksheet>");
  return zipSync(files);
}

describe("xlsx → csv", () => {
  it("helpers", () => {
    expect(columnIndex("A1")).toBe(0);
    expect(columnIndex("AB12")).toBe(27);
    expect(decodeXml("a &lt;b&gt; &#233; &#x41; _x000D_")).toBe("a <b> é A \r");
    expect(isDateFormat("dd/mm/yyyy")).toBe(true);
    expect(isDateFormat('"Total: "0.00')).toBe(false);
    expect(isDateFormat("[Red]#,##0")).toBe(false);
    expect(isDateFormat("[h]:mm")).toBe(true);
    expect(excelSerialToIso(46000, false)).toBe("2025-12-09");
    expect(excelSerialToIso(0.5, false)).toBe("12:00:00");
    expect(csvField('a "q", b')).toBe('"a ""q"", b"');
    expect(csvField(" pad")).toBe('" pad"');
  });

  it("converts values faithfully and drops trailing empty rows", () => {
    let csv = "";
    const r = xlsxToCsv(makeXlsx(), (c) => (csv += c));
    expect(r).toMatchObject({ sheetName: "Data", rows: 4, columns: 4, warnings: [] });
    expect(csv).toBe(
      // Row 3 is absent from the sheet, so it becomes a blank line (counted as an empty row by analysis).
      ["Name,Opened,Open & Verified,Phone", '" Gym A ",2025-12-09,TRUE,971501234567', "", '"Gym, ""B""",2025-12-09 12:00:00,,4.75', ""].join("\n"),
    );
  });

  it("warns about extra sheets and rejects non-workbooks", () => {
    const r = xlsxToCsv(makeXlsx({ extraSheet: true }), () => undefined);
    expect(r.warnings[0]).toMatch(/2 sheets \(1 hidden\)/);
    expect(() => xlsxToCsv(new Uint8Array([1, 2, 3]), () => undefined)).toThrow(/couldn't be opened/);
  });

  const SAMPLE = "/mnt/user-data/uploads/b6e41413-United_Arab_Emirates__UAE_1.50_Lac_Updated.xlsx";
  it.skipIf(!existsSync(SAMPLE))("converts the founder's B2B sample: 70 rows × 26 columns", () => {
    let csv = "";
    const r = xlsxToCsv(new Uint8Array(readFileSync(SAMPLE)), (c) => (csv += c));
    expect(r).toMatchObject({ rows: 71, columns: 26 });
    const rows = parseCsv(csv).rows;
    expect(rows).toHaveLength(71);
    expect(rows[0][0]).toBe("First Name");
  });
});

describe("analysis → mapping → templates", () => {
  const analysisFor = (headers: string[], rows: string[][]): FileAnalysis => {
    const a = createAnalyzer(headers);
    rows.forEach((r) => a.addRow(r));
    return a.finish({ delimiter: ",", hadBom: false, durationMs: 1 });
  };

  it("walks a job from upload to a saved mapping and template", async () => {
    const { job, sourceId } = await draftJob("local");
    const f1 = await upload(job.id, "gyms.csv", 100);
    await finishUploads(db, job.id, admin);

    // Analysis can't be saved before it starts; malformed results are refused.
    const analysis = analysisFor(["Name", "Phone", "Logo URL"], [["Gym", "+971501234567", "x"]]);
    expect(await saveAnalysis(db, job.id, f1, analysis, admin)).toMatchObject({ ok: false, status: 409 });
    expect(await startAnalysis(db, job.id, admin)).toEqual({ ok: true });
    expect(await startAnalysis(db, job.id, admin)).toEqual({ ok: true });
    expect(await saveAnalysis(db, job.id, f1, { nope: 1 }, admin)).toMatchObject({ ok: false, status: 400 });
    expect(await saveAnalysis(db, job.id, f1, analysis, admin)).toEqual({ ok: true, allDone: true });
    expect(await getJob(db, job.id)).toMatchObject({ status: "mapping", rowsTotal: 1 });

    const mapping = initialFileMapping("local", analysis.headers);
    expect(await saveMapping(db, job.id, { files: { [f1]: { columns: mapping.columns.slice(1) } } }, admin)).toMatchObject({ ok: false, status: 400 });
    expect(await saveMapping(db, job.id, { files: { [f1]: mapping } }, admin)).toEqual({ ok: true });

    const t1 = await saveTemplate(db, { sourceId, name: "Gyms", mapping: toTemplate(mapping) }, admin);
    const t2 = await saveTemplate(db, { sourceId, name: "Gyms", mapping: toTemplate(mapping) }, admin);
    expect(t1.ok && t1.template.version).toBe(1);
    expect(t2.ok && t2.template.version).toBe(2);
    const list = await listTemplates(db, "local");
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Gyms", version: 2 });
    expect(await saveTemplate(db, { sourceId, name: "", mapping: toTemplate(mapping) }, admin)).toMatchObject({ ok: false, status: 400 });
    expect(await saveTemplate(db, { sourceId, name: "x", mapping: { catalogVersion: 1, columns: [] } }, admin)).toMatchObject({ ok: false, status: 400 });
  });

  it("waits for every analysable file before moving to mapping (Excel originals are skipped)", async () => {
    const { job } = await draftJob("b2b");
    const csv = await upload(job.id, "a.csv", 100);
    const xlsx = await upload(job.id, "b.xlsx", 100);
    const conv = await upload(job.id, "b.csv", 90, { kind: "converted", derivedFrom: xlsx });
    await finishUploads(db, job.id, admin);
    await startAnalysis(db, job.id, admin);
    const a = analysisFor(["Email"], [["a@b.co"]]);
    expect(await saveAnalysis(db, job.id, xlsx, a, admin)).toMatchObject({ ok: false, status: 404 });
    expect(await saveAnalysis(db, job.id, csv, a, admin)).toEqual({ ok: true, allDone: false });
    expect((await getJob(db, job.id))?.status).toBe("analyzing");
    expect(await saveAnalysis(db, job.id, conv, a, admin)).toEqual({ ok: true, allDone: true });
    expect((await getJob(db, job.id))?.status).toBe("mapping");
  });
});

describe("streaming CSV parser", () => {
  it("handles quotes, escaped quotes, embedded delimiters and line breaks, and all line endings", () => {
    const { rows, errors } = parseCsv('a,"b ""q"", c","line1\r\nline2"\r\n1,2,3\r4,,6\n"",x,\n');
    expect(rows).toEqual([
      ["a", 'b "q", c', "line1\r\nline2"],
      ["1", "2", "3"],
      ["4", "", "6"],
      ["", "x", ""],
    ]);
    expect(errors).toBe(0);
  });

  it("gives the same rows however the text is chunked", () => {
    const text = 'name,city\n"Gym, ""A""",دبي\r\nمركز,"Abu\nDhabi"\n';
    const whole = parseCsv(text).rows;
    for (let size = 1; size <= 7; size++) {
      const p = new CsvStreamParser(",");
      const rows: string[][] = [];
      for (let i = 0; i < text.length; i += size) rows.push(...p.push(text.slice(i, i + size)));
      rows.push(...p.end());
      expect(rows).toEqual(whole);
    }
  });

  it("keeps a final row without newline, counts stray and unclosed quotes", () => {
    expect(parseCsv("a,b\n1,2").rows).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a\n").rows).toEqual([["a"]]);
    expect(parseCsv('ab"c,d\n').errors).toBe(1);
    const unclosed = parseCsv('a,"open\n1,2');
    expect(unclosed.errors).toBe(1);
    expect(unclosed.rows).toEqual([["a", "open\n1,2"]]);
    expect(parseCsv("").rows).toEqual([]);
  });

  it("detects the delimiter", () => {
    expect(detectDelimiter("a,b,c\n1,2,3\n")).toBe(",");
    expect(detectDelimiter("a;b;c\n1;2,5;3\n")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2\n")).toBe("\t");
    expect(detectDelimiter("just one column\nvalue\n")).toBe(",");
  });
});

const LOCAL_SAMPLE = "/mnt/user-data/uploads/5b80f335-UAE_fitness_centers.csv";
describe.skipIf(!existsSync(LOCAL_SAMPLE))("founder's local business sample", () => {
  it("analyses 34 rows × 83 columns and flags the Excel-damaged numbers", () => {
    const text = new TextDecoder().decode(readFileSync(LOCAL_SAMPLE));
    const { rows } = parseCsv(text, detectDelimiter(text.slice(0, 65536)));
    const a = createAnalyzer(rows[0]);
    rows.slice(1).forEach((r) => a.addRow(r));
    const r = a.finish({ delimiter: ",", hadBom: false, durationMs: 0 });
    expect(r.headers).toHaveLength(83);
    expect(r.rowCount - r.emptyRows).toBe(34);
    const sci = r.issues.find((i) => i.code === "scientific_notation");
    expect(sci?.columns?.map((c) => r.headers[c])).toEqual(expect.arrayContaining(["CID", "Owner ID", "International Phone"]));
    expect(r.issues.find((i) => i.code === "invalid_encoding")).toBeUndefined();
  });
});
