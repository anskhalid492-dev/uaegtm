// Public homepage v3 (C-97, look C-100, palette and highlight C-102: Olive Forest, Sage, Warm Charcoal, Cream).
// Server component: content in src/lib/marketing/home.ts, product cards in ./mocks (fictional, labelled),
// links only to sections of this page or real app routes. Nothing here searches, charges or calls AI.

/* eslint-disable @next/next/no-img-element -- small pre-sized brand image in public/home (C-72); next/image needs a paid image service on Workers (C-50) */
import { ArrowRight, Check, Globe, MapPin, Store } from "lucide-react";
import type { ReactNode } from "react";
import { outfit, plexArabic } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import { AUDIENCES, EMIRATES, faqs, INDUSTRIES, PACKS, ROLES, STARTERS, TIMELINE } from "@/lib/marketing/home";
import { FilterCard, Framed, HeroApp, ListCard, PreviewCard, RevealCard, SampleTag, SearchCard } from "./mocks";
import { SiteHeader, type NavGroup } from "./site-header";
import { TargetPicker } from "./target-picker";
import { TimelineTrack } from "./timeline-track";

const WRAP = "mx-auto w-full max-w-[1200px] px-5 md:px-8";
const H2 = "display text-[38px] text-black md:text-[54px]";
const aed = (n: number) => `AED ${n.toLocaleString("en-US")}`;
const num = (n: number) => n.toLocaleString("en-US");

/**
 * Highlight (C-102, founder 2026-12-22): a hand-cut box in UAE flag red #FF0000 with slightly wavy edges and white
 * text. Headlines only: white on this red is 4.0:1, enough for large text, not for body text. Each wrapped line gets its own box.
 */
const MARK_SHAPE = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" preserveAspectRatio="none"><path fill="#FF0000" d="M2.5 4.5C18 1.5 35 3 52 1.8S83 .6 97.6 2.4C99.4 14 98.4 26 99 37.6 82 39.4 66 37.8 49 38.8S15 39.6 1.2 38.2C.4 27 1.6 15 2.5 4.5Z"/></svg>')}")`;
function Mark({ children }: { children: ReactNode }) {
  return (
    <span
      className="mx-[0.04em] px-[0.16em] pb-[0.04em] text-white"
      style={{ backgroundImage: MARK_SHAPE, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}
    >
      {children}
    </span>
  );
}

function Eyebrow({ children, dark, className }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <p className={cx("inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em]", dark ? "text-cream" : "text-cream-muted", className)}>
      <span aria-hidden className={cx("size-2 rounded-full", dark ? "bg-sage" : "bg-olive")} />
      {children}
    </p>
  );
}

