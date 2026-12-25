// Use case landing pages (C-126, /use-cases/[slug]) and their index (/use-cases). One commercial job per page:
// the situation, who they're trying to reach, how UAEGTM fits, the search built step by step, the workflow in
// the app, what happens next, related pages, FAQs and a closing line of its own. Hero: the product pages' layout
// (C-113). Situation, fit, next steps and related are card sections (founder, 2026-12-24). Fictional records only; no counts or prices.
// Content: use-cases.ts; H1, tagline, SEO: the inventory.
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Download, Factory, Layers, ListChecks, ListPlus, Lock, LockOpen, MapPin, Search, SlidersHorizontal, Target, UserPlus, UserRound, UsersRound, Building2, Store, X, type LucideIcon } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { findHref, SEARCH_NAME, SEARCH_PATH } from "@/lib/marketing/industry-pages";
import { TYPES } from "@/lib/marketing/opportunity";
import { pageFor } from "@/lib/marketing/site-map";
import { USE_CASES, type UseCase } from "@/lib/marketing/use-cases";
import type { ShotKind } from "@/lib/marketing/app-shots";
import { AppShot } from "./app-shot";
import { NarrowDemo } from "./industry-parts";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, Painted, WRAP } from "./kit";
import { OpportunityWindow } from "./opportunity-demo";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const KIND_ICON = { companies: Building2, people: UserRound, local: Store } as const;
const FIND: Record<ShotKind, string> = { companies: "Find companies", people: "Find people", local: "Find local businesses" };

/** The icon for a "what happens next" step, read from what the step does. */
function nextIcon(title: string): LucideIcon {
  const t = title.toLowerCase();
  if (t.includes("reveal")) return LockOpen;
  if (/export|hand it over|offline|crm/.test(t)) return Download;
  if (/^add /.test(t)) return UserPlus;
  if (/check|research|qualify|compare|deeper/.test(t)) return Search;
  if (/track|notes|current|team|conversations/.test(t)) return ListChecks;
  return ListPlus;
}

