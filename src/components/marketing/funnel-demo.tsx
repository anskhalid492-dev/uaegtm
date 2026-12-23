"use client";
// "Start broad. Get specific." (C-106): four steps of one fictional search, switched by the visitor. No counts:
// each step shows a few example rows, never how many matched.
import { Check, Search } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import type { FunnelContent } from "@/lib/marketing/funnel";

export function FunnelDemo({ steps }: { steps: FunnelContent["demo"]["steps"] }) {
  const [at, setAt] = useState(0);
  const s = steps[at];
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-start">
      <ol className="grid gap-2" aria-label="Steps of the example search">
        {steps.map((st, i) => (
          <li key={st.label}>
            <button
              type="button"
              onClick={() => setAt(i)}
              aria-pressed={i === at}
              className={cx("flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive", i === at ? "border-olive bg-white" : "border-black/10 bg-transparent hover:border-black/25")}
            >
              <span aria-hidden className={cx("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold", i === at ? "bg-olive text-cream" : "bg-sage text-olive")}>{i + 1}</span>
              <span>
                <span className="block text-[15px] font-semibold text-black">{st.label}</span>
                <span className="mt-0.5 block text-sm leading-6 text-cream-muted">{st.note}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="min-w-0 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_24px_48px_-32px_rgb(48_52_45/0.45)]" aria-live="polite">
        <div className="flex items-center justify-between gap-3 border-b border-black/10 bg-cream/60 px-4 py-3">
          <span className="text-sm font-semibold text-black">Step {at + 1}: {s.label}</span>
          <span className="rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
        </div>
        <div className="p-5">
          <p className="flex h-11 items-center gap-2.5 rounded-lg border border-black/15 px-3.5 text-[15px] text-black"><Search size={16} aria-hidden className="text-olive" />{s.query}</p>
          <ul className="mt-3 flex min-h-7 flex-wrap gap-1.5" aria-label="Filters applied">
            {s.chips.length === 0 ? <li className="text-sm text-cream-muted">No filters yet</li> : s.chips.map((c) => <li key={c} className="rounded-full bg-sage px-2.5 py-1 text-xs font-semibold text-olive-dark">{c}</li>)}
          </ul>
          <ul className="mt-5 divide-y divide-black/[0.07] border-t border-black/[0.07]">
            {s.rows.map(([t, sub, picked]) => (
              <li key={t} className="flex items-center gap-3 py-3">
                <span aria-hidden className={cx("flex size-5 shrink-0 items-center justify-center rounded border", picked ? "border-olive bg-olive text-cream" : "border-black/20")}>{picked && <Check size={12} strokeWidth={3} />}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-black">{t}{picked && <span className="sr-only"> (selected)</span>}</span>
                  <span className="block truncate text-sm text-cream-muted">{sub}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-cream-muted">Example rows only. Real searches show every match, free.</p>
        </div>
      </div>
    </div>
  );
}
