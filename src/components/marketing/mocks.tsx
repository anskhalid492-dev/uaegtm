// Product previews for the public homepage (C-97). Every company, person and domain here is fictional
// (reserved .example domains, people shown by first name and initial) and each preview is labelled as
// sample data. They mirror real UAEGTM features: filters, channels on file, masked contacts, lists.

import { Building2, Check, ChevronDown, Globe, Lock, Mail, MapPin, MessageCircle, Phone, Search, Share2, Star, Store, UserRound, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cx, LogoSymbol } from "@/components/ui";

type Channel = "website" | "phone" | "email" | "whatsapp" | "social";
const CHANNEL: Record<Channel, { icon: typeof Globe; label: string }> = {
  website: { icon: Globe, label: "Website" },
  phone: { icon: Phone, label: "Phone" },
  email: { icon: Mail, label: "Email" },
  whatsapp: { icon: MessageCircle, label: "WhatsApp" },
  social: { icon: Share2, label: "Social profiles" },
};
const ALL: Channel[] = ["website", "phone", "email", "whatsapp", "social"];

/** Which contact channels are on file: green when present, faint when not. */
export function Channels({ on, size = 13 }: { on: Channel[]; size?: number }) {
  const label = `On file: ${on.map((c) => CHANNEL[c].label).join(", ") || "none"}`;
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={label}>
      {ALL.map((c) => {
        const Glyph = CHANNEL[c].icon;
        return <Glyph key={c} size={size} aria-hidden className={on.includes(c) ? "text-brand-green" : "text-line-strong"} />;
      })}
    </span>
  );
}

export function SampleTag({ className }: { className?: string }) {
  return <span className={cx("rounded-sm border border-line bg-white px-1.5 py-0.5 text-[11px] font-medium text-muted", className)}>Sample data</span>;
}

/** A browser-like frame around a product preview. */
export function AppWindow({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <figure className={cx("overflow-hidden rounded-md border border-line-strong bg-white shadow-[0_1px_2px_rgb(23_23_23/0.04),0_12px_32px_-12px_rgb(23_23_23/0.18)]", className)}>
      <div className="flex h-9 items-center gap-2 border-b border-line bg-surface px-3" aria-hidden>
        <span className="flex gap-1.5">
          <i className="size-2.5 rounded-full bg-line-strong" />
          <i className="size-2.5 rounded-full bg-line-strong" />
          <i className="size-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="mx-auto truncate rounded-sm bg-white px-3 py-0.5 text-[11px] text-muted">app.uaegtm.com</span>
      </div>
      {children}
      <figcaption className="sr-only">{title}. Sample data with fictional businesses and people.</figcaption>
    </figure>
  );
}

const COMPANIES = [
  { name: "Sahil Freightworks", industry: "Logistics", emirate: "Dubai", size: "51–200", on: ["website", "phone", "email", "social"] as Channel[] },
  { name: "Qamar Build Partners", industry: "Construction", emirate: "Abu Dhabi", size: "201–500", on: ["website", "phone", "social"] as Channel[] },
  { name: "Wadi Ledger Advisory", industry: "Financial services", emirate: "Dubai", size: "11–50", on: ["website", "email"] as Channel[] },
  { name: "Dune Harbour Hotels", industry: "Hospitality", emirate: "Ras Al Khaimah", size: "201–500", on: ["website", "phone", "email", "whatsapp", "social"] as Channel[] },
  { name: "Falaj Family Clinics", industry: "Healthcare", emirate: "Sharjah", size: "51–200", on: ["website", "phone", "whatsapp"] as Channel[] },
  { name: "Mirqab Cloud Systems", industry: "Technology", emirate: "Dubai", size: "11–50", on: ["website", "email", "social"] as Channel[] },
];

