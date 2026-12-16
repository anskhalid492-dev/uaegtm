import { describe, expect, it } from "vitest";
import { csvCell, csvLine } from "./csv";

describe("CSV cells", () => {
  it("quotes commas, quotes and line breaks (RFC 4180)", () => {
    expect(csvCell("Acme, LLC")).toBe('"Acme, LLC"');
    expect(csvCell('The "Best" Co')).toBe('"The ""Best"" Co"');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(42)).toBe("42");
    expect(csvCell("شركة الإمارات")).toBe("شركة الإمارات");
  });

  it("neutralises anything a spreadsheet could run as a formula", () => {
    for (const evil of [
      '=HYPERLINK("http://x")',
      "+cmd|' /C calc'!A0",
      "-2+3",
      "@SUM(A1)",
      "\t=1",
      "\r=1",
      "＝1+1",
      "+971 50 1x",
    ])
      expect(csvCell(evil).replace(/^"/, "")).toMatch(/^'/);
    expect(csvCell("=1,2")).toBe(`"'=1,2"`);
  });

  it("keeps plain E.164 phone numbers usable", () => {
    expect(csvCell("+971501234567")).toBe("+971501234567");
    expect(csvCell("+97145550112")).toBe("+97145550112");
  });

  it("drops control characters and ends lines with CRLF", () => {
    expect(csvCell("a\u0000b\u0007c")).toBe("abc");
    expect(csvLine(["a", "b,c", null])).toBe('a,"b,c",\r\n');
  });
});
