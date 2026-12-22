"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import { EMIRATES, INDUSTRIES } from "@/lib/marketing/home";

// Section 6 (C-99): pick one industry and any emirates, then open that company search in the app.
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
    <div className="overflow-hidden rounded-xl border border-ink/15 bg-white shadow-[0_2px_0_0_rgb(23_23_23/0.06)]">
      <div className="grid md:grid-cols-2">
        <fieldset className="border-b border-line p-6 md:border-b-0 md:border-r">
          <legend className="float-left mb-4 flex w-full items-center justify-between text-sm font-semibold text-ink">
            <span>1. Industry</span>
            <span className="text-xs font-medium text-muted">Pick one</span>
          </legend>
          <div className="clear-both grid grid-cols-2 gap-2">
            {INDUSTRIES.map((i) => {
              const on = industry === i.query;
              return (
                <button key={i.query} type="button" aria-pressed={on} onClick={() => setIndustry(i.query)} className={cx("flex h-11 items-center justify-between gap-2 rounded-lg border px-3 text-left text-sm transition-colors", on ? "border-deep bg-deep text-white" : "border-line bg-ivory text-ink hover:border-ink/40")}>
                  {i.name}
                  {on && <Check size={15} aria-hidden className="shrink-0 text-lime" />}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="p-6">
          <legend className="float-left mb-4 flex w-full items-center justify-between text-sm font-semibold text-ink">
            <span>2. Emirates</span>
            <span className="text-xs font-medium text-muted">Pick any</span>
          </legend>
          <div className="clear-both grid grid-cols-2 gap-2">
            {EMIRATES.map((e) => {
              const on = emirates.includes(e.code);
              return (
                <button key={e.code} type="button" aria-pressed={on} onClick={() => toggle(e.code)} className={cx("flex h-11 items-center gap-2.5 rounded-lg border px-3 text-left text-sm transition-colors", on ? "border-purple bg-purple-light text-ink" : "border-line bg-ivory text-ink hover:border-ink/40")}>
                  <span aria-hidden className={cx("flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-purple bg-purple text-white" : "border-ink/30 bg-white")}>{on && <Check size={11} strokeWidth={3} />}</span>
                  {e.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-col gap-4 border-t border-line bg-sand px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink" aria-live="polite">
          <span className="font-semibold">{industryName}</span> companies in <span className="font-semibold">{where}</span>
        </p>
        <a href={`${appBase}/app/companies?${params}`} className="btn btn-primary">
          See matching companies
          <ArrowRight size={16} aria-hidden />
        </a>
      </div>
    </div>
  );
}
