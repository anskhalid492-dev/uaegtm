"use client";
// Opportunity Finder demonstration (C-120): the app's own screen ("Find Business Opportunities in the UAE",
// Contact availability and Online presence filters with Has / Doesn't have) over fictional businesses. Picking
// an opportunity type, an emirate or a category re-filters the rows exactly as the app's rules do (every "has"
// channel on file, no "doesn't have" channel on file). Nothing here searches real data or counts anything.
import { ArrowRight, Check, Lightbulb, Lock, Minus, Search, SlidersHorizontal, X, Zap } from "lucide-react";
import { useState } from "react";
import { cx } from "@/components/ui";
import { Handles, type HandleKey } from "@/components/search/handles";
import { CHANNEL_LABEL, DEMO, domainOf, matches, TYPES, typeFilters, typeHref, type Channel, type DemoBusiness, type OpportunityType } from "@/lib/marketing/opportunity";

const CONTACT: Channel[] = ["email", "phone", "whatsapp"];
const ONLINE: Channel[] = ["website", "instagram", "facebook", "tiktok"];
const HANDLES: Channel[] = ["instagram", "facebook", "tiktok", "linkedin", "x", "youtube"];
const EMIRATES: [string, string][] = [["AE-DU", "Dubai"], ["AE-AZ", "Abu Dhabi"], ["AE-SH", "Sharjah"], ["AE-AJ", "Ajman"], ["AE-RK", "Ras Al Khaimah"], ["AE-FU", "Fujairah"], ["AE-UQ", "Umm Al Quwain"]];

