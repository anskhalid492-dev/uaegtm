"use client";
// "Start broad. Get specific." (C-106, redesigned C-111): four steps of one fictional search, chosen from a
// row of numbered steps, shown in the app's search screen (toolbar, active filters, results, selection bar).
// No counts: each step shows a few example rows, never how many matched.
import { BookmarkPlus, Check, Search, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { APP_PALETTE } from "@/lib/design/approved-palette";
import type { FunnelContent } from "@/lib/marketing/funnel";

export function FunnelDemo({ steps }: { steps: FunnelContent["demo"]["steps"] }) {
  const [at, setAt] = useState(0);
  const s = steps[at];
  const picked = s.rows.filter(([, , p]) => p).length;
  return (
    <div className="min-w-0" style={APP_PALETTE}>
      <ol className="grid gap-2 sm:grid-cols-4" aria-label="Steps of the example search">
        {steps.map((st, i) => (
          <li key={st.label}>
            <button
              type="button"
              onClick={() => setAt(i)}
              aria-pressed={i === at}
              className={cx("flex h-full w-full flex-col gap-2 rounded-2xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream", i === at ? "border-cream bg-cream text-black" : "border-white/20 text-cream hover:border-white/50")}
            >
              <span className="flex items-center gap-2.5">
                <span aria-hidden className={cx("flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold", i === at ? "bg-olive text-cream" : "bg-white/15 text-cream")}>{i + 1}</span>
                <span className="text-[15px] font-semibold">{st.label}</span>
              </span>
              <span className={cx("text-[13px] leading-5", i === at ? "text-cream-muted" : "text-cream/75")}>{st.note}</span>
            </button>
          </li>
        ))}
      </ol>

      <figure className="mt-6 overflow-hidden rounded-[22px] border border-white/10 bg-white text-black shadow-[0_50px_100px_-40px_rgb(0_0_0/0.55)]" aria-live="polite">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] bg-[#FBF8F2] px-4 py-2.5">
          <span className="flex items-center gap-2 text-[12.5px] font-semibold"><LogoSymbol size={15} />Step {at + 1}: {s.label}</span>
          <span className="rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-black/[0.08] px-4 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-olive px-3 py-1.5 text-[12px] font-semibold text-cream">
            <SlidersHorizontal size={13} aria-hidden />Filters
            {s.chips.length > 0 && <span className="flex size-4 items-center justify-center rounded-full bg-cream text-[10px] text-olive">{s.chips.length}</span>}
          </span>
          <span className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-black/15 px-3 text-[13px] ring-2 ring-olive/15"><Search size={14} aria-hidden className="shrink-0 text-olive" /><span className="truncate">{s.query}</span></span>
        </div>
        <div className="flex min-h-12 flex-wrap items-center gap-1.5 border-b border-black/[0.08] bg-[#FBF8F2] px-4 py-2.5" aria-label="Filters applied">
          <span className="mr-1 text-[11.5px] font-semibold text-cream-muted">Active filters</span>
          {s.chips.length === 0 ? <span className="text-[12px] text-cream-muted">None yet</span> : s.chips.map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-[11.5px] font-semibold text-olive-dark">{c}<X size={10} aria-hidden /></span>)}
        </div>
        <ul className="divide-y divide-black/[0.06]">
          {s.rows.map(([t, sub, p]) => (
            <li key={t} className={cx("flex items-center gap-3 px-4 py-3", p && "bg-sage-faint")}>
              <span aria-hidden className={cx("flex size-4 shrink-0 items-center justify-center rounded-[4px] border", p ? "border-olive bg-olive text-cream" : "border-black/25")}>{p && <Check size={10} strokeWidth={3} />}</span>
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sage text-[12px] font-bold text-olive-dark">{t[0]}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold">{t}{p && <span className="sr-only"> (selected)</span>}</span>
                <span className="block truncate text-[12px] text-cream-muted">{sub}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className={cx("flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]", picked ? "bg-black text-cream" : "border-t border-black/[0.08] text-cream-muted")}>
          <span className="font-semibold">{picked ? `${picked} selected` : "Example rows only. Real searches show every match, free."}</span>
          {picked > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-cream px-3 py-1 font-semibold text-black"><BookmarkPlus size={12} aria-hidden />Save to list</span>}
        </div>
      </figure>
    </div>
  );
}
