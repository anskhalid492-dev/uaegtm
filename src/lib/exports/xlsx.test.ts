import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { columnName, XlsxWriter, xmlText } from "./xlsx";

function build(headers: string[], batches: (string | number | null)[][][], name = "People") {
  const w = new XlsxWriter(headers, name, "2026-12-29T10:00:00.000Z");
  const parts = [w.start(), ...batches.map((b) => w.rows(b)), w.finish()];
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return unzipSync(all);
}

describe("styled Excel export (C-154)", () => {
  it("is a valid workbook with every required part", () => {
    const files = build(["UAEGTM ID", "Full name"], [[["ct_1", "Aisha Khan"]]]);
    for (const p of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml", "docProps/core.xml"]) expect(files[p]).toBeDefined();
    expect(strFromU8(files["xl/workbook.xml"])).toContain('<sheet name="People" sheetId="1" r:id="rId1"/>');
  });

  it("uses the brand palette: Olive Forest header with cream bold text, sage banding", () => {
    const styles = strFromU8(build(["A"], [])["xl/styles.xml"]);
    expect(styles).toContain('<fgColor rgb="FF244B3B"/>');
    expect(styles).toMatch(/<font><b\/><sz val="11"\/><color rgb="FFF5EFE3"\/>/);
    expect(styles).toContain('<color rgb="FF30342D"/>');
    expect(styles).toContain("FFF2F5EF");
  });

  it("freezes the header, filters every column and sizes columns", () => {
    const sheet = strFromU8(build(["UAEGTM ID", "Email", "Employees"], [[["ct_1", "a@example.com", 12], ["ct_2", null, 3]], [["ct_3", "c@example.com", 1500]]])["xl/worksheets/sheet1.xml"]);
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<autoFilter ref="A1:C4"/>');
    expect(sheet).toContain('<col min="2" max="2" width="32" customWidth="1"/>');
    expect(sheet).toMatch(/<c r="A1" t="inlineStr" s="1"><is><t>UAEGTM ID<\/t><\/is><\/c>/);
    // Numbers stay numbers; empty cells are left out; rows alternate plain/banded.
    expect(sheet).toContain('<c r="C2" s="4"><v>12</v></c>');
    expect(sheet).toContain('<c r="C3" s="5"><v>3</v></c>');
    expect(sheet).not.toContain('r="B3"');
  });

  it("keeps formula-like and Arabic text as text, escaped and never a formula", () => {
    const sheet = strFromU8(build(["Name", "Note"], [[['=HYPERLINK("http://x")', "<b>&</b>"], ["مجموعة الإمارات", "+971501234567"]]])["xl/worksheets/sheet1.xml"]);
    expect(sheet).not.toContain("<f>");
    expect(sheet).toContain("=HYPERLINK(&quot;http://x&quot;)");
    expect(sheet).toContain("&lt;b&gt;&amp;&lt;/b&gt;");
    expect(sheet).toContain("مجموعة الإمارات");
    expect(sheet).toContain(">+971501234567<");
  });

  it("drops characters XML can't hold and names columns past Z", () => {
    expect(xmlText("a\u0001b\u0008c")).toBe("abc");
    expect([0, 25, 26, 27, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "AB", "ZZ", "AAA"]);
  });

  it("an empty export is still a valid sheet with just the header", () => {
    const sheet = strFromU8(build(["UAEGTM ID", "Name"], [])["xl/worksheets/sheet1.xml"]);
    expect(sheet).toContain('<autoFilter ref="A1:B1"/>');
  });
});
