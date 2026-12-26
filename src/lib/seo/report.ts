// SEO report exports (C-142): CSV files of what the audit found and what is configured. Each file says what kind
// of data it holds (measured by the audit, detected issue, recommendation or configuration). Cells are escaped and
// formula-like values neutralised, as in every UAEGTM export.
export function csv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