function FilterGroup({ label, items }: { label: string; items: { name: string; on?: boolean }[] }) {
  return (
    <div className="border-b border-line px-3 py-3">
      <p className="flex items-center justify-between text-[11px] font-semibold text-ink">
        {label}
        <ChevronDown size={12} aria-hidden className="text-muted" />
      </p>
      <ul className="mt-2 space-y-1.5">
        {items.map((i) => (
          <li key={i.name} className="flex items-center gap-2 text-[11px] text-muted">
            <span className={cx("flex size-3 items-center justify-center rounded-[3px] border", i.on ? "border-brand-green bg-brand-green text-white" : "border-line-strong bg-white")}>{i.on && <Check size={9} strokeWidth={3} aria-hidden />}</span>
            {i.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Hero: search, filters, results and a profile preview, as the app lays them out. */
export function HeroProduct() {
  const picked = COMPANIES[0];
  return (
    <AppWindow title="UAEGTM company search">
      <div className="flex items-center gap-3 border-b border-line px-3 py-2.5">
        <LogoSymbol size={18} />
        <div className="flex h-8 flex-1 items-center gap-2 rounded border border-line-strong px-2.5 text-xs text-muted">
          <Search size={13} aria-hidden />
          logistics
        </div>
        <SampleTag />
      </div>
      <div className="flex gap-4 border-b border-line px-3 text-[11px]" aria-hidden>
        {[["Companies", Building2, true], ["People", UserRound, false], ["Local businesses", Store, false]].map(([label, Glyph, active]) => {
          const G = Glyph as typeof Building2;
          return (
            <span key={label as string} className={cx("flex items-center gap-1.5 border-b-2 py-2 font-medium", active ? "border-brand-green text-ink" : "border-transparent text-muted")}>
              <G size={12} aria-hidden />
              {label as string}
            </span>
          );
        })}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[132px_1fr_184px]">
        <aside className="hidden border-r border-line bg-white sm:block" aria-label="Sample filters">
          <FilterGroup label="Emirate" items={[{ name: "Dubai", on: true }, { name: "Abu Dhabi", on: true }, { name: "Sharjah" }, { name: "Ras Al Khaimah" }]} />
          <FilterGroup label="Industry" items={[{ name: "Logistics", on: true }, { name: "Construction" }, { name: "Technology" }]} />
          <FilterGroup label="Company size" items={[{ name: "11–50" }, { name: "51–200", on: true }, { name: "201–500", on: true }]} />
          <FilterGroup label="Has on file" items={[{ name: "Website", on: true }, { name: "Phone" }, { name: "Email" }]} />
        </aside>
        <div className="min-w-0">
          <table className="w-full text-left text-[11px]">
            <caption className="sr-only">Sample company results</caption>
            <thead className="border-b border-line bg-surface text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Company</th>
                <th scope="col" className="px-2 py-2 font-medium">On file</th>
              </tr>
            </thead>
            <tbody>
              {COMPANIES.map((c, i) => (
                <tr key={c.name} className={cx("border-b border-line last:border-0", i === 0 && "bg-brand-green-tint/60")}>
                  <td className="px-3 py-2">
                    <span className="block truncate font-medium text-ink">{c.name}</span>
                    <span className="block truncate text-muted">{c.industry} · {c.emirate}</span>
                  </td>
                  <td className="px-2 py-2"><Channels on={c.on} size={11} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="hidden border-l border-line bg-white p-3 sm:block" aria-label="Sample company profile">
          <div className="flex items-start gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded bg-brand-green-tint text-xs font-semibold text-forest">SF</span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink">{picked.name}</p>
              <p className="text-[11px] text-muted">{picked.industry} · {picked.emirate}</p>
            </div>
          </div>
          <dl className="mt-3 space-y-1.5 text-[11px]">
            {[["Website", "sahilfreight.example"], ["Size", "51–200 employees"], ["Founded", "2011"], ["Type", "Mainland"]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="text-muted">{k}</dt>
                <dd className="truncate text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[11px] font-semibold text-ink">People</p>
          <ul className="mt-1.5 space-y-2 text-[11px]">
            {[["Omar H.", "Managing Director"], ["Priya N.", "Head of Operations"]].map(([n, t]) => (
              <li key={n} className="flex items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{n}</span>
                  <span className="block truncate text-muted">{t}</span>
                </span>
                <span className="flex items-center gap-1 text-muted"><Lock size={10} aria-hidden />Email</span>
              </li>
            ))}
          </ul>
          <span className="mt-3 flex h-7 items-center justify-center rounded bg-brand-green text-[11px] font-medium text-white">Save to list</span>
        </aside>
      </div>
    </AppWindow>
  );
}

/** B2B: company table with the filters that drive it. */
export function CompaniesMock() {
  return (
    <AppWindow title="Company search">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2.5 text-[11px]">
        {["Industry: Construction", "Emirate: Abu Dhabi", "Size: 51–500", "Has website"].map((c) => (
          <span key={c} className="rounded-sm border border-mint-line bg-mint px-2 py-1 font-medium text-forest">{c}</span>
        ))}
        <SampleTag className="ml-auto" />
      </div>
      <table className="w-full text-left text-[11px]">
        <caption className="sr-only">Sample companies</caption>
        <thead className="border-b border-line bg-surface text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Company</th>
            <th scope="col" className="px-2 py-2 font-medium">Website</th>
            <th scope="col" className="hidden px-2 py-2 font-medium sm:table-cell">Size</th>
            <th scope="col" className="px-3 py-2 font-medium">On file</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Qamar Build Partners", "qamarbuild.example", "201–500", ["website", "phone", "social"]],
            ["Sila Steel Fabrication", "silasteel.example", "51–200", ["website", "phone", "email"]],
            ["Hamra Fit-Out Studio", "hamrafitout.example", "51–200", ["website", "whatsapp", "social"]],
            ["Liwa Civil Contracting", "liwacivil.example", "201–500", ["website", "phone"]],
            ["Bateen MEP Services", "bateenmep.example", "51–200", ["website", "email", "phone"]],
          ].map(([n, d, s, on]) => (
            <tr key={n as string} className="border-b border-line last:border-0">
              <td className="px-3 py-2.5 font-medium text-ink">{n as string}</td>
              <td className="px-2 py-2.5 text-brand-green">{d as string}</td>
              <td className="hidden px-2 py-2.5 text-muted sm:table-cell">{s as string}</td>
              <td className="px-3 py-2.5"><Channels on={on as Channel[]} size={11} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </AppWindow>
  );
}

/** Local businesses: category, area and the online channels each business has. */
export function LocalMock() {
  const rows: { name: string; category: string; area: string; emirate: string; on: Channel[]; rating?: string }[] = [
    { name: "Corniche Smile Dental", category: "Dental clinic", area: "Al Khalidiyah", emirate: "Abu Dhabi", on: ["phone", "whatsapp", "social"], rating: "4.7" },
    { name: "Nakhla Coffee Roasters", category: "Café", area: "Al Quoz", emirate: "Dubai", on: ["phone", "social"], rating: "4.5" },
    { name: "Bluefin Auto Care", category: "Car repair", area: "Industrial Area 6", emirate: "Sharjah", on: ["phone", "whatsapp"] },
    { name: "Ghaf Tailoring House", category: "Tailor", area: "Al Nuaimiya", emirate: "Ajman", on: ["phone"] },
  ];
  return (
    <AppWindow title="Local business search">
      <div className="grid grid-cols-2 gap-2 border-b border-line p-3 text-[11px] sm:grid-cols-4">
        {[["Category", "Clinics, cafés, services"], ["Emirate", "4 selected"], ["Area", "Any"], ["Doesn't have", "Website"]].map(([k, v]) => (
          <div key={k} className="rounded border border-line px-2 py-1.5">
            <p className="text-muted">{k}</p>
            <p className="truncate font-medium text-ink">{v}</p>
          </div>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-3 px-3 py-2.5 text-[11px]">
            <span className="flex size-8 shrink-0 items-center justify-center rounded bg-surface text-muted"><Store size={14} aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-ink">{r.name}</span>
              <span className="flex items-center gap-1 truncate text-muted"><MapPin size={10} aria-hidden />{r.category} · {r.area}, {r.emirate}</span>
            </span>
            {r.rating && <span className="hidden items-center gap-0.5 text-muted sm:flex"><Star size={10} aria-hidden className="fill-current" />{r.rating}</span>}
            <Channels on={r.on} size={11} />
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between border-t border-line bg-surface px-3 py-2 text-[11px] text-muted">
        <span>Showing businesses without a website</span>
        <SampleTag />
      </p>
    </AppWindow>
  );
}

const PEOPLE = [
  { name: "Mariam K.", title: "Chief Executive Officer", company: "Dune Harbour Hotels", emirate: "Ras Al Khaimah" },
  { name: "Rahul S.", title: "Founder", company: "Mirqab Cloud Systems", emirate: "Dubai" },
  { name: "Elena V.", title: "Chief Financial Officer", company: "Wadi Ledger Advisory", emirate: "Dubai" },
  { name: "Khalid A.", title: "Managing Director", company: "Qamar Build Partners", emirate: "Abu Dhabi" },
  { name: "Aisha R.", title: "Chief Marketing Officer", company: "Falaj Family Clinics", emirate: "Sharjah" },
];

/** Decision-makers: title, company and which contact details are on file (values stay hidden). */
export function PeopleMock({ rows = 5 }: { rows?: number }) {
  return (
    <AppWindow title="People search">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2.5 text-[11px]">
        {["Seniority: Founder, C-suite", "Title: Managing Director"].map((c) => (
          <span key={c} className="rounded-sm border border-mint-line bg-mint px-2 py-1 font-medium text-forest">{c}</span>
        ))}
        <SampleTag className="ml-auto" />
      </div>
      <ul className="divide-y divide-line">
        {PEOPLE.slice(0, rows).map((p) => (
          <li key={p.name} className="flex items-center gap-3 px-3 py-2.5 text-[11px]">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface font-semibold text-muted">{p.name.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-ink">{p.name} <span className="font-normal text-muted">· {p.title}</span></span>
              <span className="block truncate text-muted">{p.company} · {p.emirate}</span>
            </span>
            <span className="hidden items-center gap-1 rounded-sm border border-line px-1.5 py-0.5 text-muted sm:flex"><Lock size={10} aria-hidden />Email on file</span>
          </li>
        ))}
      </ul>
    </AppWindow>
  );
}

/** Lists and workspace: saved prospects, team and the credit cost shown before confirming. */
export function ListsMock() {
  return (
    <AppWindow title="Saved list">
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <div>
          <p className="text-xs font-semibold text-ink">Dubai logistics: Q1 outreach</p>
          <p className="flex items-center gap-1 text-[11px] text-muted"><Users size={11} aria-hidden />Shared with your workspace</p>
        </div>
        <SampleTag />
      </div>
      <ul className="divide-y divide-line text-[11px]">
        {[["Sahil Freightworks", "Company"], ["Omar H. · Managing Director", "Person"], ["Tide Line Couriers", "Company"]].map(([n, k]) => (
          <li key={n} className="flex items-center justify-between px-3 py-2">
            <span className="font-medium text-ink">{n}</span>
            <span className="text-muted">{k}</span>
          </li>
        ))}
      </ul>
      <div className="m-3 rounded border border-line bg-surface p-3 text-[11px]">
        <p className="font-semibold text-ink">Reveal email for Omar H.</p>
        <p className="mt-1 text-muted">You&apos;ll see the credit cost here before anything is charged.</p>
        <div className="mt-2 flex gap-2">
          <span className="rounded bg-brand-green px-2.5 py-1 font-medium text-white">Confirm</span>
          <span className="rounded border border-line-strong bg-white px-2.5 py-1 font-medium text-ink">Cancel</span>
        </div>
      </div>
    </AppWindow>
  );
}
