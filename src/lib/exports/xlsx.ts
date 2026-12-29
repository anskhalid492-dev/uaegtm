// Styled Excel (.xlsx) exports in the brand palette (C-154). The same rows as the CSV, written as
// a streamed zip: the sheet is compressed batch by batch while it downloads, and nothing is stored
// (C-56). Cells are inline strings or numbers, never formulas, so no formula-injection prefix is
// needed: a spreadsheet shows "=cmd" as text in an inline-string cell.
//
// Look (approved palette, C-102): header row Olive Forest #244B3B with Cream #F5EFE3 bold text,
// body Warm Charcoal #30342D, every other row a light Sage tint, Sage hairlines, frozen header,
// filters on every column, widths by column, printed landscape one page wide.

import { Deflate } from "fflate";

export type XlsxCell = string | number | null | undefined;

const OLIVE = "FF244B3B";
const CREAM = "FFF5EFE3";
const CHARCOAL = "FF30342D";
const SAGE = "FFDCE5D5";
const SAGE_TINT = "FFF2F5EF"; // Sage at ~40% on white, for banded rows

const enc = new TextEncoder();

/** Characters XML 1.0 can't hold are dropped; the rest is escaped. */
export function xmlText(s: string): string {
  return s
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A1-style column letters: 0 → A, 25 → Z, 26 → AA. */
export function columnName(i: number): string {
  let n = i + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// Widths (in characters) by header; anything else gets a width from its header's length.
const WIDTH: Record<string, number> = {
  "UAEGTM ID": 20,
  "Full name": 26,
  "First name": 16,
  "Last name": 18,
  Title: 32,
  Seniority: 14,
  Function: 18,
  Company: 30,
  "Company domain": 24,
  Name: 30,
  "Business name": 32,
  Domain: 24,
  Website: 30,
  Industry: 26,
  Category: 24,
  Employees: 12,
  Size: 14,
  Founded: 10,
  City: 16,
  Area: 20,
  Emirate: 16,
  Country: 18,
  Email: 32,
  "General email": 30,
  "Direct phone": 18,
  "Main phone": 18,
};
const widthOf = (h: string) => WIDTH[h] ?? Math.min(40, Math.max(12, h.length + 4));

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
const WORKBOOK_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
// Style ids used below: 0 default, 1 header, 2 body, 3 body (banded), 4 number, 5 number (banded).
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="${CHARCOAL}"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="${CREAM}"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="${OLIVE}"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="${SAGE_TINT}"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="${SAGE}"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;


// --- A minimal streaming zip (deflate + data descriptors). fflate's own Zip writes a different
// "general purpose" flag in the central directory than in the local headers when it streams, and
// strict readers (LibreOffice) refuse such files (2026-12-29); here both always match.
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(crc: number, data: Uint8Array): number {
  let c = ~crc >>> 0;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}
const FLAGS = 0x0008 | 0x0800; // sizes in a data descriptor; UTF-8 names
const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff];
const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
// 1 Jan 2026, 00:00 in DOS time: entries carry a fixed date, never the export's contents' times.
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

type Entry = { name: Uint8Array; offset: number; crc: number; csize: number; usize: number };

export class ZipStream {
  private offset = 0;
  private entries: Entry[] = [];
  private current: { entry: Entry; deflate: Deflate } | null = null;

  constructor(private readonly emit: (chunk: Uint8Array) => void) {}

  private write(bytes: Uint8Array | number[]) {
    const b = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
    if (!b.length) return;
    this.offset += b.length;
    this.emit(b);
  }

  /** Starts a file; push its contents with `push`, ending with `final = true`. */
  open(path: string) {
    if (this.current) throw new Error("close the previous file first");
    const name = enc.encode(path);
    const entry: Entry = { name, offset: this.offset, crc: 0, csize: 0, usize: 0 };
    this.write([0x50, 0x4b, 0x03, 0x04, ...u16(20), ...u16(FLAGS), ...u16(8), ...u16(DOS_TIME), ...u16(DOS_DATE), ...u32(0), ...u32(0), ...u32(0), ...u16(name.length), ...u16(0)]);
    this.write(name);
    const deflate = new Deflate({ level: 6 }, (chunk) => {
      entry.csize += chunk.length;
      this.write(chunk);
    });
    this.current = { entry, deflate };
  }

  push(data: Uint8Array, final = false) {
    const c = this.current;
    if (!c) throw new Error("open a file first");
    c.entry.crc = crc32(c.entry.crc, data);
    c.entry.usize += data.length;
    c.deflate.push(data, final);
    if (final) {
      const e = c.entry;
      this.write([0x50, 0x4b, 0x07, 0x08, ...u32(e.crc), ...u32(e.csize), ...u32(e.usize)]);
      this.entries.push(e);
      this.current = null;
    }
  }

  file(path: string, text: string) {
    this.open(path);
    this.push(enc.encode(text), true);
  }

  /** Writes the central directory. */
  end() {
    if (this.current) throw new Error("close the last file first");
    const start = this.offset;
    for (const e of this.entries) {
      this.write([0x50, 0x4b, 0x01, 0x02, ...u16(20), ...u16(20), ...u16(FLAGS), ...u16(8), ...u16(DOS_TIME), ...u16(DOS_DATE), ...u32(e.crc), ...u32(e.csize), ...u32(e.usize), ...u16(e.name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(e.offset)]);
      this.write(e.name);
    }
    const size = this.offset - start;
    this.write([0x50, 0x4b, 0x05, 0x06, ...u16(0), ...u16(0), ...u16(this.entries.length), ...u16(this.entries.length), ...u32(size), ...u32(start), ...u16(0)]);
  }
}

/** Excel limits a sheet name to 31 characters without []:*?/\. */
const sheetName = (s: string) => s.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || "Export";

/**
 * Streams one sheet. Call `start()`, then `rows()` per batch, then `finish()`; each returns the
 * compressed bytes produced so far (possibly empty), ready to enqueue on the download stream.
 */
export class XlsxWriter {
  private zip: ZipStream;
  private started = false;
  private out: Uint8Array[] = [];
  private row = 1;

  constructor(
    private readonly headers: string[],
    private readonly name: string,
    private readonly createdAt: string,
  ) {
    this.zip = new ZipStream((chunk) => this.out.push(chunk));
  }

  private take(): Uint8Array {
    const parts = this.out;
    this.out = [];
    if (parts.length === 1) return parts[0];
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      all.set(p, at);
      at += p.length;
    }
    return all;
  }

  private small(path: string, text: string) {
    this.zip.file(path, text);
  }

  start(): Uint8Array {
    this.small("[Content_Types].xml", CONTENT_TYPES);
    this.small("_rels/.rels", ROOT_RELS);
    this.small("xl/_rels/workbook.xml.rels", WORKBOOK_RELS);
    this.small("xl/styles.xml", STYLES);
    this.small(
      "docProps/core.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlText(this.name)}</dc:title><dc:creator>UAEGTM</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${xmlText(this.createdAt)}</dcterms:created></cp:coreProperties>`,
    );
    this.zip.open("xl/worksheets/sheet1.xml");
    this.started = true;
    const cols = this.headers.map((h, i) => `<col min="${i + 1}" max="${i + 1}" width="${widthOf(h)}" customWidth="1"/>`).join("");
    const head = this.headers.map((h, i) => `<c r="${columnName(i)}1" t="inlineStr" s="1"><is><t>${xmlText(h)}</t></is></c>`).join("");
    this.zip.push(
      enc.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><tabColor rgb="${OLIVE}"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/><cols>${cols}</cols><sheetData><row r="1" ht="26" customHeight="1">${head}</row>`,
      ),
    );
    return this.take();
  }

  rows(rows: XlsxCell[][]): Uint8Array {
    if (!this.started) throw new Error("start() first");
    let xml = "";
    for (const cells of rows) {
      const r = ++this.row;
      const band = r % 2 === 1; // rows 3, 5, 7… (the first data row is plain)
      xml += `<row r="${r}">`;
      cells.forEach((v, i) => {
        if (v === null || v === undefined || v === "") return;
        const ref = `${columnName(i)}${r}`;
        if (typeof v === "number") {
          if (Number.isFinite(v)) xml += `<c r="${ref}" s="${band ? 5 : 4}"><v>${v}</v></c>`;
          return;
        }
        xml += `<c r="${ref}" t="inlineStr" s="${band ? 3 : 2}"><is><t xml:space="preserve">${xmlText(v)}</t></is></c>`;
      });
      xml += "</row>";
    }
    if (xml) this.zip.push(enc.encode(xml));
    return this.take();
  }

  finish(): Uint8Array {
    if (!this.started) throw new Error("start() first");
    const last = `${columnName(Math.max(0, this.headers.length - 1))}${Math.max(1, this.row)}`;
    this.zip.push(enc.encode(`</sheetData><autoFilter ref="A1:${last}"/><pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L${xmlText(this.name)}&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`), true);
    this.small(
      "xl/workbook.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="${xmlText(sheetName(this.name))}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${xmlText(sheetName(this.name)).replace(/'/g, "''")}'!$A$1:$${columnName(Math.max(0, this.headers.length - 1))}$${Math.max(1, this.row)}</definedName></definedNames></workbook>`,
    );
    this.zip.end();
    return this.take();
  }
}