function Underlink({ href, children, dark }: { href: string; children: ReactNode; dark?: boolean }) {
  return (
    <a href={href} className={cx("group inline-flex items-center gap-1.5 border-b-2 pb-0.5 text-sm font-semibold", dark ? "border-sage text-cream" : "border-olive text-black")}>
      {children}
      <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

export function HomePage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const signIn = `${app}/sign-in`;
  const href = (path: string, q: Record<string, string> = {}) => `${app}${path}${Object.keys(q).length ? `?${new URLSearchParams(q)}` : ""}`;
  const mail = `mailto:${contactEmail}`;

  const groups: NavGroup[] = [
    {
      label: "Products",
      links: [
        { label: "Companies", href: href("/app/companies"), hint: "Industry, size, emirate and channels on file" },
        { label: "Local businesses", href: href("/app/search"), hint: "By category, emirate and area" },
        { label: "Decision-makers", href: href("/app/people"), hint: "By job title, seniority and function" },
        { label: "Opportunity Finder", href: href("/app/opportunities"), hint: "Businesses missing a website or channel" },
      ],
      all: { label: "How it works", href: "#how" },
    },
    { label: "Industries", links: INDUSTRIES.slice(0, 8).map((i) => ({ label: i.name, href: href("/app/companies", { q: i.query }) })), all: { label: "Pick industry and emirate", href: "#emirates" } },
    { label: "Professionals", links: ROLES.map((r) => ({ label: r.name, href: href("/app/people", { title: r.titles.join(",") }) })), all: { label: "All decision-makers", href: href("/app/people", { seniority: "owner,founder,c_suite,director" }) } },
    { label: "Resources", links: [{ label: "How it works", href: "#how", hint: "Five steps, from search to list" }, { label: "Use cases", href: "#teams", hint: "Who UAEGTM is built for" }, { label: "FAQ", href: "#faq", hint: "Data, credits and previews" }, { label: "Contact", href: mail, hint: contactEmail }] },
  ];
  const cards = [<SearchCard key="1" />, <FilterCard key="2" />, <PreviewCard key="3" />, <RevealCard key="4" />, <ListCard key="5" />];

  return (
    <div className={cx(outfit.variable, plexArabic.variable, "site flex flex-1 flex-col bg-cream text-black")}>
      <a href="#main" className="sr-only z-50 rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SiteHeader groups={groups} extra={[{ label: "Pricing", href: "#pricing" }]} signIn={signIn} cta={{ label: "Get started", href: signIn }} />
      <main id="main" className="flex-1">
        {/* Hero */}
        <section id="top" className="relative overflow-hidden">
          <div className={cx(WRAP, "relative pt-12 text-center md:pt-16")}>
            <p className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-1.5 text-sm font-medium text-black">
              <span aria-hidden className="size-2 rounded-full bg-olive" />
              Built for all seven emirates
            </p>
            <h1 className="display mx-auto mt-7 max-w-[15ch] text-[44px] leading-[1.08] sm:text-[66px] lg:text-[82px]">
              The UAE is your market. Let&rsquo;s <Mark>find your buyers.</Mark>
            </h1>
            <p className="mx-auto mt-7 max-w-[36rem] text-lg leading-8 text-cream-muted">
              Search <strong className="font-semibold text-black">companies, local businesses and decision-makers</strong> across the UAE. <strong className="font-semibold text-black">Preview for free</strong>, pay once for what you reveal. <strong className="font-semibold text-black">No subscription.</strong>
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a href={signIn} className="pill pill-olive pill-lg">Get started<ArrowRight size={17} aria-hidden /></a>
              <a href="#how" className="pill pill-light pill-lg">See how it works</a>
            </div>
            <p className="mx-auto mt-5 max-w-[30rem] text-sm text-cream-muted">UAEGTM is preparing to launch. Customer accounts open soon.</p>
          </div>

          {/* Hero stage (C-102): a UAE scene. City skyline above the product, heritage creek below it. */}
          <div className="relative mx-auto mt-14 max-w-[1180px] px-3 md:px-6">
            <div className="relative overflow-hidden rounded-[40px] bg-sage-faint px-4 pt-40 sm:px-8 sm:pt-52 lg:pt-60" style={{ backgroundImage: "radial-gradient(rgb(36 75 59 / 0.10) 1.2px, transparent 1.4px)", backgroundSize: "26px 26px" }}>
              <CitySkyline />
              <Heritage />
              <div className="relative grid gap-6 pb-36 sm:pb-40 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-end lg:gap-8 lg:pb-44">
                <div className="hero-rise relative min-w-0">
                  <HeroApp />
                </div>
                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center lg:flex-col lg:items-stretch">
                  <MarhabaCard />
                  <div className="min-w-0 flex-1"><HabibiCard signIn={signIn} /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Emirates rail (in place of a logo wall: we show places, not invented customers) */}
        <section aria-labelledby="strip-title" className="py-16 md:py-20">
          <div className={cx(WRAP, "text-center")}>
            <h2 id="strip-title" className="text-2xl font-semibold tracking-tight text-black md:text-3xl">Every emirate, one search</h2>
            <p className="mt-3 text-[15px] text-cream-muted">Jump straight into the companies of any emirate.</p>
            <ul className="mx-auto mt-8 flex max-w-[1060px] flex-wrap justify-center gap-2.5">
              {EMIRATES.map((e) => (
                <li key={e.code}>
                  <a href={href("/app/companies", { emirate: e.code })} className="group inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/10 bg-white py-2 pl-2 pr-4 text-[15px] font-semibold text-black shadow-[0_2px_8px_-4px_rgb(48_52_45/0.2)] transition-colors hover:border-olive hover:bg-sage-faint">
                    <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-sage-light text-olive-dark transition-colors group-hover:bg-olive group-hover:text-cream"><MapPin size={14} /></span>
                    {e.name}<span className="sr-only">: companies</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Dark feature card: Opportunity Finder */}
        <section aria-labelledby="opp-title" className="px-3 md:px-6">
          <div className="mx-auto grid max-w-[1120px] gap-12 overflow-hidden rounded-[36px] [&>*]:min-w-0 bg-black px-7 py-14 text-cream md:px-14 md:py-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center">
            <div>
              <Eyebrow dark>Local business intelligence</Eyebrow>
              <h2 id="opp-title" className="display mt-5 text-[38px] md:text-[54px]">
                Find the businesses <span className="text-sage">without a website.</span>
              </h2>
              <p className="mt-5 max-w-[30rem] text-[17px] leading-8 text-cream/80">
                Filter local businesses by what they don&apos;t have yet: a website, WhatsApp or social profiles. <strong className="font-semibold text-cream">A clear reason to start the conversation.</strong>
              </p>
              <a href={href("/app/opportunities")} className="pill pill-sage pill-lg mt-8">Open Opportunity Finder<ArrowRight size={17} aria-hidden /></a>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-cream">Doesn&apos;t have: Website</span>
                <SampleTag />
              </div>
              <ul className="mt-4 space-y-2">
                {[["Nakhla Coffee Roasters", "Café · Al Quoz, Dubai"], ["Bluefin Auto Care", "Car repair · Industrial Area 6, Sharjah"], ["Ghaf Tailoring House", "Tailor · Al Nuaimiya, Ajman"], ["Saffron Leaf Kitchen", "Restaurant · Al Nakheel, Ras Al Khaimah"]].map(([n, d]) => (
                  <li key={n} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 text-sm">
                    <Store size={16} aria-hidden className="shrink-0 text-sage" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-cream">{n}</span>
                      <span className="block truncate text-xs text-cream/70">{d}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-cream/80"><Globe size={11} aria-hidden />No website</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* How it works: five steps on a line that draws itself as the visitor scrolls */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-20 py-28 md:py-36">
          <div className={cx(WRAP, "text-center")}>
            <Eyebrow>How it works</Eyebrow>
            <h2 id="how-title" className={cx(H2, "mx-auto mt-5 max-w-[16ch]")}>Fuel your pipeline with <Mark>UAE data</Mark></h2>
            <p className="mx-auto mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">From a blank search to a shared prospect list in five steps. You only pay at step four, and only for what you pick.</p>
          </div>
          <div className={cx(WRAP, "mt-12")}>
            <TimelineTrack>
              <div className="relative text-left lg:text-center">
                <p data-track-start className="inline-flex rounded-full border border-black/10 bg-white px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-black shadow-[0_4px_14px_-8px_rgb(48_52_45/0.3)]">Choose your market</p>
              </div>
              <ol className="relative space-y-20 pt-16 md:space-y-28 lg:pt-24">
                {TIMELINE.map((t, i) => {
                  const flip = i % 2 === 1;
                  const n = String(i + 1).padStart(2, "0");
                  return (
                    <li key={t.title} className="relative grid gap-8 pl-14 lg:grid-cols-2 lg:items-center lg:gap-28 lg:pl-0">
                      <span aria-hidden data-dot className="absolute left-[22px] top-1 z-10 flex size-11 -translate-x-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-sm font-bold text-black shadow-[0_6px_18px_-8px_rgb(48_52_45/0.35)] transition-[background-color,color,transform] duration-300 data-[on=true]:scale-110 data-[on=true]:border-olive data-[on=true]:bg-olive data-[on=true]:text-cream lg:left-1/2 lg:top-1/2 lg:size-14 lg:-translate-y-1/2 lg:text-base">
                        {n}
                      </span>
                      <div className={cx("min-w-0", flip && "lg:order-2")}>
                        <Eyebrow>{`Step ${n} · ${t.tag}`}</Eyebrow>
                        <h3 className="display mt-4 max-w-[17ch] text-[30px] md:text-[40px]">{t.title}</h3>
                        <p className="mt-4 max-w-[31rem] text-[17px] leading-8 text-cream-muted">{t.line}</p>
                        <ul className="mt-5 max-w-[31rem] space-y-2.5">
                          {t.points.map((pt) => (
                            <li key={pt} className="flex gap-3 text-[15px] leading-6 text-black">
                              <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sage-light text-olive-dark"><Check size={12} strokeWidth={3} /></span>
                              {pt}
                            </li>
                          ))}
                        </ul>
                        <div className="mt-7"><Underlink href={t.link.path.startsWith("#") ? t.link.path : href(t.link.path)}>{t.link.label}</Underlink></div>
                      </div>
                      <div className={cx("relative min-w-0", flip && "lg:order-1")}>
                        <span aria-hidden className={cx("absolute -top-4 z-10 rotate-[-3deg] rounded-full bg-black px-4 py-1.5 text-xs font-semibold text-cream shadow-[0_10px_20px_-12px_rgb(48_52_45/0.7)]", flip ? "right-6" : "left-6")}>{t.proof}</span>
                        <Framed label={t.title}>{cards[i]}</Framed>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="relative mt-20 text-left lg:text-center">
                <a data-track-end href={signIn} className="pill pill-sage pill-lg uppercase tracking-[0.12em]">Start your list</a>
              </div>
            </TimelineTrack>
          </div>
        </section>

        {/* Teams and search shortcuts */}
        <section id="teams" aria-labelledby="teams-title" className="scroll-mt-20 pb-28 md:pb-36">
          <div className={WRAP}>
            <div className="text-center">
              <Eyebrow>Built for</Eyebrow>
              <h2 id="teams-title" className={cx(H2, "mx-auto mt-5 max-w-[18ch]")}>Teams that <Mark>sell</Mark> in the UAE</h2>
            </div>
            <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((a) => (
                <li key={a.name} className="rounded-3xl border border-black/10 bg-white p-6 shadow-[0_10px_30px_-24px_rgb(48_52_45/0.5)]">
                  <h3 className="text-lg font-bold tracking-tight text-black">{a.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-cream-muted">{a.line}</p>
                </li>
              ))}
            </ul>
            <h3 className="mt-20 text-center text-2xl font-bold tracking-tight text-black">Or jump straight into a search</h3>
            <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {STARTERS.map((s) => (
                <li key={s.name}>
                  <a href={href(s.path, s.query)} className="group flex h-full flex-col rounded-3xl border border-black/10 bg-white p-6 transition-shadow hover:shadow-[0_14px_30px_-20px_rgb(48_52_45/0.5)]">
                    <span className="self-start rounded-full bg-sage-light px-2.5 py-0.5 text-xs font-semibold text-olive-dark">{s.kind}</span>
                    <span className="mt-4 text-lg font-bold tracking-tight text-black">{s.name}</span>
                    <span className="mt-1.5 flex-1 text-sm leading-6 text-cream-muted">{s.line}</span>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-olive">Open search<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Dark rounded section: industry x emirate */}
        <section id="emirates" aria-labelledby="em-title" className="scroll-mt-20 px-3 md:px-6">
          <div className="mx-auto max-w-[1200px] rounded-[40px] bg-black px-6 py-16 text-cream md:px-14 md:py-20">
            <div className="text-center">
              <Eyebrow dark>All seven emirates</Eyebrow>
              <h2 id="em-title" className="display mx-auto mt-5 max-w-[16ch] text-[38px] md:text-[54px]">
                Pick the industry. Then <span className="text-sage">the emirate.</span>
              </h2>
              <p className="mx-auto mt-5 max-w-[34rem] text-[17px] leading-8 text-cream/80">Every search can be limited to one emirate or several. Local business searches go further, down to the areas inside each one.</p>
            </div>
            <div className="mx-auto mt-12 max-w-[960px]">
              <TargetPicker appBase={app} />
            </div>
          </div>
        </section>

        {/* Pricing card */}
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 px-3 py-28 md:px-6 md:py-36">
          <div className="mx-auto grid max-w-[1120px] gap-10 rounded-[36px] bg-olive px-7 py-14 text-cream shadow-[0_30px_60px_-30px_rgb(94_107_33/0.7)] md:px-14 md:py-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center">
            <div>
              <Eyebrow dark>Pricing</Eyebrow>
              <h2 id="pricing-title" className="display mt-5 text-[44px] md:text-[64px]">From AED 99. Once.</h2>
              <p className="mt-5 max-w-[30rem] text-[17px] leading-8 text-cream/90">Credits come in one-time packages. Searching and previewing is free; credits are used only when you reveal a contact or export records. Packages become available when UAEGTM opens; checkout isn&apos;t open yet.</p>
              <ul className="mt-7 grid gap-x-6 gap-y-3 text-sm font-medium sm:grid-cols-2">
                {["No subscription or renewals", "Free to search, filter and preview", "Cost shown before you confirm", "Revealed details stay unlocked", "Emails and phones where on file", "CSV export of what you choose"].map((t) => (
                  <li key={t} className="flex items-center gap-2.5"><span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-cream text-olive"><Check size={12} strokeWidth={3} aria-hidden /></span>{t}</li>
                ))}
              </ul>
            </div>
            <ul className="grid gap-3">
              {PACKS.map((p) => {
                const best = "bestValue" in p && p.bestValue;
                return (
                  <li key={p.name} className={cx("flex items-center justify-between gap-4 rounded-3xl bg-cream px-6 py-5 text-black", best && "ring-2 ring-black")}>
                    <span>
                      <span className="flex items-center gap-2 text-base font-bold">{p.name}{best && <span className="rounded-full bg-black px-2 py-0.5 text-[11px] font-semibold text-cream">Best value</span>}</span>
                      <span className="mt-0.5 block text-sm text-cream-muted">{num(p.credits)} credits · one-time purchase</span>
                    </span>
                    <span className="display text-[30px]">{aed(p.priceAed)}</span>
                  </li>
                );
              })}
              <li className="px-2 text-sm text-cream/90">Questions or a larger team? <a href={mail} className="font-semibold text-cream underline underline-offset-4">Email {contactEmail}</a></li>
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 pb-28 md:pb-36">
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
            <div>
              <Eyebrow>FAQ</Eyebrow>
              <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>What teams ask before they <Mark>start</Mark></h2>
              <p className="mt-5 max-w-[26rem] text-[17px] leading-8 text-cream-muted">Anything else? We read every email.</p>
              <div className="mt-6"><Underlink href={mail}>Email {contactEmail}</Underlink></div>
            </div>
            <div className="space-y-3">
              {faqs(contactEmail).map((f) => (
                <details key={f.q} className="group rounded-3xl border border-black/10 bg-white px-6 shadow-[0_8px_24px_-20px_rgb(48_52_45/0.5)] open:border-olive/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[15px] font-semibold text-black [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-sage text-black group-open:bg-black">
                      <i className="absolute h-[2px] w-3 rounded bg-black group-open:bg-cream" />
                      <i className="absolute h-3 w-[2px] rounded bg-black transition-transform group-open:scale-y-0" />
                    </span>
                  </summary>
                  <p className="max-w-[44rem] pb-6 text-sm leading-7 text-cream-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing section: zig-zag edge into black */}
        <section aria-labelledby="final-title" className="relative bg-black text-cream">
          <svg aria-hidden viewBox="0 0 1200 80" preserveAspectRatio="none" className="absolute -top-[79px] left-0 h-20 w-full text-black">
            <path fill="currentColor" d="M0 80 L0 40 L60 10 L130 45 L210 5 L300 42 L380 14 L470 48 L560 0 L650 44 L740 12 L830 46 L920 8 L1010 42 L1100 16 L1200 50 L1200 80 Z" />
          </svg>
          <div className={cx(WRAP, "py-24 text-center md:py-28")}>
            <h2 id="final-title" className="display mx-auto max-w-[16ch] text-[42px] md:text-[68px]">
              See your market before you spend <span className="text-sage">a dirham.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream/80">Search and preview results for free. Credits are used only when you reveal a contact or export records.</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <a href={signIn} className="pill pill-sage pill-lg">Get started<ArrowRight size={17} aria-hidden /></a>
              <a href={mail} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">Contact sales</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-black text-cream">
        <div className={cx(WRAP, "grid gap-10 py-16 sm:grid-cols-3 lg:grid-cols-[minmax(0,3fr)_repeat(5,minmax(0,1.6fr))]")}>
          <div className="sm:col-span-3 lg:col-span-1">
            <Logo size={20} tone="dark" />
            <p className="mt-4 max-w-[18rem] text-sm leading-6 text-cream/70">UAE business intelligence: companies, local businesses and decision-makers across the seven emirates.</p>
          </div>
          <FooterCol title="Product" links={[["Companies", href("/app/companies")], ["Local businesses", href("/app/search")], ["Decision-makers", href("/app/people")], ["Opportunity Finder", href("/app/opportunities")], ["Pricing", "#pricing"]]} />
          <FooterCol title="Industries" links={INDUSTRIES.slice(0, 5).map((i): [string, string] => [i.name, href("/app/companies", { q: i.query })])} />
          <FooterCol title="Locations" links={EMIRATES.slice(0, 5).map((e): [string, string] => [e.name, href("/app/companies", { emirate: e.code })])} />
          <FooterCol title="Resources" links={[["How it works", "#how"], ["Use cases", "#teams"], ["FAQ", "#faq"]]} />
          <FooterCol title="Company" links={[["Contact", mail], ["Log in", signIn], ["Privacy requests", mail]]} />
        </div>
        <div className="border-t border-white/10">
          <div className={cx(WRAP, "flex flex-col gap-2 py-6 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between")}>
            <p>© {new Date().getUTCFullYear()} UAEGTM. All rights reserved.</p>
            <p>Privacy and data removal requests: <a href={mail} className="text-cream underline underline-offset-4">{contactEmail}</a></p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Greeting card (replaces the old price sticker): Arabic and English, and how paying works. */
function MarhabaCard() {
  return (
    <div className="w-fit -rotate-[3deg] self-center rounded-2xl bg-olive px-6 pb-4 pt-4 text-cream shadow-[0_18px_36px_-18px_rgb(36_75_59/0.8)] lg:self-start">
      <p className="flex items-baseline gap-3">
        <span lang="ar" dir="rtl" className="text-[38px] font-semibold leading-none" style={{ fontFamily: "var(--font-arabic), var(--font-outfit), sans-serif" }}>مرحبا</span>
        <span className="display text-[28px] leading-none text-sage">Marhaba.</span>
      </p>
      <p className="mt-2.5 max-w-[15rem] text-sm leading-5">Search every emirate free. Pay as you go for the contacts you keep.</p>
    </div>
  );
}

/**
 * The city line across the top of the hero stage (decorative): a desert sun, a supertall needle, a sail
 * hotel, a ring-shaped museum, twin towers with sloped crowns and a twisting tower, among plain towers.
 * Generic silhouettes in the approved sage tones, not logos or artworks.
 */
function CitySkyline() {
  const plain: [number, number, number][] = [
    [40, 170, 34], [82, 120, 26], [116, 150, 40], [214, 128, 30], [252, 160, 24], [392, 140, 34], [434, 175, 22],
    [548, 150, 30], [662, 132, 30], [700, 165, 24], [906, 150, 34], [948, 120, 26], [1046, 158, 30], [1084, 130, 34], [1126, 168, 40],
  ];
  return (
    <svg aria-hidden viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 top-0 h-[300px] w-full">
      <circle cx="1010" cy="96" r="54" fill="var(--color-cream)" />
      <circle cx="1010" cy="96" r="78" fill="none" stroke="var(--color-cream)" strokeWidth="2" opacity="0.7" />
      <g fill="var(--color-sage)">
        {plain.map(([x, h, w]) => <rect key={x} x={x} y={300 - h} width={w} height={h} rx="2" />)}
      </g>
      <g fill="var(--color-sage-deep)">
        {/* supertall needle: stepped setbacks */}
        <path d="M584 300V170h14v-46h10V82h7V40h4V2h2v38h4v42h7v42h10v46h14v130Z" />
        {/* sail hotel on its island */}
        <path d="M842 300V118c40 18 62 74 66 182Z" />
        <path d="M838 300V104h5v196Z" />
        {/* ring museum on a low base */}
        <path fillRule="evenodd" d="M296 300v-26h96v26ZM344 186c34 0 58 20 58 46s-24 46-58 46-58-20-58-46 24-46 58-46Zm0 22c-20 0-34 11-34 24s14 24 34 24 34-11 34-24-14-24-34-24Z" />
        {/* twin towers with sloped crowns */}
        <path d="M466 300V150l26-22v172ZM498 300V168l22-18v150Z" />
        {/* twisting tower */}
        <path d="M744 300c-4-50 6-96 2-150 9-8 18-8 27 0-4 54 6 100 2 150Z" />
        <rect x="140" y="190" width="56" height="110" rx="3" />
        <rect x="1160" y="200" width="40" height="100" rx="2" />
      </g>
    </svg>
  );
}

/** Old-town creek along the bottom of the hero stage: dunes, wind-tower houses, palms and a dhow. */
function Heritage() {
  const palm = (x: number, h: number) => (
    <g key={x}>
      <path d={`M${x} 150c2-${h / 2} -2-${h} 1-${h}h2c-1 ${h / 2} 3 ${h / 2} 1 ${h}Z`} />
      <path d={`M${x + 2} ${150 - h}c-14-8-26-4-34 6 12-4 22-4 34-2Zm0 0c12-10 26-8 34 2-12-5-22-5-34-2Zm0 0c-6-12-18-16-28-14 10 2 20 8 28 14Zm0 0c6-12 18-16 28-14-10 2-20 8-28 14Z`} />
    </g>
  );
  return (
    <svg aria-hidden viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-[170px] w-full">
      <path fill="var(--color-sage)" d="M0 120C140 92 260 104 380 116S640 96 780 108s300-16 420 2v60H0Z" />
      <g fill="var(--color-olive)">
        {/* wind-tower (barjeel) houses */}
        <path d="M40 150V98h70v52Zm8-52V66h22v32Zm4-28h14v-8H52Zm-4 0v6h22v-6ZM118 150v-38h54v38Z" />
        <path d="M180 150V104h60v46Zm30-46V76h20v28Z" />
        <path fill="var(--color-sage-faint)" d="M54 80h4v12h-4Zm6 0h4v12h-4ZM214 84h3v12h-3Zm5 0h3v12h-3Z" />
        {palm(268, 52)}
        {palm(300, 40)}
        {palm(1150, 56)}
        {/* dhow on the creek */}
        <path d="M940 140h150l-18 14h-118Z" />
        <path d="M1004 138V70l3 0v68Z" />
        <path d="M1008 74c30 18 44 40 48 62h-48Z" />
        <path d="M1002 84c-22 12-32 30-36 52h36Z" />
      </g>
      <path fill="var(--color-olive)" opacity="0.9" d="M0 150h1200v20H0Z" />
      <path fill="none" stroke="var(--color-sage)" strokeWidth="2" strokeLinecap="round" strokeDasharray="18 14" d="M360 160h520M920 162h200" opacity="0.8" />
    </svg>
  );
}

/** Habibi in the hero (C-99): a preview only. Every action opens sign-in; no AI is called for visitors. */
function HabibiCard({ signIn }: { signIn: string }) {
  return (
    <aside aria-labelledby="habibi-title" className="relative rounded-3xl border border-black/10 bg-white p-4 text-left shadow-[0_20px_40px_-24px_rgb(48_52_45/0.5)] lg:rotate-[1.5deg]">
      <div className="flex items-center gap-3">
        <img src="/home/habibi-hero.webp" alt="" width={36} height={36} className="size-9 rounded-full bg-cream object-cover object-top" />
        <div className="min-w-0 flex-1">
          <p id="habibi-title" className="text-sm font-bold text-black">Habibi</p>
          <p className="text-xs text-cream-muted">Ask in plain words · preview</p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {["Founders of tech companies in Dubai", "Restaurants in Abu Dhabi without a website"].map((p) => (
          <a key={p} href={signIn} className="block rounded-2xl bg-cream px-3 py-2 text-sm text-black transition-colors hover:bg-sage-light">{p}</a>
        ))}
      </div>
      <a href={signIn} className="mt-3 flex items-center justify-between border-t border-black/10 pt-3 text-sm font-semibold text-olive">
        Sign in to ask Habibi
        <ArrowRight size={15} aria-hidden />
      </a>
    </aside>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-cream/70">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map(([l, h]) => (
          <li key={l}><a href={h} className="text-sm text-cream hover:text-sage">{l}</a></li>
        ))}
      </ul>
    </nav>
  );
}
