"use client";
// The customer app's three search screens as a branded screenshot (C-111): Find companies, Find people and
// Find local businesses, switched by tabs. Same toolbar, filter sidebar and columns as the app
// (b2b-search.tsx, local-search.tsx), in the approved palette. Fictional records from app-shots.ts; contact
// values never appear (Reveal or a dash); no result or facet counts. Static: nothing here searches.
import { Bookmark, BookmarkPlus, Building2, ChevronDown, ChevronLeft, ChevronRight, Columns3, Globe, Lock, Search, SlidersHorizontal, Sparkles, Star, Store, UsersRound, X } from "lucide-react";
import { useState } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { Flag } from "@/components/search/cells";
import { Handles } from "@/components/search/handles";
import { APP_PALETTE } from "@/lib/design/approved-palette";
import { SHOTS, type ShotFacet, type ShotKind } from "@/lib/marketing/app-shots";

type Shots = typeof SHOTS;

const KINDS: ShotKind[] = ["companies", "people", "local"];
const ICON = { companies: Building2, people: UsersRound, local: Store } as const;

const TH = "h-10 whitespace-nowrap px-3 text-start text-[11.5px] font-semibold text-cream-muted";
const TD = "h-12 whitespace-nowrap px-3 align-middle text-[12.5px]";

function Reveal({ on, what }: { on: boolean; what: string }) {
  return on ? (
    <span className="inline-flex items-center gap-1 rounded-lg border border-olive/25 bg-sage-faint px-2.5 py-1 text-[11.5px] font-semibold text-olive-dark"><Lock size={11} aria-hidden />Reveal<span className="sr-only"> {what} (on file)</span></span>
  ) : (
    <span className="text-cream-muted">—<span className="sr-only">No {what} on file</span></span>
  );
}

