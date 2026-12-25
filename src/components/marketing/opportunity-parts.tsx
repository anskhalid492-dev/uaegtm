"use client";
// Opportunity Finder page parts that need the browser (C-122). EmirateExplorer: pick one of the seven emirates
// and open any of the five opportunity searches there in the real app. Areas come from the location pages'
// reference content; nothing here counts or searches anything.
import { ArrowRight, Check, ListPlus, Lock, MapPin, Minus, Radar, Search, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { cx } from "@/components/ui";
import { CHANNEL_LABEL, DEMO, STEPS, TYPES } from "@/lib/marketing/opportunity";

export type EmirateCard = { code: string; short: string; name: string; areas: [string, string][]; about: string; searches: { name: string; href: string }[] };

export function EmirateExplorer({ items }: { items: EmirateCard[] }) {
  const [code, setCode] = useState(items[0].code);
  const id = useId();
  const e = items.find((x) => x.code === code) ?? items[0];
  return (
    <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div role="tablist" aria-label="Emirates" aria-orientation="vertical" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1">
        {items.map((x) => {
          const on = x.code === code;
          return (
            <button key={x.code} type="button" role="tab" id={`${id}-${x.code}`} aria-selected={on} aria-controls={`${id}-panel`} onClick={() => setCode(x.code)}
              className={cx("flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive",
                on ? "border-olive bg-olive text-cream" : "border-black/10 bg-white text-black hover:border-olive/40")}>
              <span aria-hidden className={cx("rounded-md px-1.5 py-0.5 text-[10.5px] font-bold tracking-wide", on ? "bg-cream text-olive" : "bg-sage text-olive-dark")}>{x.short}</span>
              <span className="text-[15px] font-semibold leading-tight">{x.name}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${e.code}`} className="rounded-[26px] border border-black/10 bg-white p-6 md:p-9">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="display text-[32px] leading-tight md:text-[40px]">{e.name}</h3>
          <a href={e.about} className="text-[14px] font-semibold text-olive underline underline-offset-4">About {e.name}</a>
        </div>
        <p className="mt-6 text-[13px] font-semibold text-cream-muted">Areas you can narrow to, among others</p>
        <ul className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {e.areas.slice(0, 4).map(([a, what]) => (
            <li key={a} className="flex gap-2.5">
              <MapPin size={16} aria-hidden className="mt-1 shrink-0 text-olive" />
              <span><span className="block text-[15px] font-semibold text-black">{a}</span><span className="block text-[13.5px] leading-6 text-cream-muted">{what}</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-[13px] font-semibold text-cream-muted">Open a search in {e.name}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {e.searches.map((s, i) => (
            <li key={s.name}><a href={s.href} className={cx("pill h-10! text-[13.5px]", i === 0 ? "pill-olive" : "pill-light")}>{s.name}<ArrowRight size={14} aria-hidden /></a></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const STEP_EMIRATES = ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];
const PICKED = ["Abu Dhabi", "Dubai", "Sharjah"];
const LIST_NAME = "No-website leads";

/**
 * How it works (founder, 2026-12-24): the four steps on the left, the Opportunity Finder screen for the chosen step
 * on the right. Fictional businesses; the screens use the app's own filter names and never show contact values.
 */
export function HowSteps() {
  const [step, setStep] = useState(0);
  const id = useId();
  const type = TYPES[0];
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
      <div role="tablist" aria-label="Steps" aria-orientation="vertical" className="relative">
        {STEPS.map(([t, l], i) => {
          const on = i === step;
          return (
            <div key={t} className="relative pb-2 last:pb-0">
              {i < STEPS.length - 1 && <span aria-hidden className="absolute left-[19px] top-11 bottom-0 w-px bg-white/20" />}
              <button type="button" role="tab" id={`${id}-t${i}`} aria-selected={on} aria-controls={`${id}-p`} onClick={() => setStep(i)}
                className={cx("relative flex w-full items-start gap-4 rounded-2xl p-2 pr-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage", on ? "bg-white/[0.08]" : "hover:bg-white/[0.04]")}>
                <span aria-hidden className={cx("flex size-[38px] shrink-0 items-center justify-center rounded-full text-[14px] font-bold transition-colors", on ? "bg-cream text-olive" : "border border-white/30 text-cream")}>{i + 1}</span>
                <span className="min-w-0 pt-1.5">
                  <span className="block text-[17px] font-semibold text-cream">{t}</span>
                  <span className={cx("mt-1.5 block text-[14.5px] leading-7 text-cream/80", !on && "lg:hidden")}>{l}</span>
                </span>
              </button>
            </div>
          );
        })}
      </div>

      <div id={`${id}-p`} role="tabpanel" aria-labelledby={`${id}-t${step}`} className="overflow-hidden rounded-[24px] bg-white text-black shadow-[0_40px_90px_-40px_rgb(0_0_0/0.6)]">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-3.5">
          <span className="flex items-center gap-2.5 text-[14.5px] font-bold"><span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-sage text-olive"><Radar size={15} /></span>Opportunity Finder</span>
          <span className="text-[12px] font-semibold text-cream-muted">Step {step + 1} of {STEPS.length}</span>
        </div>
        <div className="min-h-[22rem] p-5">
          {step === 0 && (
            <div>
              <p className="text-[13px] font-semibold text-cream-muted">Choose an opportunity type</p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {TYPES.map((x, j) => (
                  <li key={x.key} className={cx("rounded-xl border p-3", j === 0 ? "border-olive bg-sage-faint ring-1 ring-olive" : "border-black/10")}>
                    <span className="flex items-center justify-between gap-2 text-[13.5px] font-semibold">{x.name}{j === 0 && <span aria-hidden className="flex size-4 items-center justify-center rounded-full bg-olive text-cream"><Check size={10} strokeWidth={3} /></span>}</span>
                    <span className="mt-1 block text-[12px] leading-5 text-cream-muted">{x.line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <div className="rounded-xl border border-black/10 p-3">
                <p className="text-[12px] font-semibold text-cream-muted">Emirate</p>
                <ul className="mt-2 space-y-1.5">
                  {STEP_EMIRATES.map((e) => {
                    const on = PICKED.includes(e);
                    return <li key={e} className="flex items-center gap-2 text-[13px]"><span aria-hidden className={cx("flex size-4 items-center justify-center rounded-[4px] border", on ? "border-olive bg-olive text-cream" : "border-black/30")}>{on && <Check size={10} strokeWidth={3} />}</span>{e}{on && <span className="sr-only"> (selected)</span>}</li>;
                  })}
                </ul>
              </div>
              <div className="space-y-3">
                {[["Area", "Any area"], ["Category", "Any category"], ["Keywords", "salon, café, garage…"]].map(([k, v]) => (
                  <div key={k}><p className="text-[12px] font-semibold text-cream-muted">{k}</p><p className="mt-1 rounded-lg border border-black/10 px-3 py-2 text-[13px] text-black/60">{v}</p></div>
                ))}
                <div><p className="text-[12px] font-semibold text-cream-muted">Doesn&apos;t have</p><p className="mt-1 flex flex-wrap gap-1.5">{type.not.map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-full bg-olive px-2.5 py-1 text-[12px] font-semibold text-cream"><Minus size={11} aria-hidden />{CHANNEL_LABEL[c]}</span>)}</p></div>
              </div>
            </div>
          )}
          {step === 2 && (
            <div>
              <p className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-olive px-2.5 py-1 text-[12px] font-semibold text-cream"><SlidersHorizontal size={12} aria-hidden />Filters</span>
                <span className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">Emirate: {PICKED.join(", ")}</span>
                {type.not.map((c) => <span key={c} className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">Doesn&apos;t have: {CHANNEL_LABEL[c]}</span>)}
              </p>
              <ul className="mt-4 divide-y divide-black/[0.07] rounded-xl border border-black/10">
                {DEMO.slice(0, 3).map((b) => (
                  <li key={b.name} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <span><span className="block text-[14px] font-semibold">{b.name}</span><span className="block text-[12px] text-cream-muted">{b.category} · {b.area}, {b.emirate}</span></span>
                    <span className="flex flex-wrap gap-1">{b.on.map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-md border border-olive/25 px-1.5 py-0.5 text-[11px] font-semibold text-olive-dark"><Lock size={9} aria-hidden />{CHANNEL_LABEL[c]}</span>)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-center gap-1.5 text-[12px] text-cream-muted"><Lock size={11} aria-hidden />On file, hidden until revealed. Demonstration data.</p>
            </div>
          )}
          {step === 3 && (
            <div className="mx-auto max-w-[26rem] rounded-2xl border border-black/10 p-5 shadow-[0_24px_50px_-30px_rgb(48_52_45/0.45)]">
              <p className="flex items-center gap-2 text-[15px] font-bold"><ListPlus size={17} aria-hidden className="text-olive" />Save 3 businesses to a list</p>
              <p className="mt-4 text-[12px] font-semibold text-cream-muted">List</p>
              <p className="mt-1 flex items-center justify-between rounded-lg border border-olive px-3 py-2 text-[13.5px] font-medium">{LIST_NAME}<span className="text-[11.5px] text-cream-muted">Shared with your workspace</span></p>
              <ul className="mt-4 space-y-2">
                {DEMO.slice(0, 3).map((b) => <li key={b.name} className="flex items-center gap-2 text-[13px]"><span aria-hidden className="flex size-4 items-center justify-center rounded-[4px] bg-olive text-cream"><Check size={10} strokeWidth={3} /></span>{b.name}</li>)}
              </ul>
              <p className="mt-5 flex items-center justify-end gap-2"><span className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark"><Check size={11} strokeWidth={3} aria-hidden />Saved</span></p>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-black/[0.08] px-5 py-3">
          <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-black/80 hover:bg-cream disabled:opacity-40">Back</button>
          <span aria-hidden className="flex gap-1.5">{STEPS.map((_, i) => <span key={i} className={cx("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-olive" : "w-1.5 bg-black/20")} />)}</span>
          {step < STEPS.length - 1
            ? <button type="button" onClick={() => setStep((s) => s + 1)} className="inline-flex items-center gap-1 rounded-full bg-olive px-3.5 py-1.5 text-[13px] font-semibold text-cream">Next step<ArrowRight size={13} aria-hidden /></button>
            : <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-1 rounded-full bg-olive px-3.5 py-1.5 text-[13px] font-semibold text-cream"><Search size={13} aria-hidden />Start again</button>}
        </div>
      </div>
    </div>
  );
}
