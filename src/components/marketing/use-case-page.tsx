// Use case landing pages (C-126, /use-cases/[slug]) and their index (/use-cases). One commercial job per page:
// the situation, who they're trying to reach, how UAEGTM fits, the search built step by step, the workflow in
// the app, what happens next, related pages, FAQs and a closing line of its own. Hero: the product pages' layout
// (C-113). Thin-line sections (C-125) rather than card grids. Fictional records only; no counts or prices.
// Content: use-cases.ts; H1, tagline, SEO: the inventory.
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ListPlus, Lock, Minus, SlidersHorizontal, UserRound, Building2, Store } from "lucide-react";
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

/** Thin outline chip, the filter as the app names it. */
const Chip = ({ children, dark }: { children: string; dark?: boolean }) => (
  <span className={cx("rounded-full border px-2.5 py-1 text-[12.5px] font-semibold", dark ? "border-white/30 text-cream" : "border-black/15 bg-white text-black")}>{children}</span>
);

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
          <p className="mt-6 text-[13px] font-semibold text-olive">{u.name}</p>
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

      {/* 2. The real situation */}
      <section aria-labelledby="situation-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
            <div>
              <Eyebrow>The real situation</Eyebrow>
              <h2 id="situation-title" className={cx(H2, "mt-5 max-w-[16ch]")}><Painted text={u.situation.title} mark={u.situation.mark} /></h2>
            </div>
            <div className="lg:pt-14">
              <p className="text-[20px] font-medium leading-9 text-black">{u.situation.story[0]}</p>
              <p className="mt-5 text-[17px] leading-8 text-cream-muted">{u.situation.story[1]}</p>
              <p className="mt-6 text-[13.5px] text-cream-muted"><span className="font-semibold text-black">Who this is for:</span> {u.audience}</p>
            </div>
          </div>
          <div className="mt-14 grid gap-10 border-t border-black/15 pt-8 md:grid-cols-2 md:gap-16">
            {([["What they don't want", u.situation.not, false], ["What they need", u.situation.need, true]] as const).map(([t, items, yes]) => (
              <div key={t}>
                <h3 className="text-[16px] font-semibold text-black">{t}</h3>
                <ul className="mt-4 divide-y divide-black/10 border-y border-black/10">
                  {items.map((x) => (
                    <li key={x} className="flex items-start gap-3 py-3.5 text-[15.5px] leading-7 text-black">
                      <span aria-hidden className={cx("mt-1 flex size-5 shrink-0 items-center justify-center rounded-full", yes ? "bg-olive text-cream" : "border border-black/25 text-black/60")}>{yes ? <Check size={11} strokeWidth={3} /> : <Minus size={11} />}</span>{x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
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

      {/* 4. How UAEGTM fits into the workflow */}
      <section aria-labelledby="fit-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>How UAEGTM fits</Eyebrow>
          <h2 id="fit-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">The parts of UAEGTM <Mark dark>that do this job</Mark></h2>
          <ul className="mt-12 border-t border-white/20">
            {u.fit.map((f) => (
              <li key={f.title} className="grid gap-4 border-b border-white/20 py-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
                <div>
                  <p className="text-[12.5px] font-semibold text-sage">{SEARCH_NAME[f.kind]} search</p>
                  <h3 className="mt-1 text-[20px] font-semibold leading-snug">{f.title}</h3>
                </div>
                <p className="text-[16px] leading-7 text-cream/85">{f.text}</p>
                <p className="flex flex-wrap content-start gap-1.5">{f.filters.map((x) => <Chip key={x} dark>{x}</Chip>)}</p>
              </li>
            ))}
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

      {/* 7. What happens next? */}
      <section aria-labelledby="next-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>What happens next?</Eyebrow>
          <h2 id="next-title" className={cx(H2, "mt-5 max-w-[18ch]")}>After the search, <Mark>the list is yours.</Mark></h2>
          <ol className="mt-12 grid border-t border-black/15 md:grid-cols-2 lg:grid-cols-4">
            {u.next.map(([t, l], i) => (
              <li key={t} className={cx("border-b border-black/15 py-6 lg:border-b-0 lg:px-6 lg:first:pl-0", i > 0 && "lg:border-l")}>
                <span aria-hidden className="font-mono text-[12.5px] text-olive">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 text-[18px] font-semibold text-black">{t}</h3>
                <p className="mt-2 text-[15px] leading-7 text-cream-muted">{l}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-[14px] text-cream-muted">UAEGTM finds and organises records. It doesn&apos;t send emails, message or call anyone for you.</p>
        </div>
      </section>

      {/* 8. Related audiences and products */}
      <section aria-labelledby="related-title" className="border-t border-black/10 bg-white py-20 md:py-24">
        <div className={WRAP}>
          <Eyebrow>Related</Eyebrow>
          <h2 id="related-title" className={cx(H2, "mt-5")}>Keep going <Mark>from here</Mark></h2>
          <div className="mt-12 grid gap-10 border-t border-black/15 pt-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8">
            {([["Products", u.related.products], ["Industries", u.related.industries], ["Professionals", u.related.roles], ["Emirates", u.related.emirates], ["Other use cases", u.related.cases]] as const).map(([t, keys]) => (
              <div key={t}>
                <h3 className="text-[13px] font-semibold text-cream-muted">{t}</h3>
                <ul className="mt-3 divide-y divide-black/10">
                  {keys.map((k) => (
                    <li key={k}><a href={pageFor(k).path} className="group flex items-center justify-between gap-2 py-2.5 text-[15px] font-medium text-black hover:text-olive">{pageFor(k).label}<ArrowUpRight size={15} aria-hidden className="shrink-0 text-olive transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></a></li>
                  ))}
                </ul>
              </div>
            ))}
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

/** /use-cases: every use case, one thin-line row each. */
export function UseCasesIndex({ app, contactEmail }: { app: string; contactEmail: string }) {
  const copy = copyFor("use-cases");
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Use cases", url: `${SITE}${copy.path}` }])} />
      <section className="pb-14 pt-10 md:pb-20 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Use cases" }]} />
          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end">
            <h1 className="display max-w-[15ch] text-[44px] text-black md:text-[72px]"><Painted text={copy.h1} mark="worked through in UAEGTM." /></h1>
            <div>
              <p className="text-[19px] font-medium leading-8 text-black">{copy.tagline}</p>
              <p className="mt-3 text-[16px] leading-7 text-cream-muted">{copy.body}</p>
              <a href={`${app}${SEARCH_PATH.companies}`} className="pill pill-olive pill-lg mt-7">Start a search<ArrowRight size={17} aria-hidden /></a>
            </div>
          </div>
        </div>
      </section>
      <section aria-label="All use cases" className="pb-36">
        <div className={WRAP}>
          <ul className="border-t border-black/15">
            {USE_CASES.map((u) => (
              <li key={u.key} className="border-b border-black/15">
                <a href={copyFor(u.key).path} className="group grid items-center gap-2 py-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto] md:gap-8">
                  <span className="text-[21px] font-semibold text-black group-hover:text-olive">{u.name}</span>
                  <span className="text-[15.5px] leading-7 text-black">{u.situation.title}</span>
                  <span className="text-[13.5px] leading-6 text-cream-muted">{u.audience}</span>
                  <ArrowUpRight size={20} aria-hidden className="hidden text-olive transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 md:block" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <HomeClosing signUp={`${app}/sign-up`} mail={`mailto:${contactEmail}`} />
    </SiteShell>
  );
}