function Facet({ f }: { f: ShotFacet }) {
  return (
    <div className="border-t border-black/[0.07] px-4 py-3">
      <p className="flex items-center justify-between text-[12.5px] font-semibold text-black">
        {f.title}
        <ChevronDown size={14} aria-hidden className={cx("text-cream-muted", f.open && "rotate-180")} />
      </p>
      {f.open && (
        <div className="mt-2.5 space-y-1.5">
          {f.searchable && <p className="flex h-8 items-center gap-1.5 rounded-lg border border-black/10 px-2.5 text-[11.5px] text-cream-muted"><Search size={12} aria-hidden />Search {f.title.toLowerCase()}…</p>}
          {f.tokens && (
            <p className="flex min-h-9 flex-wrap items-center gap-1 rounded-lg border-2 border-olive/40 px-1.5 py-1">
              {f.tokens.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-md bg-sage px-2 py-0.5 text-[11.5px] font-semibold text-olive-dark">{t}<X size={10} aria-hidden /></span>)}
              <span className="px-1 text-[11.5px] text-cream-muted">Add a title (up to 5)</span>
            </p>
          )}
          {f.options?.map(([o, on]) => (
            <p key={o} className="flex items-center gap-2 text-[12px] text-black">
              <span aria-hidden className={cx("flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border", on ? "border-olive bg-olive" : "border-black/25")} />
              <span className="truncate">{o}</span>{on && <span className="sr-only"> (selected)</span>}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function Rows({ kind, shots }: { kind: ShotKind; shots: Shots }) {
  if (kind === "companies")
    return (
      <table className="w-full table-fixed text-left">
        <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
          <tr>
            <th scope="col" className={cx(TH, "w-9 pr-0")}><span className="sr-only">Select</span></th>
            <th scope="col" className={cx(TH, "w-[30%]")}>Company</th>
            <th scope="col" className={cx(TH, "hidden w-[17%] md:table-cell")}>Industry</th>
            <th scope="col" className={cx(TH, "w-[13%] text-end")}>Employees</th>
            <th scope="col" className={cx(TH, "hidden w-[14%] lg:table-cell")}>Headquarters</th>
            <th scope="col" className={cx(TH, "hidden w-[8%] text-end xl:table-cell")}>People</th>
            <th scope="col" className={cx(TH, "hidden w-[11%] sm:table-cell")}>Email</th>
            <th scope="col" className={cx(TH, "hidden w-[11%] xl:table-cell")}>Phone</th>
            <th scope="col" className={cx(TH, "w-[16%]")}>Handles</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.06]">
          {shots.companies.rows.map((r) => (
            <tr key={r.name}>
              <td className={cx(TD, "pr-0")}><span aria-hidden className="block size-3.5 rounded-[4px] border border-black/25" /></td>
              <th scope="row" className={cx(TD, "font-normal")}>
                <span className="flex min-w-0 items-center gap-2.5">
                  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sage text-[12px] font-bold text-olive-dark">{r.name[0]}</span>
                  <span className="min-w-0"><span className="block truncate font-semibold text-black">{r.name}</span><span className="block truncate text-[11px] text-cream-muted">{r.domain}</span></span>
                </span>
              </th>
              <td className={cx(TD, "hidden md:table-cell")}><span className="inline-block max-w-full truncate rounded-full bg-sage-faint px-2.5 py-0.5 text-[11px] font-semibold text-olive-dark">{r.industry}</span></td>
              <td className={cx(TD, "text-end tabular-nums text-black")}>{r.employees}</td>
              <td className={cx(TD, "hidden lg:table-cell")}><span className="flex items-center gap-1.5 text-black"><Flag code={r.flag} />{r.hq}</span></td>
              <td className={cx(TD, "hidden text-end tabular-nums text-black xl:table-cell")}>{r.people}</td>
              <td className={cx(TD, "hidden sm:table-cell")}><Reveal on={r.email} what="general email" /></td>
              <td className={cx(TD, "hidden xl:table-cell")}><Reveal on={r.phone} what="main phone" /></td>
              <td className={TD}><Handles items={r.handles} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (kind === "people")
    return (
      <table className="w-full table-fixed text-left">
        <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
          <tr>
            <th scope="col" className={cx(TH, "w-9 pr-0")}><span className="sr-only">Select</span></th>
            <th scope="col" className={cx(TH, "w-[18%]")}>Name</th>
            <th scope="col" className={cx(TH, "w-[22%]")}>Job title</th>
            <th scope="col" className={cx(TH, "hidden w-[20%] md:table-cell")}>Company</th>
            <th scope="col" className={cx(TH, "hidden w-[10%] text-end xl:table-cell")}>Headcount</th>
            <th scope="col" className={cx(TH, "hidden w-[13%] lg:table-cell")}>Location</th>
            <th scope="col" className={cx(TH, "w-[12%]")}>Email</th>
            <th scope="col" className={cx(TH, "hidden w-[11%] sm:table-cell")}>Phone</th>
            <th scope="col" className={cx(TH, "hidden w-[8%] xl:table-cell")}>Handles</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.06]">
          {shots.people.rows.map((r) => (
            <tr key={r.name}>
              <td className={cx(TD, "pr-0")}><span aria-hidden className="block size-3.5 rounded-[4px] border border-black/25" /></td>
              <th scope="row" className={cx(TD, "truncate font-semibold text-black")}>{r.name}</th>
              <td className={cx(TD, "truncate text-black")}>{r.title}</td>
              <td className={cx(TD, "hidden truncate text-black md:table-cell")}>{r.company}</td>
              <td className={cx(TD, "hidden text-end tabular-nums text-black xl:table-cell")}>{r.headcount}</td>
              <td className={cx(TD, "hidden lg:table-cell")}><span className="flex items-center gap-1.5 text-black"><Flag code={r.flag} />{r.location}</span></td>
              <td className={TD}><Reveal on={r.email} what="email" /></td>
              <td className={cx(TD, "hidden sm:table-cell")}><Reveal on={r.phone} what="direct phone" /></td>
              <td className={cx(TD, "hidden xl:table-cell")}><Handles items={r.handles} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  return (
    <table className="w-full table-fixed text-left">
      <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
        <tr>
          <th scope="col" className={cx(TH, "w-9 pr-0")}><span className="sr-only">Select</span></th>
          <th scope="col" className={cx(TH, "w-[22%]")}>Business</th>
          <th scope="col" className={cx(TH, "hidden w-[19%] md:table-cell")}>Category</th>
          <th scope="col" className={cx(TH, "hidden w-[11%] lg:table-cell")}>Emirate</th>
          <th scope="col" className={cx(TH, "hidden w-[16%] xl:table-cell")}>Website</th>
          <th scope="col" className={cx(TH, "w-[12%]")}>Email</th>
          <th scope="col" className={cx(TH, "hidden w-[12%] sm:table-cell")}>Phone</th>
          <th scope="col" className={cx(TH, "hidden w-[10%] lg:table-cell")}>Handles</th>
          <th scope="col" className={cx(TH, "w-[14%] text-end sm:w-[9%]")}>Rating</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-black/[0.06]">
        {shots.local.rows.map((r) => (
          <tr key={r.name}>
            <td className={cx(TD, "pr-0")}><span aria-hidden className="block size-3.5 rounded-[4px] border border-black/25" /></td>
            <th scope="row" className={cx(TD, "truncate font-semibold text-black")}>{r.name}</th>
            <td className={cx(TD, "hidden truncate text-black md:table-cell")}>{r.category}</td>
            <td className={cx(TD, "hidden text-black lg:table-cell")}>{r.emirate}</td>
            <td className={cx(TD, "hidden xl:table-cell")}>{r.website ? <span className="flex min-w-0 items-center gap-1.5 text-olive"><Globe size={13} aria-hidden className="shrink-0" /><span className="truncate">{r.website}</span></span> : <span className="text-cream-muted">—</span>}</td>
            <td className={TD}><Reveal on={r.email} what="email" /></td>
            <td className={cx(TD, "hidden sm:table-cell")}><Reveal on={r.phone} what="phone" /></td>
            <td className={cx(TD, "hidden lg:table-cell")}><Handles items={r.handles} /></td>
            <td className={cx(TD, "text-end tabular-nums text-black")}>{r.rating ? <span className="inline-flex items-center gap-1"><Star size={12} aria-hidden className="fill-olive text-olive" />{r.rating}</span> : <span className="text-cream-muted">—</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** `shots` swaps in a page's own fictional records and filters (industry pages, C-115). */
export function AppShot({ initial = "companies", shots = SHOTS }: { initial?: ShotKind; shots?: Shots }) {
  const [kind, setKind] = useState<ShotKind>(initial);
  const s = shots[kind];
  const Icon = ICON[kind];
  return (
    <div className="min-w-0" style={APP_PALETTE}>
      <div role="tablist" aria-label="Search screens" className="mx-auto mb-5 flex w-fit gap-1 rounded-full border border-black/10 bg-white p-1 shadow-[0_2px_8px_-4px_rgb(48_52_45/0.25)]">
        {KINDS.map((k) => {
          const T = ICON[k];
          return (
            <button key={k} type="button" role="tab" aria-selected={k === kind} onClick={() => setKind(k)} className={cx("inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive sm:px-4", k === kind ? "bg-olive text-cream" : "text-black hover:bg-cream")}>
              <T size={14} aria-hidden />{shots[k].tab}
            </button>
          );
        })}
      </div>
      <figure role="tabpanel" aria-label={s.title} className="overflow-hidden rounded-[22px] border border-black/10 bg-white text-black shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_2px_6px_-2px_rgb(48_52_45/0.12),0_50px_100px_-50px_rgb(48_52_45/0.6)]">
        {/* app page header */}
        <div className="relative flex items-center justify-between gap-3 border-b border-black/[0.08] bg-[linear-gradient(180deg,#FBF8F2,#fff)] px-5 py-4">
          <span className="flex items-center gap-3">
            <span aria-hidden className="flex size-10 items-center justify-center rounded-xl border border-black/10 bg-white text-olive shadow-[0_2px_6px_-2px_rgb(48_52_45/0.2)]"><Icon size={19} /></span>
            <span className="text-[19px] font-bold tracking-[-0.02em] text-black">{s.title}</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="hidden rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted sm:inline">Demonstration data</span>
            <LogoSymbol size={18} />
          </span>
        </div>
        {/* toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-black/[0.08] px-4 py-3">
          <span className="hidden items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-[12px] font-semibold lg:inline-flex"><Bookmark size={13} aria-hidden />Saved searches</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-olive px-3 py-1.5 text-[12px] font-semibold text-cream"><SlidersHorizontal size={13} aria-hidden />Filters{s.active.length > 0 && <span className="flex size-4 items-center justify-center rounded-full bg-cream text-[10px] text-olive">{s.active.length}</span>}</span>
          <span className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-black/10 px-3 text-[12px] text-cream-muted"><Search size={13} aria-hidden className="shrink-0" /><span className="truncate">{s.placeholder}</span></span>
          <span className="hidden items-center gap-1.5 rounded-lg bg-olive px-3 py-1.5 text-[12px] font-semibold text-cream md:inline-flex"><Sparkles size={13} aria-hidden />Research with Habibi</span>
          <span className="hidden items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-[12px] font-semibold xl:inline-flex"><BookmarkPlus size={13} aria-hidden />Save search</span>
          <span className="hidden rounded-lg border border-black/10 px-3 py-1.5 text-[12px] font-semibold sm:inline">Export</span>
          <span className="hidden items-center gap-1 rounded-lg border border-black/10 px-3 py-1.5 text-[12px] font-semibold xl:inline-flex">Name A–Z<ChevronDown size={12} aria-hidden /></span>
        </div>
        <div className="grid md:grid-cols-[14.5rem_minmax(0,1fr)]">
          <aside className="hidden border-r border-black/[0.08] md:block">
            <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
              <span className="text-[13px] font-bold text-black">Filters</span>
              {s.active.length > 0 && <span className="text-[11.5px] font-semibold text-olive">Clear all</span>}
            </div>
            {s.active.length > 0 && (
              <div className="px-4 pb-3">
                <p className="text-[11px] font-semibold text-cream-muted">Active filters</p>
                <p className="mt-1.5 flex flex-wrap gap-1">{s.active.map((a) => <span key={a} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-olive-dark">{a}<X size={10} aria-hidden /></span>)}</p>
              </div>
            )}
            {s.facets.map((f) => <Facet key={f.title} f={f} />)}
          </aside>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-[13px] font-semibold text-black">Results</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-2.5 py-1 text-[11.5px] font-semibold"><Columns3 size={12} aria-hidden />Columns</span>
            </div>
            <Rows kind={kind} shots={shots} />
            <div className="flex items-center justify-end gap-2 border-t border-black/[0.08] px-4 py-3 text-[11.5px]">
              <span className="text-cream-muted">Rows per page</span>
              <span className="rounded-md border border-black/10 px-2 py-0.5 font-semibold">50</span>
              <span className="inline-flex items-center gap-0.5 rounded-md border border-black/10 px-2 py-0.5 text-cream-muted"><ChevronLeft size={11} aria-hidden />Previous</span>
              <span className="rounded-md bg-olive px-2 py-0.5 font-semibold text-cream">1</span>
              <span className="inline-flex items-center gap-0.5 rounded-md border border-black/10 px-2 py-0.5 font-semibold">Next<ChevronRight size={11} aria-hidden /></span>
            </div>
          </div>
        </div>
      </figure>
    </div>
  );
}
