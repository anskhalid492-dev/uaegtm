"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import { EMIRATES, INDUSTRIES } from "@/lib/marketing/home";

// Emirates section (C-99, look C-100): pick one industry and any emirates, then open that company search in the app.
// Nothing is searched here; the button builds the same filters the app's company search reads.
export function TargetPicker({ appBase }: { appBase: string }) {
  const [industry, setIndustry] = useState<string>(INDUSTRIES[0].query);
  const [emirates, setEmirates] = useState<string[]>(["AE-DU"]);
  const toggle = (code: string) => setEmirates((e) => (e.includes(code) ? e.filter((x) => x !== code) : [...e, code]));

  const params = new URLSearchParams({ q: industry });
  if (emirates.length) params.set("emirate", emirates.join(","));
  const industryName = INDUSTRIES.find((i) => i.query === industry)?.name ?? "";
  const where = emirates.length ? EMIRATES.filter((e) => emirates.includes(e.code)).map((e) => e.name).join(", ") : "all seven emirates";

  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] text-cream">
      <div className="grid md:grid-cols-2">
        <fieldset className="border-b border-white/10 p-6 md:border-b-0 md:border-r">
          <legend className="float-left mb-4 flex w-full items-center justify-between text-sm font-semibold text-cream">
            <span>1. Industry</span>
            <span className="text-xs font-medium text-cream/70">Pick one</span>
          </legend>
          <div className="clear-both grid grid-cols-2 gap-2">
            {INDUSTRIES.map((i) => {
              const on = industry === i.query;
              return (
                <button key={i.query} type="button" aria-pressed={on} onClick={() => setIndustry(i.query)} className={cx("flex h-11 items-center justify-between gap-2 rounded-full border px-4 text-left text-sm transition-colors", on ? "border-sage bg-sage font-semibold text-black" : "border-white/15 text-cream hover:border-white/40")}>
                  {i.name}
                  {on && <Check size={15} aria-hidden className="shrink-0" />}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="p-6">
          <legend className="float-left mb-4 flex w-full items-center justify-between text-sm font-semibold text-cream">
            <span>2. Emirates</span>
            <span className="text-xs font-medium text-cream/70">Pick any</span>
          </legend>
          <div className="clear-both grid grid-cols-2 gap-2">
            {EMIRATES.map((e) => {
              const on = emirates.includes(e.code);
              return (
                <button key={e.code} type="button" aria-pressed={on} onClick={() => toggle(e.code)} className={cx("flex h-11 items-center gap-2.5 rounded-full border px-4 text-left text-sm transition-colors", on ? "border-sage-light bg-sage-light font-semibold text-black" : "border-white/15 text-cream hover:border-white/40")}>
                  <span aria-hidden className={cx("flex size-4 shrink-0 items-center justify-center rounded-full border", on ? "border-olive bg-olive text-cream" : "border-white/40")}>{on && <Check size={11} strokeWidth={3} />}</span>
                  {e.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-col gap-4 border-t border-white/10 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-cream" aria-live="polite">
          <span className="font-semibold">{industryName}</span> companies in <span className="font-semibold">{where}</span>
        </p>
        <a href={`${appBase}/app/companies?${params}`} className="pill pill-sage">
          See matching companies
          <ArrowRight size={16} aria-hidden />
        </a>
      </div>
    </div>
  );
}
