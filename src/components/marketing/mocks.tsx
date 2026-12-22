// Product cards for the public homepage (C-97, look C-100). Every company, person and domain here is
// fictional (reserved .example domains, people shown by first name and initial) and each card is labelled
// as sample data. They mirror real UAEGTM behaviour: filters, channels on file, contacts hidden until
// revealed, the cost shown before confirming, lists shared in a workspace.

import { Briefcase, Building2, Check, Cpu, Globe, Lock, Mail, MapPin, MessageCircle, Phone, Search, Share2, SlidersHorizontal, Store, Tag, UserRound, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

type Channel = "website" | "phone" | "email" | "whatsapp" | "social";
const CHANNEL: Record<Channel, { icon: typeof Globe; label: string }> = {
  website: { icon: Globe, label: "Website" },
  phone: { icon: Phone, label: "Phone" },
  email: { icon: Mail, label: "Email" },
  whatsapp: { icon: MessageCircle, label: "WhatsApp" },
  social: { icon: Share2, label: "Social profiles" },
};
const ALL: Channel[] = ["website", "phone", "email", "whatsapp", "social"];

/** Which contact channels are on file: olive when present, faint when not. */
export function Channels({ on, size = 13 }: { on: Channel[]; size?: number }) {
  const label = `On file: ${on.map((c) => CHANNEL[c].label).join(", ") || "none"}`;
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={label}>
      {ALL.map((c) => {
        const Glyph = CHANNEL[c].icon;
        return <Glyph key={c} size={size} aria-hidden className={on.includes(c) ? "text-olive" : "text-black/20"} />;
      })}
    </span>
  );
}

export function SampleTag({ className }: { className?: string }) {
  return <span className={cx("rounded-full border border-black/10 bg-white px-2 py-0.5 text-[11px] font-medium text-cream-muted", className)}>Sample data</span>;
}

/** White card on a gridded sage frame, as the reference presents product screens. */
export function Framed({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <figure className={cx("grid-frame rounded-[28px] p-4 sm:p-6", className)}>
      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_12px_30px_-18px_rgb(48_52_45/0.45)]">{children}</div>
      <figcaption className="sr-only">{label}. Sample data with fictional businesses and people.</figcaption>
    </figure>
  );
}

const Hidden = () => (
  <span className="inline-flex items-center gap-1 rounded-full border border-black/10 px-2 py-0.5 text-[11px] text-cream-muted">
    <Lock size={10} aria-hidden />
    Hidden
  </span>
);

