"use client";
// Opportunity Finder page parts that need the browser (C-122). EmirateExplorer: pick one of the seven emirates
// and open any of the five opportunity searches there in the real app. Areas come from the location pages'
// reference content; nothing here counts or searches anything.
import { ArrowRight, MapPin } from "lucide-react";
import { useId, useState } from "react";
import { cx } from "@/components/ui";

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
