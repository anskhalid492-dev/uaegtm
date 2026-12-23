// Product page heroes (C-108, refined C-109): four compositions that share one brand system. Each pairs the
// page's headline with the part of the real search screen it sells, using the app's own column, filter and
// label names and its own `Handles` and `AvailabilityIcons`, inside the approved palette. Fictional records
// from src/lib/marketing/hero-previews.ts; contact values never appear, only whether one is on file. Static.
//
//   B2B          headline centred, the full prospecting screen wide underneath
//   Companies    headline left, an account list beside the open company profile
//   Local        screen left (areas as its spine), headline right
//   People       editorial band (headline | copy + buttons), the people table full width underneath
import { ArrowRight, Check, ChevronDown, ChevronRight, ListPlus, Lock, MapPin, Minus, Search, SlidersHorizontal, Users, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { AvailabilityIcons, COMPANY_AVAILABILITY } from "@/components/search/availability";
import { Handles } from "@/components/search/handles";
import { APP_PALETTE } from "@/lib/design/approved-palette";
import type { FunnelContent } from "@/lib/marketing/funnel";
import { B2B_PREVIEW, COMPANY_PREVIEW, type Facet, LOCAL_PREVIEW, PEOPLE_PREVIEW, size } from "@/lib/marketing/hero-previews";
import type { PageCopy } from "@/lib/marketing/inventory";
import { Breadcrumbs, DemoTag, Eyebrow, Painted, WRAP } from "./kit";

/* ------------------------------------------------------------------ shared screen parts */

const SHADOW = "shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_2px_6px_-2px_rgb(48_52_45/0.12),0_40px_80px_-40px_rgb(48_52_45/0.55)]";

function AppWindow({ section, label, children }: { section: string; label: string; children: ReactNode }) {
  return (
    <figure className="relative min-w-0" style={APP_PALETTE}>
      <div className={cx("overflow-hidden rounded-[20px] border border-black/10 bg-white text-black", SHADOW)}>
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] bg-[#FBF8F2] px-4 py-2">
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-black"><LogoSymbol size={15} />{section}</span>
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
    <p className="flex h-9 items-center gap-2 rounded-lg border border-black/15 bg-white px-3 text-[13px] text-black ring-2 ring-olive/15">
      <Search size={14} aria-hidden className="shrink-0 text-olive" />
      <span className="truncate">{value}</span>
    </p>
  );
}

function Chip({ label, value, exclude }: { label: string; value: string; exclude?: boolean }) {
  return (
    <span className={cx("inline-flex h-7 items-center gap-1 rounded-full pl-2.5 pr-2 text-[11.5px] font-semibold", exclude ? "border border-dashed border-black/35 bg-white text-black" : "bg-sage text-olive-dark")}>
      {exclude && <Minus size={11} strokeWidth={3} aria-hidden />}
      <span className="font-medium">{label}:</span>
      {value}
      <X size={11} aria-hidden className="ml-0.5 opacity-50" />
    </span>
  );
}

function Box({ on }: { on: boolean }) {
  return <span aria-hidden className={cx("flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border", on ? "border-olive bg-olive text-cream" : "border-black/25 bg-white")}>{on && <Check size={9} strokeWidth={3.5} />}</span>;
}

function FacetBlock({ f }: { f: Facet }) {
  return (
    <div className="border-t border-black/[0.07] py-2.5 first:border-0 first:pt-0">
      <p className="flex items-center justify-between text-[11.5px] font-semibold text-black">{f.title}<ChevronDown size={12} aria-hidden className="text-cream-muted" /></p>
      <ul className="mt-1.5 space-y-1">
        {f.options.map(([o, on]) => <li key={o} className="flex items-center gap-2 text-[12px] text-black"><Box on={on} />{o}{on && <span className="sr-only"> (selected)</span>}</li>)}
      </ul>
    </div>
  );
}

function OnFile({ on, what }: { on: boolean; what: string }) {
  return on ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-black/10 px-2 py-0.5 text-[11px] font-medium text-cream-muted"><Lock size={10} aria-hidden />On file<span className="sr-only"> ({what})</span></span>
  ) : (
    <span className="text-[12px] text-cream-muted">—<span className="sr-only">No {what} on file</span></span>
  );
}

