// Public homepage v2 (C-97, C-99). Server component: content in src/lib/marketing/home.ts, previews in
// ./mocks (fictional, labelled), links only to sections of this page or real app routes.
// Look: warm ivory and sand, deep forest sections, Fraunces headlines with painted-marker highlights,
// tactile .btn buttons (globals.css). Nothing here searches, charges or calls an AI provider.

/* eslint-disable @next/next/no-img-element -- small pre-sized brand image in public/home (C-72); next/image needs a paid image service on Workers (C-50) */
import { ArrowRight, Building2, Check, CircleDollarSign, Download, Eye, Layers, ListChecks, MapPin, Minus, Search, SlidersHorizontal, Store, UserRound } from "lucide-react";
import { fraunces } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import { AUDIENCES, EMIRATES, faqs, INCLUDED, INDUSTRIES, NOT_INCLUDED, PACKS, ROLES, STARTERS, STEPS, SUGGESTIONS, WHY } from "@/lib/marketing/home";
import { DataPreview } from "./mocks";
import { Paint } from "./paint";
import { SiteHeader, type NavGroup } from "./site-header";
import { TargetPicker } from "./target-picker";

const WRAP = "mx-auto w-full max-w-[1200px] px-5 md:px-8";
const SECTION = "py-20 md:py-28";
const H2 = "font-cozy text-[34px] font-medium leading-[1.12] text-ink md:text-[44px]";
const LEAD = "text-[17px] leading-8 text-muted";
const aed = (n: number) => `AED ${n.toLocaleString("en-US")}`;
const num = (n: number) => n.toLocaleString("en-US");

const KIND = {
  Companies: { icon: Building2, tone: "bg-brand-green-tint text-forest" },
  "Local businesses": { icon: Store, tone: "bg-paint-red/50 text-ink" },
  People: { icon: UserRound, tone: "bg-purple-light text-purple" },
} as const;

function Arrow() {
  return <ArrowRight size={16} aria-hidden />;
}