/** The app window, filtered by one type (and optionally an emirate and a category). */
export function OpportunityWindow({ type, emirate, category, compact = false }: { type: OpportunityType; emirate?: string; category?: string; compact?: boolean }) {
  const t: OpportunityType = { ...type, extra: { ...type.extra, ...(emirate ? { emirate, emirateName: EMIRATES.find(([c]) => c === emirate)?.[1] } : {}) } };
  const rows = DEMO.filter((b) => matches(b, t) && (!category || b.category === category));
  const chips = [...typeFilters(t), ...(category ? [`Business category: ${category}`] : [])];
  const state = (c: Channel) => (t.has.includes(c) ? "has" : t.not.includes(c) ? "not" : null);
  return (
    <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white text-black shadow-[0_40px_90px_-45px_rgb(48_52_45/0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-sage text-olive"><Lightbulb size={17} /></span>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-olive-dark"><Zap size={11} aria-hidden />Opportunity Finder</span>
            <p className="mt-0.5 text-[15px] font-bold">Find Business Opportunities in the UAE</p>
          </div>
        </div>
        <span className="rounded-full border border-black/10 px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
      </div>
      <div className={cx("grid", !compact && "md:grid-cols-[13.5rem_minmax(0,1fr)]")}>
        {!compact && (
          <aside aria-label="Filters (demonstration)" className="hidden border-r border-black/[0.08] bg-[#FBF8F2] p-4 md:block">
            {[["Contact availability", CONTACT], ["Online presence", ONLINE]].map(([title, list]) => (
              <div key={title as string} className="mb-4">
                <p className="text-[12px] font-semibold">{title as string}</p>
                <ul className="mt-2 space-y-1.5">
                  {(list as Channel[]).map((c) => {
                    const s = state(c);
                    return (
                      <li key={c} className="flex items-center justify-between text-[12.5px]">
                        <span>{CHANNEL_LABEL[c]}</span>
                        <span className={cx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold", s === "has" ? "bg-olive text-cream" : s === "not" ? "bg-black text-cream" : "border border-black/10 text-cream-muted")}>
                          {s === "has" ? <><Check size={10} aria-hidden />Has</> : s === "not" ? <><Minus size={10} aria-hidden />Doesn&apos;t have</> : "Any"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <p className="text-[12px] font-semibold">Emirate</p>
            <p className="mt-1.5 text-[12.5px] text-cream-muted">{t.extra?.emirateName ?? "All seven"}</p>
          </aside>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-black/[0.08] px-4 py-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-olive px-2.5 py-1 text-[12px] font-semibold text-cream"><SlidersHorizontal size={12} aria-hidden />Filters</span>
            {chips.map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">{c}<X size={10} aria-hidden /></span>)}
          </div>
          <ul aria-live="polite" className="divide-y divide-black/[0.06]">
            {rows.length === 0 && <li className="px-4 py-8 text-center text-[13.5px] text-cream-muted">No demonstration business matches this combination. In the app, loosen a filter to widen the list.</li>}
            {rows.slice(0, compact ? 4 : 6).map((b) => <Row key={b.name} b={b} />)}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Row({ b }: { b: DemoBusiness }) {
  const handles = b.on.filter((c) => HANDLES.includes(c)) as HandleKey[];
  return (
    <li className="grid gap-2 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold">{b.name}</span>
        <span className="block truncate text-[12px] text-cream-muted">{b.category} · {b.area}, {b.emirate}{b.on.includes("website") ? ` · ${domainOf(b)}` : ""}</span>
      </span>
      <span className="flex items-center gap-1.5">
        {(["phone", "whatsapp", "email"] as Channel[]).filter((c) => b.on.includes(c)).map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-md border border-olive/25 px-1.5 py-0.5 text-[10.5px] font-semibold text-olive-dark"><Lock size={9} aria-hidden />{CHANNEL_LABEL[c]}</span>)}
        {handles.length > 0 && <Handles items={handles} />}
      </span>
    </li>
  );
}

/** The interactive section: pick a type, an emirate and a category; the window re-filters. */
export function OpportunityDemo({ app }: { app: string }) {
  const [key, setKey] = useState(TYPES[0].key);
  const [emirate, setEmirate] = useState("");
  const [category, setCategory] = useState("");
  const type = TYPES.find((t) => t.key === key)!;
  const categories = [...new Set(DEMO.map((b) => b.category))].sort();
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-start">
      <div className="space-y-6">
        <fieldset>
          <legend className="text-[13px] font-semibold text-cream/85">1. Opportunity type</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {TYPES.map((t) => (
              <button key={t.key} type="button" aria-pressed={t.key === key} onClick={() => setKey(t.key)} className={cx("rounded-xl border px-3.5 py-2.5 text-left text-[14px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream", t.key === key ? "border-cream bg-cream text-black" : "border-white/20 text-cream hover:bg-white/10")}>{t.name}</button>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={key === "custom"}>
          <legend className="text-[13px] font-semibold text-cream/85">2. Emirate {key === "custom" && <span className="font-normal text-cream/70">(set by the custom search)</span>}</legend>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[["", "All"], ...EMIRATES].map(([c, n]) => (
              <button key={c || "all"} type="button" aria-pressed={emirate === c} onClick={() => setEmirate(c)} className={cx("rounded-full border px-3 py-1 text-[12.5px] font-semibold disabled:opacity-60", emirate === c ? "border-cream bg-cream text-black" : "border-white/20 text-cream hover:bg-white/10")}>{n}</button>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="text-[13px] font-semibold text-cream/85">3. Business category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-3 h-10 w-full rounded-xl border border-white/20 bg-black px-3 text-[14px] text-cream">
            <option value="">Any category</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <a href={typeHref(app, type, key === "custom" ? undefined : emirate || undefined)} className="pill pill-sage pill-lg">
          <Search size={16} aria-hidden />Run this search in the app<ArrowRight size={16} aria-hidden />
        </a>
      </div>
      <div className="min-w-0">
        <OpportunityWindow type={type} emirate={key === "custom" ? undefined : emirate || undefined} category={category || undefined} />
        <p className="mt-3 text-[13px] leading-6 text-cream/75">{type.note ?? type.line} Every business listed matches all the filters at the top: that is the whole reason it appears.</p>
      </div>
    </div>
  );
}