const TH = "h-8 whitespace-nowrap px-3 text-start text-[11px] font-semibold text-cream-muted";
const TD = "h-11 whitespace-nowrap px-3 align-middle";
const ROW = { hover: "bg-[#FBF8F2]", selected: "bg-sage-faint" } as const;

function Monogram({ name, round }: { name: string; round?: boolean }) {
  return <span aria-hidden className={cx("flex size-6 shrink-0 items-center justify-center bg-sage text-[11px] font-bold text-olive-dark", round ? "rounded-full" : "rounded-md")}>{name[0]}</span>;
}

/* ------------------------------------------------------------------ previews */

function B2BScreen() {
  const p = B2B_PREVIEW;
  return (
    <AppWindow section="Search" label="Example: a UAEGTM search for hospitality companies in Dubai, with filters and results (fictional data).">
      <div className="border-b border-black/[0.08] px-4 pt-2">
        <ul className="flex" aria-label="Record types">
          {p.tabs.map((t, i) => <li key={t} className={cx("px-3 py-2 text-[12.5px] font-semibold", i === 0 ? "border-b-2 border-olive text-black" : "text-cream-muted")}>{t}</li>)}
        </ul>
      </div>
      <div className="grid md:grid-cols-[12.5rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-black/[0.08] bg-[#FBF8F2] p-3.5 md:block">
          <p className="mb-2.5 flex items-center gap-1.5 text-[12px] font-semibold text-black"><SlidersHorizontal size={13} aria-hidden className="text-olive" />Filters</p>
          {p.facets.map((f) => <FacetBlock key={f.title} f={f} />)}
        </aside>
        <div className="min-w-0">
          <div className="space-y-2 p-3.5">
            <SearchBox value={p.query} />
            <p className="flex flex-wrap gap-1.5" aria-label="Filters applied">{p.chips.map((c) => <Chip key={c.value} {...c} />)}</p>
          </div>
          <table className="w-full table-fixed text-left text-[12.5px]">
            <thead className="border-y border-black/[0.08] bg-[#FBF8F2]">
              <tr>
                <th scope="col" className={cx(TH, "w-[40%] sm:w-[30%]")}>Company</th>
                <th scope="col" className={cx(TH, "hidden w-[16%] sm:table-cell")}>Industry</th>
                <th scope="col" className={cx(TH, "w-[24%] text-end sm:w-[13%]")}>Employees</th>
                <th scope="col" className={cx(TH, "hidden w-[11%] lg:table-cell")}>Size</th>
                <th scope="col" className={cx(TH, "hidden w-[9%] text-end xl:table-cell")}>People</th>
                <th scope="col" className={cx(TH, "hidden w-[13%] sm:table-cell")}>Email</th>
                <th scope="col" className={cx(TH, "w-[36%] sm:w-[15%]")}>Handles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {p.rows.map((r) => (
                <tr key={r.name} className={cx(r.state && ROW[r.state])}>
                  <th scope="row" className={cx(TD, "font-semibold text-black")}><span className="flex min-w-0 items-center gap-2"><Monogram name={r.name} /><span className="truncate">{r.name}</span></span></th>
                  <td className={cx(TD, "hidden sm:table-cell")}><span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold">{r.industry}</span></td>
                  <td className={cx(TD, "text-end tabular-nums")}>{r.employees}</td>
                  <td className={cx(TD, "hidden truncate text-cream-muted lg:table-cell")}>{size(r.size).replace(" employees", "")}</td>
                  <td className={cx(TD, "hidden text-end font-semibold tabular-nums text-olive xl:table-cell")}>{r.people}</td>
                  <td className={cx(TD, "hidden sm:table-cell")}><OnFile on={r.email} what="general email" /></td>
                  <td className={TD}><Handles items={r.handles} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppWindow>
  );
}

function CompanyScreen() {
  const p = COMPANY_PREVIEW;
  const c = p.profile;
  return (
    <AppWindow section="Companies" label="Example: researching one logistics company from a filtered list, with its firmographics and people (fictional data).">
      <div className="grid sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="min-w-0 border-b border-black/[0.08] sm:border-b-0 sm:border-r">
          <div className="space-y-2 p-3.5">
            <SearchBox value={p.query} />
            <p className="flex flex-wrap gap-1.5" aria-label="Filters applied">{p.chips.map((ch) => <Chip key={`${ch.label}${ch.value}`} {...ch} />)}</p>
          </div>
          <ul className="divide-y divide-black/[0.06] border-t border-black/[0.08]">
            {p.list.map((r) => (
              <li key={r.name} className={cx("flex items-center gap-2.5 px-3.5 py-2.5", r.state === "open" && "bg-sage-faint shadow-[inset_3px_0_0_var(--color-olive)]")}>
                <Monogram name={r.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-black">{r.name}{r.state === "open" && <span className="sr-only"> (open)</span>}</span>
                  <span className="block truncate text-[11.5px] text-cream-muted">{r.line}</span>
                </span>
                {r.state === "saved" ? <span className="rounded-full bg-black px-2 py-0.5 text-[10.5px] font-semibold text-cream">In list</span> : <ChevronRight size={14} aria-hidden className="text-cream-muted" />}
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-olive text-base font-bold text-cream">{c.name[0]}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-bold text-black">{c.name}</span>
                <span className="block truncate text-[12px] text-cream-muted">{c.domain}</span>
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-olive px-2.5 py-1 text-[11.5px] font-semibold text-cream"><ListPlus size={12} aria-hidden />Add to list</span>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-black/[0.08] pt-3.5">
            {c.facts.map(([k, v]) => (
              <div key={k} className={cx(k === "Headquarters" && "col-span-2")}>
                <dt className="text-[11px] font-semibold text-cream-muted">{k}</dt>
                <dd className={cx("text-[13px]", v === "Not on file" ? "italic text-cream-muted" : "font-medium text-black")}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-black/[0.08] pt-3">
            <span className="text-[11px] font-semibold text-cream-muted">Channels on file</span>
            <AvailabilityIcons items={COMPANY_AVAILABILITY(c.flags)} label="Company channels on file" />
          </div>
          <div className="mt-3 rounded-xl border border-black/[0.08] bg-[#FBF8F2] p-2.5">
            <p className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-cream-muted"><Users size={12} aria-hidden />People at this company</p>
            <ul className="mt-1.5 space-y-1">
              {c.people.map((x) => (
                <li key={x.name} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5 text-[12px]">
                  <Monogram name={x.name} round />
                  <span className="min-w-0 flex-1 truncate"><span className="font-semibold text-black">{x.name}</span> <span className="text-cream-muted">· {x.title}</span></span>
                  <OnFile on what="work email" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AppWindow>
  );
}

function LocalScreen() {
  const p = LOCAL_PREVIEW;
  return (
    <AppWindow section="Local businesses" label="Example: dental clinics in three Sharjah areas with no website, and which channels each has on file (fictional data).">
      <div className="grid sm:grid-cols-[10.5rem_minmax(0,1fr)]">
        <aside className="border-b border-black/[0.08] bg-olive p-3.5 text-cream sm:border-b-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-cream/80"><MapPin size={12} aria-hidden />Emirate</p>
          <p className="mt-1 flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5 text-[13px] font-semibold">{p.emirate}<ChevronDown size={13} aria-hidden /></p>
          <p className="mt-3.5 text-[11px] font-semibold text-cream/80">Areas</p>
          <ul className="mt-1.5 grid grid-cols-2 gap-1 sm:grid-cols-1">
            {p.areas.map(([a, on]) => (
              <li key={a} className={cx("flex items-center gap-2 rounded-md px-2 py-1 text-[12.5px]", on ? "bg-cream font-semibold text-black" : "text-cream/90")}>
                <span aria-hidden className={cx("flex size-3.5 items-center justify-center rounded-[4px] border", on ? "border-olive bg-olive text-cream" : "border-cream/60")}>{on && <Check size={9} strokeWidth={3.5} />}</span>
                {a}{on && <span className="sr-only"> (selected)</span>}
              </li>
            ))}
          </ul>
        </aside>
        <div className="min-w-0">
          <div className="space-y-2 p-3.5">
            <SearchBox value={p.query} />
            <p className="flex flex-wrap gap-1.5" aria-label="Filters applied">{p.chips.map((c) => <Chip key={c.value} {...c} />)}</p>
          </div>
          <table className="w-full table-fixed text-left text-[12.5px]">
            <thead className="border-y border-black/[0.08] bg-[#FBF8F2]">
              <tr>
                <th scope="col" className={cx(TH, "w-[46%] md:w-[42%]")}>Business</th>
                <th scope="col" className={cx(TH, "hidden w-[16%] md:table-cell")}>Website</th>
                <th scope="col" className={cx(TH, "w-[24%] md:w-[18%]")}>Phone</th>
                <th scope="col" className={cx(TH, "w-[30%] md:w-[24%]")}>Social media</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {p.rows.map((r) => (
                <tr key={r.name} className={cx(r.state && ROW[r.state])}>
                  <th scope="row" className={cx(TD, "h-12")}>
                    <span className="block truncate font-semibold text-black">{r.name}</span>
                    <span className="block truncate text-[11px] font-normal text-cream-muted">{r.category} · {r.area}</span>
                  </th>
                  <td className={cx(TD, "hidden md:table-cell")}>{r.website ? <OnFile on what="website" /> : <span className="rounded-full border border-dashed border-black/30 px-2 py-0.5 text-[11px] font-semibold text-black">None</span>}</td>
                  <td className={TD}><OnFile on={r.phone} what="phone" /></td>
                  <td className={TD}><Handles items={r.handles} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppWindow>
  );
}

function PeopleScreen() {
  const p = PEOPLE_PREVIEW;
  const picked = p.rows.filter((r) => r.state === "selected").length;
  return (
    <AppWindow section="People" label="Example: people with exact procurement titles at construction companies in Abu Dhabi, with contact availability (fictional data).">
      <div className="grid md:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-black/[0.08] bg-[#FBF8F2] p-3.5 md:block">
          <p className="text-[11.5px] font-semibold text-black">Job titles</p>
          <p className="mt-0.5 text-[10.5px] text-cream-muted">Matched exactly</p>
          <ul className="mt-2 flex flex-wrap gap-1">{p.titles.map((t) => <li key={t} className="inline-flex items-center gap-1 rounded-md bg-olive px-2 py-1 text-[11px] font-semibold text-cream">{t}<X size={10} aria-hidden className="opacity-70" /></li>)}</ul>
          <div className="mt-3 border-t border-black/[0.07] pt-2.5">{p.facets.map((f) => <FacetBlock key={f.title} f={f} />)}</div>
        </aside>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 p-3.5" aria-label="Filters applied">
            <span className="contents md:hidden">{p.titles.slice(0, 1).map((t) => <Chip key={t} label="Job title" value={t} />)}</span>
            {p.typed.map((c) => <Chip key={c.value} {...c} />)}
          </p>
          <table className="w-full table-fixed text-left text-[12.5px]">
            <thead className="border-y border-black/[0.08] bg-[#FBF8F2]">
              <tr>
                <th scope="col" className={cx(TH, "w-9 pr-0")}><span className="sr-only">Selected</span></th>
                <th scope="col" className={cx(TH, "w-[44%] sm:w-[32%]")}>Name</th>
                <th scope="col" className={cx(TH, "hidden w-[27%] sm:table-cell")}>Company</th>
                <th scope="col" className={cx(TH, "hidden w-[12%] lg:table-cell")}>Seniority</th>
                <th scope="col" className={cx(TH, "w-[25%] sm:w-[13%]")}>Email</th>
                <th scope="col" className={cx(TH, "w-[25%] sm:w-[13%]")}>Phone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {p.rows.map((r) => (
                <tr key={r.name} className={cx(r.state && ROW[r.state])}>
                  <td className={cx(TD, "pr-0")}><Box on={r.state === "selected"} />{r.state === "selected" && <span className="sr-only">Selected</span>}</td>
                  <th scope="row" className={cx(TD, "h-12 font-normal")}>
                    <span className="flex min-w-0 items-center gap-2">
                      <Monogram name={r.name} round />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-black">{r.name}</span>
                        <span className="block truncate text-[11px] text-cream-muted">{r.title}</span>
                      </span>
                    </span>
                  </th>
                  <td className={cx(TD, "hidden sm:table-cell")}><span className="block truncate text-black">{r.company}</span><span className="block truncate text-[11px] text-cream-muted">{r.location}</span></td>
                  <td className={cx(TD, "hidden text-cream-muted lg:table-cell")}>{r.seniority}</td>
                  <td className={TD}>{r.state === "hover" && r.email ? <span className="inline-flex items-center gap-1 rounded-full bg-olive px-2 py-0.5 text-[11px] font-semibold text-cream"><Lock size={10} aria-hidden />Reveal</span> : <OnFile on={r.email} what="work email" />}</td>
                  <td className={TD}><OnFile on={r.phone} what="direct phone" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between gap-3 border-t border-black/[0.08] bg-black px-3.5 py-2 text-cream">
            <span className="text-[12px] font-semibold">{picked} selected</span>
            <span className="flex gap-1.5">
              <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-black">Save to list</span>
              <span className="rounded-full border border-white/25 px-2.5 py-1 text-[11px] font-semibold">Export</span>
            </span>
          </div>
        </div>
      </div>
    </AppWindow>
  );
}

/* ------------------------------------------------------------------ hero compositions */

type HeroProps = { f: FunnelContent; copy: PageCopy; crumb: string; signUp: string };

function Ctas({ copy, f, signUp, center }: Omit<HeroProps, "crumb"> & { center?: boolean }) {
  return (
    <div className={cx("flex flex-wrap gap-3", center && "justify-center")}>
      <a href={signUp} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
      <a href="#sample" className="pill pill-light pill-lg">{f.sampleCta}</a>
    </div>
  );
}

const H1 = "display text-balance text-[38px] leading-[1.05] sm:text-[48px] lg:text-[56px]";
const LEAD = "text-[17px] leading-8 text-cream-muted md:text-lg";

/** Cream above, white below: the screen sits across the seam and leads into the next (white) section. */
function Seam({ height }: { height: string }) {
  return <div aria-hidden className={cx("absolute inset-x-0 bottom-0 bg-white", height)} />;
}

export function ProductHero(props: HeroProps) {
  const { f, copy, crumb } = props;
  const head = (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: crumb }]} />
      <Eyebrow className="mt-7">{f.label}</Eyebrow>
    </>
  );

  if (f.key === "b2b")
    return (
      <section className="relative pt-10 md:pt-14">
        <Seam height="h-40 md:h-56" />
        <div className={cx(WRAP, "relative text-center")}>
          <div className="flex flex-col items-center">{head}</div>
          <h1 className={cx(H1, "mx-auto mt-4 max-w-[22ch]")}><Painted text={copy.h1} mark={f.mark} /></h1>
          <p className={cx(LEAD, "mx-auto mt-5 max-w-[38rem]")}>{copy.tagline}</p>
          <div className="mt-8"><Ctas {...props} center /></div>
          <div className="hero-rise mx-auto mt-12 max-w-[1080px] text-left md:mt-14"><B2BScreen /></div>
        </div>
      </section>
    );

  if (f.key === "companies")
    return (
      <section className="relative pb-16 pt-10 md:pb-20 md:pt-14">
        <div className={cx(WRAP, "relative grid gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center lg:gap-12")}>
          <div className="min-w-0 lg:pb-16">
            {head}
            <h1 className={cx(H1, "mt-4 max-w-[13ch]")}><Painted text={copy.h1} mark={f.mark} /></h1>
            <p className={cx(LEAD, "mt-5 max-w-[30rem]")}>{copy.tagline}</p>
            <div className="mt-8"><Ctas {...props} /></div>
          </div>
          <div className="hero-rise min-w-0"><CompanyScreen /></div>
        </div>
      </section>
    );

  if (f.key === "local")
    return (
      <section className="relative pb-16 pt-10 md:pb-20 md:pt-14">
        <div className={cx(WRAP, "relative grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-12")}>
          <div className="min-w-0 lg:order-2 lg:pb-16">
            {head}
            <h1 className={cx(H1, "mt-4 max-w-[15ch]")}><Painted text={copy.h1.replace("shop-front", "shop\u2011front")} mark={f.mark} /></h1>
            <p className={cx(LEAD, "mt-5 max-w-[28rem]")}>{copy.tagline}</p>
            <div className="mt-8"><Ctas {...props} /></div>
          </div>
          <div className="hero-rise min-w-0 lg:order-1"><LocalScreen /></div>
        </div>
      </section>
    );

  // people
  return (
    <section className="relative pt-10 md:pt-14">
      <Seam height="h-36 md:h-48" />
      <div className={cx(WRAP, "relative")}>
        {head}
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-12">
          <h1 className={cx(H1, "max-w-[18ch]")}><Painted text={copy.h1} mark={f.mark} /></h1>
          <div className="min-w-0 lg:pb-2">
            <p className={LEAD}>{copy.tagline}</p>
            <div className="mt-6"><Ctas {...props} /></div>
          </div>
        </div>
        <div className="hero-rise mt-12 md:mt-14"><PeopleScreen /></div>
      </div>
    </section>
  );
}
