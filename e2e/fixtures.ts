// Synthetic sample files for the end-to-end tests. Made-up businesses and people only.
import { strToU8, zipSync } from "fflate";

/** Local-business CSV: 36 unique businesses, 2 duplicates, 1 row without a name, 3 Excel-damaged phones, blank lines. */
export function localCsv() {
  const header = "Name,Phone,Website,State,Category,Email 1,International Phone,Logo URL";
  const rows: string[] = [];
  for (let i = 1; i <= 36; i++) {
    const name = i % 5 === 0 ? `نادي اختبار ${i}` : `Test Gym ${i}`;
    rows.push(
      [
        name,
        `04 ${String(200 + i)} ${String(3000 + i)}`,
        i % 2 === 0 ? `testgym${i}.example` : "",
        i % 3 === 0 ? "Sharjah" : "Dubai",
        i % 4 === 0 ? "Fitness center" : "Gym",
        i % 3 === 0 ? `info${i}@testgym.example` : "",
        i <= 3 ? `9.7150${i}E+11` : "",
        `https://logo.example/${i}.png`,
      ].join(","),
    );
  }
  rows.push(rows[0], rows[1]); // duplicates
  rows.push(",04 299 9999,,Dubai,Gym,,,"); // no name → rejected
  return [header, ...rows.slice(0, 20), "", ...rows.slice(20), "", ""].join("\n");
}
// Values left out are counted on every row, duplicates included: the 2 duplicates copy rows 1–2, which carry damaged phones (3 + 2).
export const LOCAL_EXPECTED = { dataRows: 39, valid: 36, duplicates: 2, rejected: 1, valuesLeftOut: 5 };

/** B2B workbook (.xlsx) with 10 people; one phone in North American format. */
export function b2bXlsx(): Buffer {
  const header = ["First Name", "Last Name", "Title", "Company", "Email", "Company Phone"];
  const people = Array.from({ length: 10 }, (_, i) => [`Person${i + 1}`, `Test`, "Director", `Example Co ${i + 1} LLC`, `person${i + 1}@example.com`, i === 0 ? "(212) 352-3200" : `+971 4 3${String(10 + i)} 5555`]);
  const strings: string[] = [];
  const idx = (s: string) => (strings.includes(s) ? strings.indexOf(s) : strings.push(s) - 1);
  const col = (n: number) => String.fromCharCode(65 + n);
  const xmlRows = [header, ...people]
    .map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => `<c r="${col(ci)}${ri + 1}" t="s"><v>${idx(v)}</v></c>`).join("")}</row>`)
    .join("");
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return Buffer.from(
    zipSync({
      "[Content_Types].xml": strToU8("<Types/>"),
      "xl/workbook.xml": strToU8('<workbook xmlns:r="r"><sheets><sheet name="People" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
      "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData>${xmlRows}</sheetData></worksheet>`),
      "xl/sharedStrings.xml": strToU8(`<sst>${strings.map((s) => `<si><t>${esc(s)}</t></si>`).join("")}</sst>`),
    }),
  );
}
