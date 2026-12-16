// CSV cells for customer exports (C-56). RFC 4180 quoting plus spreadsheet formula-injection
// protection (OWASP "CSV Injection"): a cell that a spreadsheet could read as a formula is prefixed
// with an apostrophe so it stays text.
//
// One deliberate exception: a phone number that is only "+" and digits (as we store them, E.164)
// can't carry a function, reference or command, so it is written unchanged and stays usable in CRMs.

const FORMULA_START = /^[=+\-@\t\r＝＋－＠]/; // incl. full-width variants
const PLAIN_PHONE = /^\+\d{7,15}$/;
const NEEDS_QUOTES = /[",\r\n]/;

export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s =
    typeof value === "number"
      ? Number.isFinite(value)
        ? String(value)
        : ""
      : value;
  // Control characters other than tab/newline have no place in an export.
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  if (FORMULA_START.test(s) && !PLAIN_PHONE.test(s)) s = `'${s}`;
  return NEEDS_QUOTES.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvLine = (cells: (string | number | null | undefined)[]) =>
  `${cells.map(csvCell).join(",")}\r\n`;

/** Excel opens UTF-8 (Arabic names) correctly only with a byte-order mark. */
export const UTF8_BOM = "﻿";
