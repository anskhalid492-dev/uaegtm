"use client";
// Interactive parts of the industry pages (C-115): the market explorer (one tab per segment, each with the
// real search that reaches it) and the broad-to-targeted demo (adds one real filter per step). Static
// fictional records only; nothing here searches or counts.
import { ArrowRight, Building2, Search, SlidersHorizontal, Store, UsersRound, X } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import type { ShotKind } from "@/lib/marketing/app-shots";

const ICON = { companies: Building2, people: UsersRound, local: Store } as const;
/** One explorer tab: a part of the market, the search that reaches it, its filters and the button label. */
export type ExplorerTab = { name: string; line: string; kind: ShotKind; search: string; filters: string[]; cta: string; href: string };

export function MarketExplorer({ label, tabs }: { label: string; tabs: ExplorerTab[] }) {
  const [i, setI] = useState(0);
  const t = tabs[i];
  const Icon = ICON[t.kind];
  const key = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    setI(n);
    document.getElementById(`seg-tab-${n}`)?.focus();
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
      <div role="tablist" aria-label={label} aria-orientation="vertical" className="flex flex-col gap-2" onKeyDown={key}>
        {tabs.map((s, n) => (
          <button key={s.name} id={`seg-tab-${n}`} type="button" role="tab" aria-selected={n === i} aria-controls="seg-panel" tabIndex={n === i ? 0 : -1} onClick={() => setI(n)}
            className={cx("flex items-center justify-between gap-4 rounded-2xl border px-5 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive", n === i ? "border-olive bg-olive text-cream" : "border-black/10 bg-white text-black hover:border-olive/40")}>
            <span className="text-[17px] font-semibold">{s.name}</span>
            <ArrowRight size={17} aria-hidden className={cx("shrink-0 transition-transform", n === i ? "translate-x-0.5 text-sage" : "text-cream-muted")} />
          </button>
        ))}
      </div>
      <div id="seg-panel" role="tabpanel" aria-labelledby={`seg-tab-${i}`} className="flex flex-col rounded-[26px] border border-black/10 bg-white p-6 md:p-8">
        <p className="display text-[28px] text-black md:text-[34px]">{t.name}</p>
        <p className="mt-3 max-w-[30rem] text-[16px] leading-7 text-cream-muted">{t.line}</p>
        <div className="mt-7 rounded-2xl bg-cream p-4">
          <p className="text-[12.5px] font-semibold text-cream-muted">How to reach them</p>
          <p className="mt-2.5 flex flex-wrap items-center gap-2 text-[14px] text-black">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-semibold"><Icon size={14} aria-hidden className="text-olive" />{t.search}</span>
            {t.filters.map((f) => {
              const [k, v] = f.split(": ");
              return <span key={f} className="inline-flex max-w-full items-start gap-1.5 rounded-2xl bg-white px-3 py-1"><Search size={13} aria-hidden className="mt-[3px] shrink-0 text-olive" /><span className="min-w-0">{k}: <strong className="font-semibold">{v}</strong></span></span>;
            })}
          </p>
        </div>
        <a href={t.href} className="pill pill-olive mt-7 h-auto! min-h-11 max-w-full self-start whitespace-normal! py-2.5! text-left text-sm">{t.cta}<ArrowRight size={15} aria-hidden /></a>
      </div>
    </div>
  );
}

/** Broad to targeted: each step adds the next filter of the industry's first scenario. */
export function NarrowDemo({ search, filters, rows }: { search: ShotKind; filters: string[]; rows: [string, string][] }) {
  const [step, setStep] = useState(0);
  const active = filters.slice(0, step + 1);
  const shown = rows.slice(0, Math.max(1, rows.length - step));
  const Icon = ICON[search];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
      {/* Steps on one thin line (C-125): the filters in use are bright, the rest wait their turn. */}
      <ol className="border-t border-white/20">
        {filters.map((f, n) => (
          <li key={f} className="border-b border-white/20">
            <button type="button" aria-pressed={n === step} onClick={() => setStep(n)} className={cx("group flex w-full items-center gap-4 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream", n <= step ? "text-cream" : "text-cream/80 hover:text-cream")}>
              <span aria-hidden className={cx("w-7 shrink-0 font-mono text-[13px] tabular-nums", n <= step ? "text-sage" : "text-cream/75")}>{String(n + 1).padStart(2, "0")}</span>
              <span className="flex-1 text-[16px] font-semibold">{n === 0 ? "Start with " : "Add "}{f}</span>
              <span aria-hidden className={cx("h-px w-8 shrink-0 transition-all", n === step ? "w-12 bg-sage" : n < step ? "bg-cream/40" : "bg-transparent")} />
            </button>
          </li>
        ))}
      </ol>
      <div className="overflow-hidden rounded-[22px] bg-white text-black shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)]">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-3.5">
          <span className="flex items-center gap-2 text-[15px] font-bold"><Icon size={16} aria-hidden className="text-olive" />Find {search === "local" ? "local businesses" : search}</span>
          <span className="rounded-full border border-black/10 px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-black/[0.08] px-5 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-olive px-2.5 py-1 text-[12px] font-semibold text-cream"><SlidersHorizontal size={12} aria-hidden />Filters</span>
          {active.map((a) => <span key={a} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">{a}<X size={10} aria-hidden /></span>)}
        </div>
        <ul aria-live="polite" className="divide-y divide-black/[0.06]">
          {shown.map(([name, line]) => (
            <li key={name} className="px-5 py-3.5">
              <span className="block truncate text-[14px] font-semibold">{name}</span>
              <span className="block truncate text-[12.5px] text-cream-muted">{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