export function UseCasePage({ u, app, contactEmail }: { u: UseCase; app: string; contactEmail: string }) {
  const copy = copyFor(u.key);
  const signUp = `${app}/sign-up`;
  const start = findHref(app, u.start);
  const index = copyFor("use-cases");
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Use cases", url: `${SITE}${index.path}` }, { name: u.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(u.faqs)} />

      {/* 1. Hero: the product pages' layout (C-113) */}
      <section className="relative pt-10 md:pt-14">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-white md:h-56" />
        <div className={cx(WRAP, "relative text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Use cases", href: index.path }, { label: u.name }]} /></div>
          <h1 className="display mx-auto mt-3 max-w-[22ch] text-balance text-[38px] leading-[1.05] sm:text-[48px] lg:text-[56px]"><Painted text={copy.h1} mark={u.mark} /></h1>
          <p className="mx-auto mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={u.key === "agency-prospecting" ? `${app}/app/opportunities?has=instagram&has_not=website` : start} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href="#workflow" className="pill pill-light pill-lg">See the workflow</a>
          </div>
          <div className="hero-rise mx-auto mt-12 max-w-[1140px] text-left md:mt-14">
            {u.key === "agency-prospecting" ? <OpportunityWindow type={TYPES[1]} /> : <AppShot initial={u.kind} />}
          </div>
        </div>
      </section>

      {/* 2. The real situation: the story, then the brief as one ruled "instead of → they need" sheet */}
      <section aria-labelledby="situation-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Eyebrow>The real situation</Eyebrow>
              <h2 id="situation-title" className={cx(H2, "mt-5 max-w-[16ch]")}><Painted text={u.situation.title} mark={u.situation.mark} /></h2>
            </div>
            <div className="lg:pt-14">
              <p className="text-[17px] leading-8 text-black/85">{u.situation.story[0]}</p>
              <p className="mt-4 text-[16px] leading-7 text-cream-muted">{u.situation.story[1]}</p>
            </div>
          </div>
          <div className="mt-12 overflow-hidden rounded-[24px] border border-black/10">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-black/10 bg-[#FBF8F2] px-6 py-4">
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-olive"><UsersRound size={16} aria-hidden />Who this is for</span>
              <span className="text-[15px] text-black">{u.audience}</span>
            </div>
            <div className="hidden grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] border-b border-black/10 px-6 py-3 text-[12.5px] font-semibold text-cream-muted md:grid">
              <span>Instead of</span><span aria-hidden /><span>What they need</span>
            </div>
            <ul>
              {u.situation.need.map((need, i) => (
                <li key={need} className="grid gap-2 border-b border-black/[0.08] px-6 py-5 last:border-0 md:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] md:items-center md:gap-0">
                  <p className="flex items-start gap-3 text-[15px] leading-7 text-black/75">
                    <span aria-hidden className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border border-black/20 text-black/45"><X size={11} /></span>
                    <span><span className="sr-only">Instead of: </span>{u.situation.not[i]}</span>
                  </p>
                  <ArrowRight size={16} aria-hidden className="hidden text-olive md:block" />
                  <p className="flex items-start gap-3 text-[15px] font-medium leading-7 text-black">
                    <span aria-hidden className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-olive text-cream"><Check size={11} strokeWidth={3} /></span>
                    <span><span className="sr-only">What they need: </span>{need}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Who are you trying to reach? Each segment is a real keyword search */}
      <section aria-labelledby="reach-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Who are you trying to reach?</Eyebrow>
          <h2 id="reach-title" className={cx(H2, "mt-5 max-w-[20ch]")}>The businesses on this list, <Mark>search by search.</Mark></h2>
          <ul className="mt-12 border-t border-black/15">
            {u.reach.map((r) => {
              const Icon = KIND_ICON[r.search[0]];
              return (
                <li key={r.name} className="grid items-center gap-3 border-b border-black/15 py-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)_auto] md:gap-8">
                  <h3 className="text-[20px] font-semibold text-black">{r.name}</h3>
                  <p className="text-[15.5px] leading-7 text-cream-muted">{r.examples}</p>
                  <a href={findHref(app, r.search)} className="pill pill-light self-start text-sm md:self-center"><Icon size={15} aria-hidden />{SEARCH_NAME[r.search[0]]}: &ldquo;{r.search[1]}&rdquo;<ArrowRight size={14} aria-hidden /></a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 4. How UAEGTM fits: one card per search, with the filters it uses */}
      <section aria-labelledby="fit-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end">
            <div>
              <Eyebrow>How UAEGTM fits</Eyebrow>
              <h2 id="fit-title" className={cx(H2, "mt-5 max-w-[18ch]")}>The parts of UAEGTM <Mark>that do this job</Mark></h2>
            </div>
            <p className="max-w-[30rem] text-[16px] leading-7 text-cream-muted lg:justify-self-end">Each card is a search in the app, with the filters this job uses.</p>
          </div>
          <ul className="mt-12 grid gap-4 md:grid-cols-3">
            {u.fit.map((f) => {
              const Icon = KIND_ICON[f.kind];
              return (
                <li key={f.title} className="flex flex-col rounded-[24px] border border-black/10 bg-[#FBF8F2] p-2">
                  <div className="flex-1 p-5">
                    <span className="flex items-center gap-3">
                      <span aria-hidden className="flex size-10 items-center justify-center rounded-xl bg-sage text-olive"><Icon size={18} /></span>
                      <span className="text-[12.5px] font-semibold text-olive">{SEARCH_NAME[f.kind]} search</span>
                    </span>
                    <h3 className="mt-5 text-[18px] font-semibold leading-snug text-black">{f.title}</h3>
                    <p className="mt-2 text-[15px] leading-7 text-cream-muted">{f.text}</p>
                  </div>
                  <div className="rounded-[18px] bg-white p-4 ring-1 ring-black/[0.06]">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-cream-muted"><SlidersHorizontal size={12} aria-hidden />Filters</p>
                    <p className="mt-2.5 flex flex-wrap gap-1.5">{f.filters.map((x) => <span key={x} className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">{x}</span>)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 5. Build the target audience */}
      <section id="search" aria-labelledby="build-title" className="scroll-mt-24 bg-black py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Build the target audience</Eyebrow>
          <h2 id="build-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">From a broad search to <Mark dark>a list worth working</Mark></h2>
          <p className="mt-5 max-w-[36rem] text-[16px] leading-7 text-cream/80">Each step is a real filter in the {SEARCH_NAME[u.build.kind]} search. Click through to see the list tighten.</p>
          <div className="mt-12"><NarrowDemo search={u.build.kind} filters={u.build.filters} rows={u.build.rows} /></div>
        </div>
      </section>

      {/* 6. Inside the workflow */}
      <section id="workflow" aria-labelledby="workflow-title" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Inside the workflow</Eyebrow>
          <h2 id="workflow-title" className={cx(H2, "mt-5 max-w-[20ch]")}>Search, check, select, <Mark>save.</Mark></h2>
          <p className="mt-5 max-w-[40rem] text-[16px] leading-7 text-cream-muted">The {SEARCH_NAME[u.workflow.kind]} search with this page&apos;s filters, one record open and three saved to a list. Fictional records; contact values are never shown.</p>
          <div className="mt-12"><Workflow u={u} /></div>
        </div>
      </section>

      {/* 7. What happens next: four steps, each with what it does in the app */}
      <section aria-labelledby="next-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>What happens next?</Eyebrow>
          <h2 id="next-title" className={cx(H2, "mt-5 max-w-[18ch]")}>After the search, <Mark>the list is yours.</Mark></h2>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {u.next.map(([t, l], i) => {
              const Icon = nextIcon(t);
              return (
                <li key={t} className="relative flex flex-col rounded-[24px] bg-white p-6 ring-1 ring-black/[0.06]">
                  <span className="flex items-center justify-between">
                    <span aria-hidden className="flex size-11 items-center justify-center rounded-xl bg-sage text-olive"><Icon size={19} /></span>
                    <span className="text-[12px] font-semibold text-cream-muted">Step {i + 1}</span>
                  </span>
                  <h3 className="mt-6 text-[17px] font-semibold text-black">{t}</h3>
                  <p className="mt-2 text-[14.5px] leading-7 text-cream-muted">{l}</p>
                </li>
              );
            })}
          </ol>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-black/10 px-5 py-4">
            <p className="text-[15px] text-black">Searching, previewing and saving lists are free. Credits are used only when you reveal a contact detail.</p>
            <a href={u.key === "agency-prospecting" ? `${app}/app/opportunities?has=instagram&has_not=website` : start} className="pill pill-olive text-sm">{copy.cta}<ArrowRight size={15} aria-hidden /></a>
          </div>
        </div>
      </section>

      {/* 8. Related pages, grouped */}
      <section aria-labelledby="related-title" className="bg-white py-20 md:py-24">
        <div className={WRAP}>
          <Eyebrow>Related</Eyebrow>
          <h2 id="related-title" className={cx(H2, "mt-5")}>Keep going <Mark>from here</Mark></h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {([["Products", u.related.products, Layers], ["Industries", u.related.industries, Factory], ["Professionals", u.related.roles, UsersRound], ["Emirates", u.related.emirates, MapPin], ["Other use cases", u.related.cases, Target]] as const).map(([t, keys, Icon]) => (
              <div key={t} className="rounded-[24px] border border-black/10 bg-[#FBF8F2] p-5">
                <h3 className="flex items-center gap-3 text-[15px] font-semibold text-black"><span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-white text-olive ring-1 ring-black/[0.06]"><Icon size={16} /></span>{t}</h3>
                <ul className="mt-4 space-y-1.5">
                  {keys.map((k) => (
                    <li key={k}><a href={pageFor(k).path} className="group flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-[14.5px] font-medium text-black ring-1 ring-black/[0.05] transition-colors hover:bg-olive hover:text-cream">{pageFor(k).label}<ArrowUpRight size={15} aria-hidden className="shrink-0 text-olive group-hover:text-cream" /></a></li>
                  ))}
                </ul>
              </div>
            ))}
            <a href={index.path} className="group flex flex-col justify-between rounded-[24px] bg-olive p-6 text-cream">
              <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-sage text-olive"><Target size={16} /></span>
              <span className="mt-8">
                <span className="block text-[18px] font-semibold">See every use case</span>
                <span className="mt-1 block text-[14px] leading-6 text-cream/80">Prospecting jobs across the UAE, each worked through in the app.</span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-sage">All use cases<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* 9. FAQs */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>FAQs about <Mark>{u.name}</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={`mailto:${contactEmail}`} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={u.faqs} />
        </div>
      </section>

      {/* 10. Closing, its own for every page */}
      <section aria-labelledby="final-title" className="bg-olive py-24 text-cream md:py-28">
        <div className={cx(WRAP, "text-center")}>
          <h2 id="final-title" className="display mx-auto max-w-[18ch] text-balance text-[40px] md:text-[60px]"><Painted text={u.closing.title} mark={u.closing.mark} dark /></h2>
          <p className="mx-auto mt-6 max-w-[34rem] text-[17px] leading-8 text-cream/85">{u.closing.line}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={u.key === "agency-prospecting" ? `${app}/app/opportunities?has=instagram&has_not=website` : start} className="pill pill-sage pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href={signUp} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">Create an account</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

/** The app window for this job: criteria, results with on-file markers, one profile open and a list to save to. */
function Workflow({ u }: { u: UseCase }) {
  const w = u.workflow;
  const Icon = KIND_ICON[w.kind];
  const picked = w.rows.filter((r) => r.picked).length;
  return (
    <div className="overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-[0_40px_90px_-45px_rgb(48_52_45/0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-4">
        <span className="flex items-center gap-2.5 text-[16px] font-bold text-black"><span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-sage text-olive"><Icon size={17} /></span>{FIND[w.kind]}</span>
        <span className="rounded-full border border-black/10 px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-black/[0.08] bg-[#FBF8F2] px-5 py-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-olive px-2.5 py-1 text-[12px] font-semibold text-cream"><SlidersHorizontal size={12} aria-hidden />Filters</span>
        {w.criteria.map((c) => <span key={c} className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">{c}</span>)}
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <ul aria-label="Sample results (demonstration data)" className="divide-y divide-black/[0.06]">
          {w.rows.map((r, i) => (
            <li key={r.name} className={cx("flex items-start gap-3 px-5 py-4", i === 0 && "bg-sage-faint")}>
              <span aria-hidden className={cx("mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border", r.picked ? "border-olive bg-olive text-cream" : "border-black/30 bg-white")}>{r.picked && <Check size={12} strokeWidth={3} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-semibold text-black">{r.name}{r.picked && <span className="sr-only"> (selected)</span>}</span>
                <span className="block text-[12.5px] text-cream-muted">{r.line}</span>
                <span className="mt-2 flex flex-wrap gap-1">{r.on.map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-md border border-olive/25 px-1.5 py-0.5 text-[11px] font-semibold text-olive-dark"><Lock size={9} aria-hidden />{c}</span>)}</span>
              </span>
            </li>
          ))}
        </ul>
        <aside aria-label="Record preview (demonstration data)" className="border-t border-black/[0.08] bg-[#FBF8F2] p-5 lg:border-l lg:border-t-0">
          <p className="text-[12px] font-semibold text-cream-muted">Preview</p>
          <p className="mt-1 text-[17px] font-bold text-black">{w.profile.name}</p>
          <p className="text-[13px] text-cream-muted">{w.profile.sub}</p>
          <dl className="mt-4 divide-y divide-black/[0.07] border-y border-black/[0.07] text-[13px]">
            {w.profile.facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2"><dt className="text-cream-muted">{k}</dt><dd className={cx("text-right font-medium", v === "Not on file" ? "text-cream-muted" : "text-black")}>{v}</dd></div>)}
          </dl>
          <p className="mt-4 text-[12px] font-semibold text-cream-muted">Contact details</p>
          <ul className="mt-2 space-y-1.5">
            {w.profile.onFile.map(([k, s]) => (
              <li key={k} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="font-medium text-black">{k}</span>
                {s === "on" ? <span className="inline-flex items-center gap-1 rounded-full bg-olive px-2 py-0.5 text-[11px] font-semibold text-cream"><Lock size={9} aria-hidden />On file, hidden</span> : <span className="rounded-full border border-dashed border-black/30 px-2 py-0.5 text-[11px] font-semibold text-black/70">Not on file</span>}
              </li>
            ))}
          </ul>
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] px-5 py-3.5">
        <span className="text-[13.5px] font-semibold text-black">{picked} selected</span>
        <span className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-lg border border-black/15 px-3 py-1.5 text-[13px] text-black"><ListPlus size={14} aria-hidden className="text-olive" />{w.list}<ChevronDown size={13} aria-hidden className="text-cream-muted" /></span>
          <span className="rounded-lg bg-olive px-3 py-1.5 text-[13px] font-semibold text-cream">Save to list</span>
        </span>
      </div>
    </div>
  );
}

// Grouped 6 + 3 + 3 so every grid row is full (founder, 2026-12-25). Each card still names the search it starts from.
const FEATURED_CASE = "startups";
const INDEX_GROUPS: { id: string; icon: ShotKind; title: string; line: string; keys: string[]; search?: ShotKind }[] = [
  { id: "accounts", icon: "companies", title: "Account and industry prospecting", line: "Companies by industry, size and emirate, and the people behind them.", search: "companies", keys: ["lead-generation", "construction-prospecting", "real-estate-prospecting", "hotel-prospecting", "logistics-prospecting", "business-development"] },
  { id: "local", icon: "local", title: "Local business prospecting", line: "Restaurants, clinics and shops, by category, area and the channels on file.", search: "local", keys: ["restaurant-prospecting", "clinic-prospecting", "retail-prospecting"] },
  { id: "research", icon: "people", title: "Agencies and research", line: "Client briefs, decision-makers and a first look at a new market.", keys: ["agency-prospecting", "decision-maker-research", "market-research"] },
];

/** /use-cases: the product hero, then every use case as a card, grouped by the search it starts from. */
export function UseCasesIndex({ app, contactEmail }: { app: string; contactEmail: string }) {
  const copy = copyFor("use-cases");
  const groups = INDEX_GROUPS.map((g) => ({ ...g, cases: g.keys.map((k) => USE_CASES.find((u) => u.key === k)).filter((u): u is (typeof USE_CASES)[number] => !!u) }));
  // Startups get a full-width feature (2026-12-25) so the groups keep their 6 + 3 + 3 grid (founder, 2026-12-24).
  const featured = USE_CASES.find((u) => u.key === FEATURED_CASE)!;
  const listed = new Set([...groups.flatMap((g) => g.cases.map((u) => u.key)), FEATURED_CASE]);
  if (USE_CASES.some((u) => !listed.has(u.key))) throw new Error("Every use case must be in one /use-cases group.");
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Use cases", url: `${SITE}${copy.path}` }])} />
      <section className="pb-12 pt-10 md:pb-16 md:pt-14">
        <div className={cx(WRAP, "text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Use cases" }]} /></div>
          <h1 className="display mx-auto mt-6 max-w-[20ch] text-balance text-[38px] leading-[1.05] sm:text-[48px] lg:text-[56px]"><Painted text={copy.h1} mark="worked through in UAEGTM." /></h1>
          <p className="mx-auto mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline} {copy.body}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={`${app}${SEARCH_PATH.companies}`} className="pill pill-olive pill-lg">Start a search<ArrowRight size={17} aria-hidden /></a>
            <a href="#all-cases" className="pill pill-light pill-lg">{copy.cta}</a>
          </div>
          <nav aria-label="Use cases by search" className="mx-auto mt-10 flex max-w-[44rem] flex-wrap justify-center gap-2">
            {groups.map((g) => {
              const Icon = KIND_ICON[g.icon];
              return <a key={g.id} href={`#cases-${g.id}`} className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-[14px] font-semibold text-black hover:border-olive"><span aria-hidden className="flex size-6 items-center justify-center rounded-full bg-sage text-olive"><Icon size={13} /></span>{g.title}<span className="text-cream-muted">{g.cases.length}</span></a>;
            })}
          </nav>
        </div>
      </section>
      <div id="all-cases" className="scroll-mt-24 space-y-4 pb-28">
        <section aria-labelledby="cases-featured-title" className="py-6">
          <div className={WRAP}>
            <a href={copyFor(featured.key).path} className="group relative grid overflow-hidden rounded-[28px] bg-olive p-7 text-cream md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10 md:p-10">
              <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full border border-cream/10" />
              <span aria-hidden className="pointer-events-none absolute -right-4 top-10 size-40 rounded-full border border-cream/10" />
              <span className="relative">
                <span className="inline-flex items-center gap-2 rounded-full bg-cream/10 px-3 py-1 text-[12.5px] font-semibold text-sage ring-1 ring-inset ring-cream/15">For startups</span>
                <h2 id="cases-featured-title" className="display mt-4 max-w-[22ch] text-[30px] leading-[1.1] md:text-[40px]">{copyFor(featured.key).h1}</h2>
                <span className="mt-3 block max-w-[38rem] text-[16px] leading-7 text-cream/85">{featured.situation.title} {copyFor(featured.key).tagline}</span>
              </span>
              <span className="relative mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-sage px-6 py-3 text-[15px] font-semibold text-black transition-transform group-hover:translate-x-0.5 md:mt-0">See the workflow<ArrowRight size={16} aria-hidden /></span>
            </a>
          </div>
        </section>
        {groups.map((g) => {
          const Icon = KIND_ICON[g.icon];
          return (
            <section key={g.id} id={`cases-${g.id}`} aria-labelledby={`cases-${g.id}-title`} className="scroll-mt-24 py-10">
              <div className={WRAP}>
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="flex size-11 items-center justify-center rounded-2xl bg-olive text-cream"><Icon size={20} /></span>
                    <div><h2 id={`cases-${g.id}-title`} className="text-[22px] font-semibold text-black">{g.title}</h2><p className="text-[14.5px] text-cream-muted">{g.line}</p></div>
                  </div>
                  {g.search && <a href={`${app}${SEARCH_PATH[g.search]}`} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-olive hover:underline">Open the {SEARCH_NAME[g.search]} search<ArrowUpRight size={15} aria-hidden /></a>}
                </div>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.cases.map((u) => (
                    <li key={u.key}>
                      <a href={copyFor(u.key).path} className="group flex h-full flex-col rounded-[22px] border border-black/10 bg-white p-6 transition-colors hover:border-olive">
                        <span className="flex items-start justify-between gap-3"><span className="text-[19px] font-semibold text-black group-hover:text-olive">{u.name}</span><span className="shrink-0 rounded-full bg-sage px-2.5 py-0.5 text-[11.5px] font-semibold text-olive-dark">{SEARCH_NAME[u.kind]}</span></span>
                        <span className="mt-3 text-[15px] leading-7 text-black/85">{u.situation.title}</span>
                        <span className="mt-3 flex-1 text-[13.5px] leading-6 text-cream-muted">{u.audience}</span>
                        <span className="mt-5 flex items-center justify-between border-t border-black/10 pt-4 text-[13.5px] font-semibold text-olive">See the workflow<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
      <HomeClosing signUp={`${app}/sign-up`} mail={`mailto:${contactEmail}`} />
    </SiteShell>
  );
}
