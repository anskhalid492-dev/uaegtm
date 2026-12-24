// The sample download drawn as the spreadsheet it opens as (product pages C-111, professional pages C-121).
// Rows are fictional. Contact cells are either "on file (hidden)" (shown as a Hidden chip), a masked value
// built from a reserved example domain (shown with a lock), or "not on file". Never real values.
import { Download, FileSpreadsheet, Lock } from "lucide-react";

const csvHref = (rows: string[][]) =>
  `data:text/csv;charset=utf-8,${encodeURIComponent(rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n"))}`;

/** The sample download, drawn as the spreadsheet it opens as. */
export function SampleSheet({ name, csv }: { name: string; csv: string[][] }) {
  const [, header, ...rows] = csv;
  const letters = header.map((_, i) => String.fromCharCode(65 + i));
  return (
    <figure className="overflow-hidden rounded-[22px] border border-black/10 bg-white shadow-[0_2px_6px_-2px_rgb(48_52_45/0.12),0_40px_80px_-40px_rgb(48_52_45/0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] bg-[#FBF8F2] px-4 py-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-olive text-cream"><FileSpreadsheet size={16} /></span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold text-black">{name}</span>
            <span className="block text-[11.5px] text-cream-muted">Fictional records · contact values never included</span>
          </span>
        </span>
        <a href={csvHref(csv)} download={name} className="pill pill-olive"><Download size={15} aria-hidden />Download sample CSV</a>
      </div>
      <div tabIndex={0} role="region" aria-label="Sample records (fictional)" className="relative overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-[12.5px]">
          <caption className="sr-only">Sample records, fictional demonstration data</caption>
          <thead>
            <tr aria-hidden className="bg-[#F6F3EC] text-[10.5px] font-semibold text-cream-muted">
              <td className="w-9 border-b border-r border-black/[0.08]" />
              {letters.map((l) => <td key={l} className="border-b border-r border-black/[0.08] px-3 py-1 text-center">{l}</td>)}
            </tr>
            <tr>
              <td aria-hidden className="border-b border-r border-black/[0.08] bg-[#F6F3EC] text-center text-[10.5px] font-semibold text-cream-muted">1</td>
              {header.map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b border-r border-black/[0.08] bg-sage-faint px-3 py-2 font-semibold text-olive-dark">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td aria-hidden className="border-b border-r border-black/[0.08] bg-[#F6F3EC] text-center text-[10.5px] font-semibold text-cream-muted">{i + 2}</td>
                {r.map((v, j) => (
                  <td key={j} className="whitespace-nowrap border-b border-r border-black/[0.08] px-3 py-2 text-black">
                    {v === "on file (hidden)" ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-sage-faint px-1.5 py-0.5 text-[11px] font-semibold text-olive-dark"><Lock size={10} aria-hidden />Hidden</span>
                    ) : v.includes("•") ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[12px] text-olive-dark"><Lock size={10} aria-hidden className="shrink-0" />{v}<span className="sr-only"> (masked)</span></span>
                    ) : v === "not on file" ? (
                      <span className="text-cream-muted">Not on file</span>
                    ) : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

