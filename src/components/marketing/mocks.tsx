// Product cards for the public homepage (C-97, look C-100). Every company, person and domain here is
// fictional (reserved .example domains, people shown by first name and initial) and each card is labelled
// as sample data. They mirror real UAEGTM behaviour: filters, channels on file, contacts hidden until
// revealed, the cost shown before confirming, lists shared in a workspace.

import { Building2, Check, Globe, Lock, Mail, MapPin, MessageCircle, Phone, Search, Share2, Store, UserRound, Users } from "lucide-react";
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
      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_12px_30px_-18px_rgb(27_27_24/0.45)]">{children}</div>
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

/** Hero: a result page with filters applied and contacts still hidden. */
export function HeroCard() {
  const rows: [string, string, string, Channel[]][] = [
    ["Marsa Key Realty", "Real estate", "Dubai", ["website", "phone", "email", "social"]],
    ["Qamar Build Partners", "Construction", "Abu Dhabi", ["website", "phone", "social"]],
    ["Falaj Family Clinics", "Healthcare", "Sharjah", ["website", "phone", "whatsapp"]],
    ["Mirqab Cloud Systems", "Technology", "Dubai", ["website", "email", "social"]],
  ];
  return (
    <div className="overflow-hidden rounded-2xl border border-black/10 bg-white text-left shadow-[0_24px_50px_-24px_rgb(27_27_24/0.45)]">
      <div className="flex items-center gap-2 border-b border-black/10 px-4 py-3">
        <span className="flex h-8 flex-1 items-center gap-2 rounded-full bg-cream px-3 text-xs text-cream-muted"><Search size={13} aria-hidden />Companies in Dubai, Abu Dhabi, Sharjah</span>
        <SampleTag />
      </div>
      <ul className="divide-y divide-black/5">
        {rows.map(([n, i, e, on]) => (
          <li key={n} className="flex items-center gap-3 px-4 py-3 text-xs">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sage-faint text-olive"><Building2 size={15} aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-black">{n}</span>
              <span className="block truncate text-cream-muted">{i} · {e}</span>
            </span>
            <Channels on={on} size={12} />
          </li>
        ))}
      </ul>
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
            <span className="rounded-full bg-sage-light px-2 py-0.5 text-[11px] font-medium text-olive-dark">Match</span>
          </li>
        ))}
      </ul>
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
        <p className="font-semibold text-black">Reveal email and phone?</p>
        <p className="mt-1 text-xs leading-5 text-cream-muted">The credit cost appears here before anything is charged. Details your workspace already unlocked are free.</p>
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
      <SampleTag className="mt-3 inline-block" />
    </div>
  );
}
