"use client";

import type { RecordColumn } from "@/lib/imports/records";

/** Wide, scrollable table of staged records with every stored column. */
export function RecordsTable({ columns, rows }: { columns: RecordColumn[]; rows: Array<{ id: number; rowNumber: number; values: string[] }> }) {
  if (rows.length === 0) return <p className="py-8 text-sm text-muted">This import hasn&apos;t written any records.</p>;
  return (
    <div className="max-h-[70vh] overflow-auto rounded border border-line">
      <table className="border-collapse text-xs">
        <caption className="sr-only">Imported records with all stored columns</caption>
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-line-strong text-left text-muted">
            <th scope="col" className="sticky left-0 z-20 bg-white px-2 py-2 font-medium">Row</th>
            {columns.map((c) => (
              <th key={`${c.kind}:${c.key}`} scope="col" className="whitespace-nowrap px-2 py-2 font-medium">
                {c.label}
                {c.kind === "extra" && <span className="ml-1 font-normal text-subtle">extra</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface/60">
              <td className="sticky left-0 bg-white px-2 py-1.5 tabular-nums text-muted">{r.rowNumber}</td>
              {r.values.map((v, i) => (
                <td key={i} className="max-w-[18rem] truncate px-2 py-1.5" title={v} dir="auto">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
