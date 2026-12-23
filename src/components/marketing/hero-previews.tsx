// Product previews for the product-page heroes (C-108). Each shows the part of the real search screen that its
// page sells, using the app's own column and filter names and its own handle marks (`Handles`), inside the
// approved palette. Fictional records from src/lib/marketing/hero-previews.ts; contact values never appear,
// only whether one is on file. Static: nothing here searches.
import { Check, ChevronDown, Lock, Minus, Search, SlidersHorizontal, Star, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { Handles } from "@/components/search/handles";
import { APP_PALETTE } from "@/lib/design/approved-palette";
import { B2B_PREVIEW, COMPANY_PREVIEW, type CompanyRow, LOCAL_PREVIEW, PEOPLE_PREVIEW } from "@/lib/marketing/hero-previews";
import { DemoTag } from "./kit";

/** The app window: a slim top bar with the section name, then the screen. */
function AppWindow({ section, label, children }: { section: string; label: string; children: ReactNode }) {
  return (
    <figure className="min-w-0" style={APP_PALETTE}>
      <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white text-ink shadow-[0_34px_70px_-34px_rgb(48_52_45/0.55)]">
        <div className="flex items-center justify-between gap-3 border-b border-black/10 bg-cream/70 px-4 py-2.5">
          <span className="flex items-center gap-2 text-[13px] font-semibold text-black"><LogoSymbol size={16} />{section}</span>
          <DemoTag />
        </div>
        {children}
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

function SearchBox({ value }: { value: string }) {
  return (
    <p className="flex h-10 items-center gap-2 rounded-lg border border-black/15 bg-white px-3 text-sm text-black">
      <Search size={15} aria-hidden className="text-olive" />{value}
    </p>
  );
}

function Chip({ label, value, exclude }: { label: string; value: string; exclude?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", exclude ? "border border-dashed border-black/30 bg-white text-black" : "bg-sage text-olive-dark")}>
      {exclude && <Minus size={11} strokeWidth={3} aria-hidden />}
      <span className="font-medium opacity-75">{exclude ? `Not ${label.toLowerCase()}:` : `${label}:`}</span> {value}
      <X size={11} aria-hidden className="opacity-60" />
    </span>
  );
}

function OnFile({ on, what }: { on: boolean; what: string }) {
  return on ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-black/10 px-2 py-0.5 text-[11px] font-medium text-cream-muted" title={`${what} on file`}>
      <Lock size={10} aria-hidden />On file
    </span>
  ) : (
    <span className="text-[12px] text-cream-muted">—<span className="sr-only">No {what.toLowerCase()} on file</span></span>
  );
}

const TH = "whitespace-nowrap px-3 py-2 text-start text-[11px] font-semibold text-cream-muted";
const TD = "whitespace-nowrap px-3 py-2.5 align-middle";

function CompanyTable({ rows, extra }: { rows: CompanyRow[]; extra?: boolean }) {
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="border-b border-black/10 bg-cream/40">
        <tr>
          {extra && <th scope="col" className={TH}><span className="sr-only">Selected</span></th>}
          <th scope="col" className={TH}>Company</th>
          {!extra && <th scope="col" className={cx(TH, "hidden sm:table-cell")}>Industry</th>}
          <th scope="col" className={cx(TH, "text-end")}>Employees</th>
          <th scope="col" className={cx(TH, extra ? "hidden md:table-cell" : "hidden xl:table-cell")}>Headquarters</th>
          {extra && <th scope="col" className={cx(TH, "hidden sm:table-cell")}>People</th>}
          <th scope="col" className={cx(TH, extra ? "hidden sm:table-cell" : "hidden xl:table-cell")}>Email</th>
          <th scope="col" className={TH}>Handles</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-black/[0.06]">
        {rows.map((r) => (
          <tr key={r.name} className={cx(r.picked && "bg-sage-faint")}>
            {extra && (
              <td className={cx(TD, "w-8")}>
                <span aria-hidden className={cx("flex size-4 items-center justify-center rounded border", r.picked ? "border-olive bg-olive text-cream" : "border-black/25")}>{r.picked && <Check size={10} strokeWidth={3} />}</span>
                {r.picked && <span className="sr-only">Selected</span>}
              </td>
            )}
            <th scope="row" className={cx(TD, "font-semibold text-black")}>
              <span className="flex items-center gap-2">
                <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md bg-sage text-[11px] font-bold text-olive-dark">{r.name[0]}</span>
                {r.name}
              </span>
            </th>
            {!extra && <td className={cx(TD, "hidden sm:table-cell")}><span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-black">{r.industry}</span></td>}
            <td className={cx(TD, "text-end tabular-nums text-black")}>{r.employees}</td>
            <td className={cx(TD, "hidden text-cream-muted", extra ? "md:table-cell" : "xl:table-cell")}>{r.hq}</td>
            {extra && <td className={cx(TD, "hidden font-semibold text-olive sm:table-cell")}>{r.people}</td>}
            <td className={cx(TD, extra ? "hidden sm:table-cell" : "hidden xl:table-cell")}><OnFile on={r.email} what="General email" /></td>
            <td className={TD}><Handles items={r.handles} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** B2B: the whole search screen. Record-type tabs, a filter rail, company results. */
export function B2BPreview() {
  const p = B2B_PREVIEW;
  return (
    <AppWindow section="Search" label="Example: one UAEGTM search with record-type tabs, filters and company results (fictional data).">
      <div className="border-b border-black/10 px-4 pt-3">
        <ul className="flex gap-1" aria-label="Record types">
          {p.tabs.map((t, i) => (
            <li key={t} className={cx("rounded-t-lg px-3 py-2 text-[13px] font-semibold", i === 0 ? "border-b-2 border-olive text-black" : "text-cream-muted")}>{t}</li>
          ))}
        </ul>
      </div>
      <div className="grid sm:grid-cols-[11rem_minmax(0,1fr)]">
        <div className="hidden border-r border-black/10 bg-cream/40 p-3 sm:block">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-black"><SlidersHorizontal size={13} aria-hidden className="text-olive" />Filters</p>
          {p.filters.map((g) => (
            <div key={g.group} className="mt-3">
              <p className="flex items-center justify-between text-[12px] font-semibold text-black">{g.group}<ChevronDown size={12} aria-hidden className="text-cream-muted" /></p>
              <ul className="mt-1.5 space-y-1">
                {g.options.map(([o, on]) => (
                  <li key={o} className="flex items-center gap-2 text-[12px] text-black">
                    <span aria-hidden className={cx("flex size-3.5 items-center justify-center rounded-[4px] border", on ? "border-olive bg-olive text-cream" : "border-black/25 bg-white")}>{on && <Check size={9} strokeWidth={3.5} />}</span>
                    {o}{on && <span className="sr-only"> (selected)</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="min-w-0">
          <div className="p-3"><SearchBox value={p.query} /></div>
          <CompanyTable rows={p.rows} />
        </div>
      </div>
    </AppWindow>
  );
}

/** Companies: include and exclude chips over a wide firmographic table, with a selection bar. */
export function CompanyPreview() {
  const p = COMPANY_PREVIEW;
  const picked = p.rows.filter((r) => r.picked).length;
  return (
    <AppWindow section="Companies" label="Example: company search with include and exclude filters and selected companies (fictional data).">
      <div className="space-y-2.5 p-4">
        <SearchBox value={p.query} />
        <p className="flex flex-wrap gap-1.5" aria-label="Filters applied">
          {p.chips.map((c) => <Chip key={`${c.label}-${c.value}`} {...c} />)}
        </p>
      </div>
      <CompanyTable rows={p.rows} extra />
      <div className="flex items-center justify-between gap-3 border-t border-black/10 bg-black px-4 py-2.5 text-cream">
        <span className="text-[13px] font-semibold">{picked} selected</span>
        <span className="flex gap-2">
          <span className="rounded-full bg-cream px-3 py-1 text-[12px] font-semibold text-black">Save to list</span>
          <span className="hidden rounded-full border border-white/25 px-3 py-1 text-[12px] font-semibold sm:inline">Export</span>
        </span>
      </div>
    </AppWindow>
  );
}

/** Local businesses: the has / doesn't-have panel beside business rows and their presence marks. */
export function LocalPreview() {
  const p = LOCAL_PREVIEW;
  return (
    <AppWindow section="Local businesses" label="Example: local business search by category and area, filtered by channels they have and don't have (fictional data).">
      <div className="grid gap-px bg-black/10 md:grid-cols-[minmax(0,1fr)_13.5rem]">
        <div className="min-w-0 bg-white">
          <div className="flex flex-wrap gap-2 p-4">
            <span className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-black/15 px-3 text-sm text-black"><Search size={15} aria-hidden className="text-olive" />{p.category}</span>
            <span className="flex h-10 items-center gap-1.5 rounded-lg border border-black/15 px-3 text-sm text-black">{p.emirate}<ChevronDown size={14} aria-hidden className="text-cream-muted" /></span>
          </div>
          <p className="flex flex-wrap gap-1.5 px-4 pb-3" aria-label="Areas">
            {p.areas.map((a) => <Chip key={a} label="Area" value={a} />)}
          </p>
          <ul className="divide-y divide-black/[0.06] border-t border-black/10">
            {p.rows.map((r) => (
              <li key={r.name} className="flex items-center gap-3 px-4 py-3">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-sm font-bold text-olive-dark">{r.name[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-black">{r.name}</span>
                  <span className="block truncate text-[12px] text-cream-muted">{r.category} · {r.area}</span>
                </span>
                <span className="hidden text-[11px] font-semibold text-cream-muted sm:block">{r.website ? "Website" : "No website"}</span>
                <Handles items={r.handles} />
                <OnFile on={r.phone} what="Phone" />
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-cream/50 p-4 text-[12px]">
          <p className="font-semibold text-black">Has</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">{p.has.map((h) => <li key={h} className="rounded-full bg-sage px-2.5 py-1 font-semibold text-olive-dark">{h}</li>)}</ul>
          <p className="mt-4 font-semibold text-black">Doesn&apos;t have</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">{p.hasNot.map((h) => <li key={h} className="inline-flex items-center gap-1 rounded-full border border-dashed border-black/30 bg-white px-2.5 py-1 font-semibold text-black"><Minus size={11} strokeWidth={3} aria-hidden />{h}</li>)}</ul>
          <p className="mt-4 font-semibold text-black">Rating &amp; reviews</p>
          <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-semibold text-black ring-1 ring-black/10"><Star size={11} aria-hidden className="fill-olive text-olive" />{p.rating}</p>
          <p className="mt-4 leading-5 text-cream-muted">Each of the 13 channels works both ways.</p>
        </div>
      </div>
    </AppWindow>
  );
}

/** Decision-makers: exact titles, people rows, and the open person with their company. */
export function PeoplePreview() {
  const p = PEOPLE_PREVIEW;
  const x = p.person;
  return (
    <AppWindow section="People" label="Example: people search by exact job title, with one person opened beside their company (fictional data).">
      <div className="space-y-2.5 border-b border-black/10 p-4">
        <div className="rounded-lg border border-black/15 px-3 py-2">
          <p className="text-[11px] font-semibold text-cream-muted">Job titles · matched exactly</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            {p.titles.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-md bg-olive px-2 py-1 text-xs font-semibold text-cream">{t}<X size={11} aria-hidden className="opacity-70" /></span>)}
          </p>
        </div>
        <p className="flex flex-wrap gap-1.5" aria-label="Filters applied">{p.chips.map((c) => <Chip key={c.value} {...c} />)}</p>
      </div>
      <div className="grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <ul className="divide-y divide-black/[0.06] border-b border-black/10 md:border-b-0 md:border-r">
          {p.rows.map((r) => (
            <li key={r.name} className={cx("flex items-center gap-3 px-4 py-3", r.picked && "bg-sage-faint")}>
              <span aria-hidden className={cx("flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold", r.picked ? "bg-olive text-cream" : "bg-sage text-olive-dark")}>{r.name[0]}</span>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold text-black">{r.name}{r.picked && <span className="sr-only"> (open)</span>}</span>
                <span className="block truncate text-[12px] text-cream-muted">{r.title} · {r.company}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="p-4">
          <p className="text-[15px] font-bold text-black">{x.name}</p>
          <p className="text-[12px] text-cream-muted">{x.title} · {x.seniority} · {x.fn} · {x.location}</p>
          <div className="mt-3 rounded-xl border border-black/10 bg-cream/50 p-3">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-black">
              <span aria-hidden className="flex size-6 items-center justify-center rounded-md bg-sage text-[11px] font-bold text-olive-dark">{x.company.name[0]}</span>{x.company.name}
            </p>
            <p className="mt-1 text-[12px] text-cream-muted">{x.company.industry} · {x.company.size} people · {x.company.hq} · {x.company.domain}</p>
          </div>
          <dl className="mt-3 space-y-1.5">
            {x.fields.map(([f, on]) => (
              <div key={f} className="flex items-center justify-between gap-3 text-[13px]">
                <dt className="text-black">{f}</dt>
                <dd>{on ? <span className="inline-flex items-center gap-1 rounded-full border border-black/10 px-2 py-0.5 text-[11px] font-medium text-cream-muted"><Lock size={10} aria-hidden />On file · locked</span> : <span className="text-cream-muted">Not on file</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </AppWindow>
  );
}

export const HERO_PREVIEWS: Record<string, () => ReactNode> = { b2b: B2BPreview, companies: CompanyPreview, local: LocalPreview, people: PeoplePreview };