/** Hero: the People search as a customer sees it: typed filters on the left, contacts hidden on the right. */
export function HeroApp() {
  const filters: [typeof MapPin, string, string][] = [
    [MapPin, "Location", "Dubai"],
    [Tag, "Industry", "Real estate"],
    [Briefcase, "Seniority", "Director +"],
    [Cpu, "Technologies", "Salesforce"],
  ];
  const rows: [string, string, string, string][] = [
    ["Khalid A.", "Managing Director", "Marsa Key Realty", "Business Bay"],
    ["Mariam K.", "Sales Director", "Dune Harbour Homes", "Dubai Marina"],
    ["Omar F.", "Founder", "Saffa Living", "Jumeirah"],
    ["Priya N.", "Head of Leasing", "Creekside Estates", "Al Jaddaf"],
  ];
  return (
    <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white text-left shadow-[0_30px_60px_-30px_rgb(48_52_45/0.55)]">
      <div className="flex items-center gap-3 border-b border-black/10 bg-cream/70 px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-black/15" />)}</span>
        <span className="flex h-7 flex-1 items-center gap-2 rounded-full bg-white px-3 text-[11px] text-cream-muted"><Lock size={11} aria-hidden />app.uaegtm.com/app/people</span>
        <SampleTag />
      </div>
      <div className="grid sm:grid-cols-[190px_minmax(0,1fr)]">
        <div className="hidden border-r border-black/10 p-4 sm:block">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-black"><SlidersHorizontal size={12} aria-hidden />Filters</p>
          <ul className="mt-3 space-y-3">
            {filters.map(([G, l, v]) => (
              <li key={l}>
                <p className="flex items-center gap-1.5 text-[11px] text-cream-muted"><G size={11} aria-hidden />{l}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-olive px-2.5 py-0.5 text-[11px] font-medium text-cream">{v}<span aria-hidden className="opacity-70">×</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <div className="flex items-center justify-between border-b border-black/10 px-4 py-2.5 text-[11px]">
            <span className="font-semibold text-black">People</span>
            <span className="flex items-center gap-1 text-cream-muted"><Check size={11} aria-hidden className="text-olive" />Preview, nothing charged</span>
          </div>
          <ul className="divide-y divide-black/5">
            {rows.map(([n, t, c, a]) => (
              <li key={n} className="flex items-center gap-3 px-4 py-3 text-xs">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sage-light text-[11px] font-bold text-olive-dark">{n[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-black">{n} <span className="font-normal text-cream-muted">· {t}</span></span>
                  <span className="block truncate text-cream-muted">{c} · {a}</span>
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-black/10 px-2 py-0.5 text-[11px] text-cream-muted md:inline-flex"><Mail size={10} aria-hidden />Hidden</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-olive/40 bg-sage-faint px-2 py-0.5 text-[11px] font-semibold text-olive-dark"><Lock size={10} aria-hidden />Reveal</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** 01: one search across companies, local businesses and people. */
export function SearchCard() {
  return (
    <div className="p-4 text-sm">
      <div className="flex rounded-full bg-cream p-1 text-xs font-semibold">
        {[["Companies", Building2, true], ["Local businesses", Store, false], ["People", UserRound, false]].map(([l, G, on]) => {
          const Glyph = G as typeof Building2;
          return (
            <span key={l as string} className={cx("flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5", on ? "bg-sage text-black" : "text-cream-muted")}>
              <Glyph size={13} aria-hidden />
              {l as string}
            </span>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-2">
        <p className="flex flex-1 items-center gap-2 rounded-xl border border-black/10 px-3 py-2.5 text-xs text-black"><Search size={13} aria-hidden className="text-cream-muted" />logistics</p>
        <SampleTag />
      </div>
      <ul className="mt-3 space-y-2">
        {[["Sahil Freightworks", "sahilfreight.example · Logistics"], ["Tide Line Couriers", "tideline.example · Logistics"], ["Jebel Cargo Partners", "jebelcargo.example · Logistics"]].map(([n, d]) => (
          <li key={n} className="flex items-center justify-between rounded-xl border border-black/5 bg-cream/60 px-3 py-2 text-xs">
            <span><span className="block font-semibold text-black">{n}</span><span className="text-cream-muted">{d}</span></span>
            <span className="flex items-center gap-2"><Channels on={["website", "phone", "email"]} size={11} /><span className="rounded-full bg-sage-light px-2 py-0.5 text-[11px] font-medium text-olive-dark">Match</span></span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center justify-between rounded-xl bg-sage-faint px-3 py-2 text-[11px] text-olive-dark">
        <span className="font-semibold">Searching is free</span>
        <span>Switch to People in one click</span>
      </p>
    </div>
  );
}

/** 02: filters, including "doesn't have" for local businesses. */
export function FilterCard() {
  const groups: [string, string[], string[]][] = [
    ["Emirate", ["Dubai", "Abu Dhabi", "Sharjah", "Ajman"], ["Dubai", "Sharjah"]],
    ["Area", ["Al Quoz", "Business Bay", "Al Majaz", "Deira"], ["Al Quoz"]],
    ["Category", ["Cafés", "Dental clinics", "Car repair", "Tailors"], ["Dental clinics"]],
    ["Doesn't have", ["Website", "WhatsApp", "Social profiles"], ["Website"]],
  ];
  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-black"><SlidersHorizontal size={13} aria-hidden />Local businesses · 4 filters</p>
        <SampleTag />
      </div>
      {groups.map(([label, items, on]) => (
        <div key={label}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-cream-muted">{label}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {items.map((i) => (
              <span key={i} className={cx("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs", on.includes(i) ? "border-olive bg-olive text-cream" : "border-black/10 text-black")}>
                {on.includes(i) && <Check size={11} strokeWidth={3} aria-hidden />}
                {i}
              </span>
            ))}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-2 border-t border-black/10 pt-3 text-[11px]">
        <span className="rounded-full bg-black px-2.5 py-1 font-semibold text-cream">Include</span>
        <span className="rounded-full border border-black/10 px-2.5 py-1 text-black">Exclude</span>
        <span className="ml-auto text-cream-muted">Exact counts for this combination</span>
      </div>
    </div>
  );
}

/** 03: the free preview. Records and channels on file; values hidden. */
export function PreviewCard() {
  const rows: [string, string, string, boolean, boolean][] = [
    ["Khalid A.", "Managing Director", "Marsa Key Realty", true, true],
    ["Sara M.", "Founder", "Qamar Build Partners", false, true],
    ["Rahul S.", "CTO", "Mirqab Cloud Systems", true, false],
    ["Mariam K.", "Sales Director", "Dune Harbour Hotels", true, true],
  ];
  return (
    <div className="text-xs">
      <div className="flex items-center justify-between border-b border-black/10 px-4 py-3">
        <span className="font-semibold text-black">Preview · nothing charged</span>
        <SampleTag />
      </div>
      <table className="w-full text-left">
        <caption className="sr-only">Sample preview: people with their contact details hidden</caption>
        <thead className="text-[11px] text-cream-muted">
          <tr className="border-b border-black/5">
            <th scope="col" className="px-4 py-2 font-medium">Person</th>
            <th scope="col" className="px-2 py-2 font-medium">Email</th>
            <th scope="col" className="px-4 py-2 font-medium">Phone</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([n, t, c, email, phone]) => (
            <tr key={n} className="border-b border-black/5 last:border-0">
              <td className="px-4 py-2.5">
                <span className="block font-semibold text-black">{n}</span>
                <span className="block text-cream-muted">{t} · {c}</span>
              </td>
              <td className="px-2 py-2.5">{email ? <Hidden /> : <span className="text-cream-muted">Not on file</span>}</td>
              <td className="px-4 py-2.5">{phone ? <Hidden /> : <span className="text-cream-muted">Not on file</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex items-center justify-between border-t border-black/10 bg-cream/60 px-4 py-2.5 text-[11px]">
        <span className="flex items-center gap-1 font-semibold text-olive-dark"><Check size={12} aria-hidden />Save to list: free</span>
        <span className="text-cream-muted">Values unlock only when you choose</span>
      </p>
    </div>
  );
}

/** 04: reveal or export, with the cost confirmed first. */
export function RevealCard() {
  return (
    <div className="p-5 text-sm">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-sage-light font-semibold text-olive-dark">K</span>
        <span><span className="block font-semibold text-black">Khalid A.</span><span className="text-xs text-cream-muted">Managing Director · Marsa Key Realty</span></span>
        <SampleTag className="ml-auto" />
      </div>
      <div className="mt-4 rounded-2xl border border-black/10 bg-cream p-4">
        <p className="font-semibold text-black">Reveal contact details?</p>
        <ul className="mt-3 space-y-1.5 text-xs">
          <li className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5"><span className="flex size-4 items-center justify-center rounded bg-olive text-cream"><Check size={10} strokeWidth={3} aria-hidden /></span><Mail size={12} aria-hidden className="text-cream-muted" />Work email<span className="ml-auto text-cream-muted">credits shown here</span></li>
          <li className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5"><span className="flex size-4 items-center justify-center rounded bg-olive text-cream"><Check size={10} strokeWidth={3} aria-hidden /></span><Phone size={12} aria-hidden className="text-cream-muted" />Direct phone<span className="ml-auto font-semibold text-olive-dark">Already unlocked: free</span></li>
        </ul>
        <p className="mt-2 text-[11px] leading-5 text-cream-muted">Nothing is charged until you confirm.</p>
        <div className="mt-3 flex gap-2">
          <span className="pill pill-olive h-8 px-4 text-xs">Confirm</span>
          <span className="pill pill-light h-8 px-4 text-xs">Cancel</span>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-cream-muted"><Check size={13} aria-hidden className="text-olive" />Or export the records and fields you choose as CSV.</p>
    </div>
  );
}

/** 05: lists your workspace shares. */
export function ListCard() {
  return (
    <div className="p-5 text-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-black">Sharjah clinics: Q1 outreach</p>
          <p className="flex items-center gap-1 text-xs text-cream-muted"><Users size={12} aria-hidden />Shared with your workspace</p>
        </div>
        <span className="flex -space-x-2" aria-hidden>
          {["A", "R", "M"].map((i, n) => (
            <span key={i} className={cx("flex size-7 items-center justify-center rounded-full border-2 border-white text-[11px] font-semibold", ["bg-sage", "bg-olive text-cream", "bg-black text-cream"][n])}>{i}</span>
          ))}
        </span>
      </div>
      <ul className="mt-4 space-y-2 text-xs">
        {[["Falaj Family Clinics", "Al Majaz, Sharjah"], ["Corniche Smile Dental", "Al Khan, Sharjah"], ["Nahda Physio Centre", "Al Nahda, Sharjah"]].map(([n, a]) => (
          <li key={n} className="flex items-center justify-between rounded-xl border border-black/5 bg-cream/60 px-3 py-2">
            <span className="font-semibold text-black">{n}</span>
            <span className="flex items-center gap-1 text-cream-muted"><MapPin size={11} aria-hidden />{a}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between border-t border-black/10 pt-3 text-[11px] text-cream-muted">
        <span className="flex gap-1.5">{["Owner", "Admin", "Member"].map((r) => <span key={r} className="rounded-full border border-black/10 px-2 py-0.5 text-black">{r}</span>)}</span>
        <SampleTag />
      </div>
    </div>
  );
}