export function HomePage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const signIn = `${app}/sign-in`;
  const href = (path: string, q: Record<string, string> = {}) => `${app}${path}${Object.keys(q).length ? `?${new URLSearchParams(q)}` : ""}`;
  const mail = `mailto:${contactEmail}`;

  const groups: NavGroup[] = [
    {
      label: "Platform",
      links: [
        { label: "Companies", href: href("/app/companies"), hint: "Industry, size, emirate and channels on file" },
        { label: "Local businesses", href: href("/app/search"), hint: "By category, emirate and area" },
        { label: "Decision-makers", href: href("/app/people"), hint: "By job title, seniority and function" },
      ],
      all: { label: "Ready-made searches", href: "#ready" },
    },
    { label: "Industries", links: INDUSTRIES.slice(0, 8).map((i) => ({ label: i.name, href: href("/app/companies", { q: i.query }) })), all: { label: "Pick industry and emirate", href: "#target" } },
    { label: "Professionals", links: ROLES.map((r) => ({ label: r.name, href: href("/app/people", { title: r.titles.join(",") }) })), all: { label: "All decision-makers", href: href("/app/people", { seniority: "owner,founder,c_suite,director" }) } },
    { label: "Locations", links: EMIRATES.map((e) => ({ label: e.name, href: href("/app/companies", { emirate: e.code }) })), all: { label: "Pick industry and emirate", href: "#target" } },
    { label: "Resources", links: [{ label: "How it works", href: "#steps", hint: "From search to file in four steps" }, { label: "What you get", href: "#included", hint: "What's included, and what isn't" }, { label: "FAQ", href: "#faq", hint: "Data, credits and previews" }, { label: "Contact", href: mail, hint: contactEmail }] },
  ];

  return (
    <div className={cx(fraunces.variable, "flex flex-1 flex-col bg-ivory")}>
      <a href="#main" className="sr-only z-50 rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SiteHeader groups={groups} extra={[{ label: "Pricing", href: "#pricing" }]} signIn={signIn} cta={{ label: "Get Started", href: signIn }} />
      <main id="main" className="flex-1">
        {/* Hero */}
        <section id="top" className="relative overflow-hidden">
          <div className={cx(WRAP, "relative pb-16 pt-16 text-center md:pt-24 xl:pb-32")}>
            <h1 className="font-cozy mx-auto max-w-[17ch] text-[40px] font-medium leading-[1.1] text-ink sm:text-[56px] lg:text-[64px]">
              Buy the UAE business data you need. Build your pipeline <Paint tone="lime" shape={1}>without subscriptions.</Paint>
            </h1>
            <p className={cx(LEAD, "mx-auto mt-7 max-w-[40rem]")}>Discover UAE companies, local businesses and decision-makers. Find the right audience, preview your data and choose what you need.</p>

            <form action={href("/app/search")} method="get" role="search" className="mx-auto mt-10 flex max-w-[640px] items-center gap-2 rounded-xl border border-ink/20 bg-white p-2 shadow-[0_3px_0_0_rgb(23_23_23/0.08)] focus-within:border-ink">
              <Search size={20} aria-hidden className="ml-3 shrink-0 text-muted" />
              <label htmlFor="hero-q" className="sr-only">Search UAE businesses</label>
              <input id="hero-q" name="q" type="search" placeholder="Try “dental clinics in Dubai Marina”" className="h-12 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none" />
              <button type="submit" className="btn btn-primary h-12">
                Search
                <Arrow />
              </button>
            </form>
            <ul className="mx-auto mt-5 flex max-w-[640px] flex-wrap justify-center gap-2" aria-label="Suggested searches">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <a href={href("/app/search", { q: s.toLowerCase() })} className="inline-flex h-8 items-center rounded-full border border-ink/15 bg-white px-3 text-sm text-ink transition-colors hover:border-ink">
                    {s}
                  </a>
                </li>
              ))}
            </ul>
            <ul className="mx-auto mt-10 flex max-w-[620px] flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted" aria-label="What UAEGTM covers">
              {[["bg-brand-green", "All 7 emirates"], ["bg-purple", "Companies"], ["bg-paint-red", "Local businesses"], ["bg-paint-yellow", "Decision-makers"], ["bg-lime", "No subscription"]].map(([dot, label]) => (
                <li key={label} className="inline-flex items-center gap-2"><span aria-hidden className={cx("size-2 rounded-full", dot)} />{label}</li>
              ))}
            </ul>
          </div>
          <HabibiPreview signIn={signIn} />
        </section>

        {/* 1. Business contacts. No subscription. */}
        <section aria-labelledby="s1" className={cx(SECTION, "border-y border-sand-line bg-sand")}>
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start")}>
            <div>
              <h2 id="s1" className={H2}>Business contacts. <Paint tone="yellow">No subscription.</Paint></h2>
              <p className={cx(LEAD, "mt-5 max-w-[30rem]")}>Pay once for the records you choose. Search and preview for free, then reveal or export only what you need.</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-3">
              {[
                [CircleDollarSign, "One-time purchases", "Credits come in one-time packages. No renewals, no monthly fee.", "bg-paint-lime"],
                [Layers, "Structured business intelligence", "The same fields for every record: industry, emirate, size, title.", "bg-paint-purple"],
                [ListChecks, "Flexible data selection", "Pick the records and the fields. Pay for nothing else.", "bg-paint-yellow"],
              ].map(([Glyph, title, line, tone]) => {
                const G = Glyph as typeof Search;
                return (
                  <li key={title as string} className="rounded-xl border border-sand-line bg-ivory p-5">
                    <span className={cx("flex size-10 items-center justify-center rounded-lg text-ink", tone as string)}><G size={18} aria-hidden /></span>
                    <h3 className="mt-4 text-base font-semibold text-ink">{title as string}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-muted">{line as string}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 2. Ready-made starting searches */}
        <section id="ready" aria-labelledby="s2" className={cx(SECTION, "scroll-mt-16")}>
          <div className={WRAP}>
            <div className="grid gap-5 lg:grid-cols-2 lg:items-end">
              <h2 id="s2" className={H2}>Start with <Paint tone="emerald" shape={2}>a list that&apos;s ready.</Paint></h2>
              <p className={cx(LEAD, "max-w-[30rem] lg:justify-self-end")}>Each one opens a ready-made search in UAEGTM. Refine it, preview the results and keep what fits.</p>
            </div>
            <ul className="mt-12 overflow-hidden rounded-xl border border-ink/15 bg-white">
              {STARTERS.map((s) => {
                const k = KIND[s.kind];
                return (
                  <li key={s.name} className="border-b border-line last:border-0">
                    <a href={href(s.path, s.query)} className="group flex items-center gap-4 px-5 py-5 transition-colors hover:bg-ivory md:px-6">
                      <span className={cx("flex size-11 shrink-0 items-center justify-center rounded-lg", k.tone)}><k.icon size={20} aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold text-ink">{s.name}</span>
                        <span className="mt-0.5 block text-sm text-muted">{s.line}</span>
                      </span>
                      <span className="hidden rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted sm:inline">{s.kind}</span>
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-forest">
                        <span className="hidden md:inline">Open</span>
                        <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 3. Four steps */}
        <section id="steps" aria-labelledby="s3" className={cx(SECTION, "scroll-mt-16 border-y border-sand-line bg-sand")}>
          <div className={WRAP}>
            <h2 id="s3" className={cx(H2, "max-w-[20ch]")}>From search to file in <Paint tone="lime">four steps.</Paint></h2>
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => {
                const G = [Search, SlidersHorizontal, Eye, Download][i];
                return (
                  <li key={s.title} className="rounded-xl border border-sand-line bg-ivory p-6">
                    <div className="flex items-center justify-between">
                      <span className="flex size-11 items-center justify-center rounded-lg bg-charcoal text-white"><G size={19} aria-hidden /></span>
                      <span className="font-cozy text-3xl font-medium text-ink/25">{i + 1}</span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-ink">{s.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-muted">{s.line}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* 4. Why UAEGTM */}
        <section aria-labelledby="s4" className={cx(SECTION, "bg-deep text-white")}>
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-2 lg:items-center")}>
            <div>
              <h2 id="s4" className="font-cozy text-[38px] font-medium leading-[1.1] md:text-[52px]">Why <Paint tone="lime" under>UAEGTM?</Paint></h2>
              <p className="mt-5 max-w-[30rem] text-[17px] leading-8 text-white/80">UAEGTM is built only for the United Arab Emirates: its seven emirates, the areas inside them and the businesses that work there.</p>
              <a href={signIn} className="btn btn-light btn-lg mt-8">
                Get Started
                <Arrow />
              </a>
            </div>
            <ul className="grid gap-px overflow-hidden rounded-xl bg-white/15 sm:grid-cols-2">
              {WHY.map((w, i) => {
                const G = [MapPin, Layers, Eye, CircleDollarSign][i];
                return (
                  <li key={w.title} className="bg-deep p-6">
                    <G size={22} aria-hidden className="text-lime" />
                    <h3 className="mt-4 text-base font-semibold">{w.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-white/75">{w.line}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 5. Look inside before you buy */}
        <section aria-labelledby="s5" className={SECTION}>
          <div className={WRAP}>
            <div className="grid gap-5 lg:grid-cols-2 lg:items-end">
              <h2 id="s5" className={H2}>Look inside <Paint tone="purple" shape={1}>before you buy.</Paint></h2>
              <p className={cx(LEAD, "max-w-[30rem] lg:justify-self-end")}>Every search shows you the records and which contact details are on file. The values stay hidden until you decide they&apos;re worth a credit.</p>
            </div>
            <div className="mt-12">
              <DataPreview />
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href={href("/app/people")} className="btn btn-purple btn-lg">
                Open a free preview
                <Arrow />
              </a>
              <p className="text-sm text-muted">Previews never use credits.</p>
            </div>
          </div>
        </section>

        {/* 6. Industry, then emirate */}
        <section id="target" aria-labelledby="s6" className={cx(SECTION, "scroll-mt-16 border-y border-sand-line bg-sand")}>
          <div className={WRAP}>
            <h2 id="s6" className={cx(H2, "max-w-[22ch]")}>Pick the industry. Then pick <Paint tone="red" shape={2}>the emirate.</Paint></h2>
            <div className="mt-12">
              <TargetPicker appBase={app} />
            </div>
          </div>
        </section>

        {/* 7. Ready-made or custom */}
        <section aria-labelledby="s7" className={SECTION}>
          <div className={WRAP}>
            <h2 id="s7" className={H2}>Ready-made or <Paint tone="yellow" shape={1}>custom.</Paint></h2>
            <div className="mt-12 grid gap-5 lg:grid-cols-2">
              <article className="flex flex-col rounded-2xl border border-ink/15 bg-white p-8">
                <span className="flex size-11 items-center justify-center rounded-lg bg-paint-yellow text-ink"><ListChecks size={20} aria-hidden /></span>
                <h3 className="font-cozy mt-6 text-[28px] font-medium text-ink">Ready-made searches</h3>
                <p className="mt-2 text-sm leading-6 text-muted">Start from a search we&apos;ve set up and go.</p>
                <ul className="mt-6 flex-1 space-y-3 text-sm text-ink">
                  {["One click to open", "Already filtered by type, role or category", "Refine it if you want, or keep it as it is"].map((t) => (
                    <li key={t} className="flex gap-3"><Check size={16} aria-hidden className="mt-0.5 shrink-0 text-forest" />{t}</li>
                  ))}
                </ul>
                <a href="#ready" className="btn btn-secondary mt-8 self-start">Browse ready-made searches<Arrow /></a>
              </article>
              <article className="flex flex-col rounded-2xl bg-deep p-8 text-white">
                <span className="flex size-11 items-center justify-center rounded-lg bg-lime text-deep"><SlidersHorizontal size={20} aria-hidden /></span>
                <h3 className="font-cozy mt-6 text-[28px] font-medium">Custom list builder</h3>
                <p className="mt-2 text-sm leading-6 text-white/75">Build exactly the list you need.</p>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {["Combine emirate, area, industry, size, title and channels on file", "Save records to lists your team shares", "Export only the records and fields you choose"].map((t) => (
                    <li key={t} className="flex gap-3"><Check size={16} aria-hidden className="mt-0.5 shrink-0 text-lime" />{t}</li>
                  ))}
                </ul>
                <a href={signIn} className="btn btn-light mt-8 self-start">Start building<Arrow /></a>
              </article>
            </div>
          </div>
        </section>

        {/* 8. Audiences */}
        <section aria-labelledby="s8" className={cx(SECTION, "border-y border-sand-line bg-sand")}>
          <div className={WRAP}>
            <h2 id="s8" className={H2}>Built for teams that <Paint tone="emerald">sell.</Paint></h2>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((a, i) => (
                <li key={a.name} className="rounded-xl border border-sand-line bg-ivory p-6">
                  <span aria-hidden className={cx("block h-1 w-10 rounded-full", ["bg-brand-green", "bg-purple", "bg-paint-red", "bg-paint-yellow"][i])} />
                  <h3 className="mt-5 text-base font-semibold text-ink">{a.name}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-muted">{a.line}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 9. Know what you're buying */}
        <section id="included" aria-labelledby="s9" className={cx(SECTION, "scroll-mt-16")}>
          <div className={WRAP}>
            <h2 id="s9" className={H2}>Know <Paint tone="yellow" shape={2}>what you&apos;re buying.</Paint></h2>
            <div className="mt-12 grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <div className="rounded-2xl border border-ink/15 bg-white p-8">
                <h3 className="text-base font-semibold text-ink">Included</h3>
                <ul className="mt-5 space-y-3.5">
                  {INCLUDED.map((t) => (
                    <li key={t} className="flex gap-3 text-sm leading-6 text-ink"><span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-paint-emerald"><Check size={12} strokeWidth={3} aria-hidden /></span>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-sand-line bg-sand p-8">
                <h3 className="text-base font-semibold text-ink">Not included</h3>
                <ul className="mt-5 space-y-3.5">
                  {NOT_INCLUDED.map((t) => (
                    <li key={t} className="flex gap-3 text-sm leading-6 text-ink"><span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-paint-red"><Minus size={12} strokeWidth={3} aria-hidden /></span>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 10. Business data. Your way. (pricing) */}
        <section id="pricing" aria-labelledby="s10" className={cx(SECTION, "scroll-mt-16 border-y border-sand-line bg-sand")}>
          <div className={WRAP}>
            <div className="grid gap-5 lg:grid-cols-2 lg:items-end">
              <h2 id="s10" className={H2}>Business data. <Paint tone="purple">Your way.</Paint></h2>
              <p className={cx(LEAD, "max-w-[30rem] lg:justify-self-end")}>Buy credits once, then spend them on the records you pick: from a ready-made search or a list you build. Packages become available when UAEGTM opens; checkout isn&apos;t open yet.</p>
            </div>
            <div className="mt-12 overflow-x-auto rounded-xl border border-sand-line bg-ivory" tabIndex={0} role="region" aria-label="Ready-made search compared with a custom list">
              <table className="w-full min-w-[560px] text-left text-sm">
                <caption className="sr-only">Ready-made search compared with a custom list</caption>
                <thead>
                  <tr className="border-b border-sand-line">
                    <th scope="col" className="px-6 py-4 font-medium text-muted"><span className="sr-only">Compare</span></th>
                    <th scope="col" className="px-6 py-4 text-base font-semibold text-ink">Ready-made search</th>
                    <th scope="col" className="px-6 py-4 text-base font-semibold text-ink">Custom list</th>
                  </tr>
                </thead>
                <tbody className="text-ink">
                  {[
                    ["Start from", "A search we've set up", "A blank search"],
                    ["Filters", "Already applied; change any", "You choose every one"],
                    ["Preview", "Free", "Free"],
                    ["You pay for", "Contacts you reveal and records you export", "Contacts you reveal and records you export"],
                    ["Subscription", "None", "None"],
                  ].map(([k, a, b]) => (
                    <tr key={k} className="border-b border-sand-line last:border-0">
                      <th scope="row" className="px-6 py-3.5 font-medium text-muted">{k}</th>
                      <td className="px-6 py-3.5">{a}</td>
                      <td className="px-6 py-3.5">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {PACKS.map((p) => {
                const best = "bestValue" in p && p.bestValue;
                return (
                  <li key={p.name} className={cx("relative rounded-xl bg-white p-6", best ? "border-2 border-ink" : "border border-sand-line")}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold text-ink">{p.name}</h3>
                      {best && <span className="rounded-full bg-paint-lime px-2.5 py-0.5 text-xs font-semibold text-ink">Best value</span>}
                    </div>
                    <p className="font-cozy mt-5 text-[40px] font-medium leading-none text-ink">{aed(p.priceAed)}</p>
                    <p className="mt-2 text-sm font-semibold text-forest">{num(p.credits)} credits</p>
                    <p className="mt-1 text-sm text-muted">{p.note} One-time purchase.</p>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 text-sm text-muted">Questions about pricing or larger teams? <a href={mail} className="font-semibold text-forest underline underline-offset-4">Email {contactEmail}</a></p>
          </div>
        </section>

        {/* 11. FAQ */}
        <section id="faq" aria-labelledby="s11" className={cx(SECTION, "scroll-mt-16")}>
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]")}>
            <div>
              <h2 id="s11" className={H2}>Questions, <Paint tone="emerald" shape={1}>answered.</Paint></h2>
              <p className={cx(LEAD, "mt-5")}>Anything else? <a href={mail} className="font-semibold text-forest underline underline-offset-4">{contactEmail}</a></p>
            </div>
            <div className="overflow-hidden rounded-xl border border-ink/15 bg-white">
              {faqs(contactEmail).map((f) => (
                <details key={f.q} className="group border-b border-line last:border-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-6 py-4 text-[15px] font-semibold text-ink hover:bg-ivory [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="relative flex size-7 shrink-0 items-center justify-center rounded-md border border-ink/15 bg-ivory group-open:bg-charcoal">
                      <i className="absolute h-[1.5px] w-3 bg-ink group-open:bg-white" />
                      <i className="absolute h-3 w-[1.5px] bg-ink transition-transform group-open:scale-y-0" />
                    </span>
                  </summary>
                  <p className="max-w-[44rem] px-6 pb-5 text-sm leading-7 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 12. Final call to action */}
        <section aria-labelledby="s12" className="bg-deep py-24 text-white md:py-28">
          <div className={cx(WRAP, "text-center")}>
            <h2 id="s12" className="font-cozy mx-auto max-w-[18ch] text-[40px] font-medium leading-[1.1] md:text-[58px]">
              See a sample <Paint tone="lime" under shape={1}>before you spend a dirham.</Paint>
            </h2>
            <p className="mx-auto mt-6 max-w-[34rem] text-[17px] leading-8 text-white/80">Search and preview results for free. Credits are used only when you reveal a contact or export records.</p>
            <div className="mt-10 flex flex-wrap justify-center gap-4">
              <a href={signIn} className="btn btn-light btn-lg">Get Started<Arrow /></a>
              <a href={mail} className="btn btn-lg border border-white/60 text-white hover:bg-white/10">Contact Sales</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/10 bg-ivory">
        <div className={cx(WRAP, "grid gap-10 py-16 sm:grid-cols-3 lg:grid-cols-[minmax(0,3fr)_repeat(6,minmax(0,1.5fr))]")}>
          <div className="sm:col-span-3 lg:col-span-1">
            <Logo size={20} />
            <p className="mt-4 max-w-[20rem] text-sm leading-6 text-muted">UAE business intelligence: companies, local businesses and decision-makers across the seven emirates.</p>
          </div>
          <FooterCol title="Platform" links={[["Companies", href("/app/companies")], ["Local businesses", href("/app/search")], ["Decision-makers", href("/app/people")], ["Pricing", "#pricing"]]} />
          <FooterCol title="Industries" links={INDUSTRIES.slice(0, 5).map((i): [string, string] => [i.name, href("/app/companies", { q: i.query })])} />
          <FooterCol title="Locations" links={EMIRATES.slice(0, 5).map((e): [string, string] => [e.name, href("/app/companies", { emirate: e.code })])} />
          <FooterCol title="Resources" links={[["How it works", "#steps"], ["What you get", "#included"], ["FAQ", "#faq"]]} />
          <FooterCol title="Company" links={[["Contact", mail], ["Sign in", signIn]]} />
          <FooterCol title="Legal" links={[["Privacy requests", mail]]} />
        </div>
        <div className="border-t border-ink/10">
          <div className={cx(WRAP, "flex flex-col gap-2 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between")}>
            <p>© {new Date().getUTCFullYear()} UAEGTM. All rights reserved.</p>
            <p>Privacy and data removal requests: <a href={mail} className="text-ink underline underline-offset-4">{contactEmail}</a></p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Habibi in the hero (C-99): a preview only. Every action opens sign-in; no AI is called for visitors. */
function HabibiPreview({ signIn }: { signIn: string }) {
  return (
    <aside aria-labelledby="habibi-title" className="relative mx-auto mb-16 w-[calc(100%-2.5rem)] max-w-[340px] rounded-2xl border border-ink/15 bg-white text-left shadow-[0_4px_0_0_rgb(23_23_23/0.08),0_20px_40px_-20px_rgb(23_23_23/0.25)] xl:-mt-[210px] xl:mb-14 xl:ml-auto xl:mr-[max(2rem,calc((100%-1200px)/2+2rem))] xl:w-[300px]">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <img src="/home/habibi-hero.webp" alt="" width={36} height={36} className="size-9 rounded-full bg-sand object-cover object-top" />
        <div className="min-w-0 flex-1">
          <p id="habibi-title" className="text-sm font-semibold text-ink">Habibi</p>
          <p className="text-xs text-muted">Your UAE research assistant</p>
        </div>
        <span className="rounded-full bg-purple-light px-2 py-0.5 text-[11px] font-medium text-purple">Preview</span>
      </div>
      <div className="space-y-2 px-4 py-4">
        <p className="rounded-xl rounded-tl-sm bg-ivory px-3 py-2 text-sm text-ink">Tell me who you&apos;re looking for, in plain words. I&apos;ll set up the search.</p>
        {["Founders of tech companies in Dubai", "Restaurants in Abu Dhabi without a website"].map((p) => (
          <a key={p} href={signIn} className="block rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink transition-colors hover:border-purple hover:bg-purple-light">{p}</a>
        ))}
      </div>
      <a href={signIn} className="flex items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm text-muted hover:text-ink">
        Sign in to ask Habibi
        <ArrowRight size={15} aria-hidden />
      </a>
    </aside>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map(([l, h]) => (
          <li key={l}><a href={h} className="text-sm text-muted hover:text-ink">{l}</a></li>
        ))}
      </ul>
    </nav>
  );
}
