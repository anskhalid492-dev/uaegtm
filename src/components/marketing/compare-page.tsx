// Competitor comparison pages (C-136, /compare/[competitor]). Sections: hero (UAEGTM × competitor), the direct
// answer, the comparison table with UAEGTM's column picked out, why UAEGTM, a demo with fictional records, pricing
// (UAEGTM's read live from the database, the competitor's from its own pricing page), scenarios, FAQs, related
// pages and the closing call to action. Content: compare.ts; H1, tagline and SEO: the inventory.
import { ArrowRight, Check, Coins, MapPin, Scale, Search, Share2, ShieldCheck, Sparkles, Store, Wallet, type LucideIcon } from "lucide-react";
import { cx, Logo } from "@/components/ui";
import type { PricingData } from "@/lib/billing/public-pricing";
import { aed, credits, perThousandText } from "@/lib/billing/quote";
import { expiryWords } from "@/lib/credits/settings";
import { COMPETITORS, type Competitor } from "@/lib/marketing/compare";
import { copyFor } from "@/lib/marketing/inventory";
import { NarrowDemo } from "./industry-parts";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const ISO_CHECKED = "2026-12-25";

/** The competitor's official logo, as the founder supplied it: a square app icon beside the name, or a wordmark. */
function TheirMark({ c, size = 36, name = true, dark }: { c: Competitor; size?: number; name?: boolean; dark?: boolean }) {
  if (c.logo.shape === "wordmark")
    return (
      <span className={cx("inline-flex items-center rounded-xl bg-white", dark ? "px-3 py-2" : "")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- official file served unchanged */}
        <img src={c.logo.src} alt={c.name} height={Math.round(size * 0.8)} style={{ height: Math.round(size * 0.8), width: "auto" }} />
      </span>
    );
  return (
    <span className="inline-flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- official file served unchanged */}
      <img src={c.logo.src} alt={name ? "" : c.name} width={size} height={size} className="shrink-0 rounded-[22%] shadow-[0_6px_16px_-8px_rgb(0_0_0/0.35)]" style={{ width: size, height: size }} />
      {name && <span className={cx("text-[20px] font-semibold tracking-tight", dark ? "text-cream" : "text-black")}>{c.name}</span>}
    </span>
  );
}

/** UAEGTM's own mark for the versus boards: the arch symbol on an Olive Forest tile beside the wordmark. */
function OurMark({ dark }: { dark?: boolean }) {
  return <span className="inline-flex items-center"><Logo size={20} tone={dark ? "dark" : "light"} /></span>;
}

/** An icon for each comparison question, read from its label. */
function rowIcon(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (/market|focus/.test(l)) return MapPin;
  if (/search|choosing|extension|what you get|what it does/.test(l)) return Search;
  if (/local/.test(l)) return Store;
  if (/pay|buy|pricing|refund/.test(l)) return Wallet;
  if (/cost|credit/.test(l)) return Coins;
  if (/ai|assistant|signal/.test(l)) return Sparkles;
  if (/data goes|export/.test(l)) return Share2;
  if (/age|terms|privacy/.test(l)) return ShieldCheck;
  return Scale;
}

const PICK = { UAEGTM: "UAEGTM fits", Them: "", Both: "Use both" } as const;

export function ComparePage({ c, d, app, contactEmail }: { c: Competitor; d: PricingData; app: string; contactEmail: string }) {
  const copy = copyFor(c.key);
  const url = `${SITE}${copy.path}`;
  const signUp = `${app}/sign-up`;
  const others = COMPETITORS.filter((o) => o.slug !== c.slug);
  const webPage = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: copy.seoTitle,
    description: copy.meta,
    url,
    dateModified: ISO_CHECKED,
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "UAEGTM", url: SITE },
    about: [{ "@type": "Organization", name: "UAEGTM", url: SITE }, { "@type": "Organization", name: c.name, url: c.site }],
    publisher: { "@type": "Organization", name: "UAEGTM", url: SITE, logo: `${SITE}/brand/og-image.png` },
  };
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={webPage} />
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Compare", url }, { name: `UAEGTM vs ${c.name}`, url }])} />
      <JsonLd data={faqLd(c.faqs)} />

      {/* 1. Hero: the two names side by side, then the question this page answers */}
      <section className="bg-cream pb-16 pt-10 md:pb-20 md:pt-14">
        <div className={cx(WRAP, "text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Compare" }, { label: `UAEGTM vs ${c.name}` }]} /></div>
          <div className="mx-auto mt-8 inline-flex max-w-full items-center gap-3 rounded-full border border-black/10 bg-white py-2.5 pl-5 pr-3 shadow-[0_12px_30px_-22px_rgb(48_52_45/0.6)] sm:gap-5 sm:pl-7 sm:pr-4">
            <OurMark />
            <span aria-hidden className="h-7 w-px bg-black/15" />
            <TheirMark c={c} size={30} />
          </div>
          <h1 className="display mx-auto mt-8 max-w-[20ch] text-balance break-words text-[34px] leading-[1.05] sm:text-[48px] lg:text-[58px]"><Painted text={copy.h1} mark={c.mark} /></h1>
          <p className="mx-auto mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="/uae-b2b-database" className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href="#compare" className="pill pill-light pill-lg">Compare features</a>
          </div>
        </div>
      </section>

      {/* 2. The direct answer: two verdict cards, then how they differ */}
      <section aria-labelledby="answer-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="mx-auto max-w-[44rem] text-center">
            <Eyebrow>The short answer</Eyebrow>
            <h2 id="answer-title" className={cx(H2, "mt-5")}>Which one <Mark>should you pick?</Mark></h2>
            <p className="mt-5 text-[17px] leading-8 text-cream-muted">{c.answer}</p>
          </div>
          <div className="relative mt-14 grid gap-4 md:grid-cols-2">
            <div className="relative overflow-hidden rounded-[28px] bg-olive p-8 text-cream md:p-10">
              <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-16 -right-16 size-64 text-white/[0.06]"><path fill="currentColor" d="M100 10c-44 0-80 36-80 80v100h50V95a30 30 0 0 1 60 0v95h50V90c0-44-36-80-80-80Z" /></svg>
              <OurMark dark />
              <p className="mt-8 text-[13px] font-semibold text-sage">Pick UAEGTM if</p>
              <p className="mt-2 max-w-[30rem] text-[22px] font-semibold leading-[1.35] md:text-[24px]">{c.pick.uaegtm}</p>
              <a href="/uae-b2b-database" className="pill pill-sage mt-8">See what you can search<ArrowRight size={16} aria-hidden /></a>
            </div>
            <div className="rounded-[28px] border border-black/10 bg-[#FBF8F2] p-8 md:p-10">
              <TheirMark c={c} size={36} />
              <p className="mt-8 text-[13px] font-semibold text-cream-muted">Pick {c.name} if</p>
              <p className="mt-2 max-w-[30rem] text-[22px] font-semibold leading-[1.35] text-black md:text-[24px]">{c.pick.them}</p>
            </div>
            <span aria-hidden className="absolute left-1/2 top-1/2 hidden size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-black text-[15px] font-bold text-cream md:flex">or</span>
          </div>
        </div>
      </section>

      {/* 3. Side by side: a versus board. Two brand headers with a "vs" disc, one row per question, an icon per
          question and UAEGTM's answer on the sage side. */}
      <section id="compare" aria-labelledby="table-title" className="scroll-mt-24 bg-cream py-20 md:py-28">
        <div className={WRAP}>
          <div className="mx-auto max-w-[48rem] text-center">
            <Eyebrow>Feature by feature</Eyebrow>
            <h2 id="table-title" className={cx(H2, "mt-5 text-balance")}>UAEGTM and {c.name}, <Mark>side by side</Mark></h2>
          </div>
          <div className="relative mt-14 rounded-[32px] bg-white p-2 shadow-[0_40px_80px_-50px_rgb(48_52_45/0.45)] ring-1 ring-black/10 md:p-3">
            <div className="relative grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-3">
              <div className="hidden flex-col justify-end p-5 md:flex">
                <p className="display text-[26px] leading-tight text-black">{c.rows.length} questions buyers ask</p>
              </div>
              <div className="relative overflow-hidden rounded-[24px] bg-olive p-6 text-cream md:p-8">
                <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-20 -right-12 size-48 text-white/[0.07]"><path fill="currentColor" d="M100 10c-44 0-80 36-80 80v100h50V95a30 30 0 0 1 60 0v95h50V90c0-44-36-80-80-80Z" /></svg>
                <OurMark dark />
                <p className="relative mt-4 text-[13px] leading-5 text-cream/80">Built for the seven emirates</p>
              </div>
              <div className="rounded-[24px] bg-[#FBF8F2] p-6 ring-1 ring-black/[0.06] md:p-8">
                <TheirMark c={c} size={30} />
                <p className="mt-4 text-[13px] leading-5 text-cream-muted">{c.kind}</p>
              </div>
              <span aria-hidden className="absolute left-1/2 top-1/2 z-10 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-black text-[13px] font-bold text-cream md:left-[63%]">vs</span>
            </div>
            <ul aria-label={`UAEGTM and ${c.name} compared`} className="mt-2 space-y-2 md:mt-3 md:space-y-0">
              {c.rows.map((r) => {
                const Icon = rowIcon(r.label);
                return (
                  <li key={r.label} className="grid grid-cols-2 gap-2 rounded-[20px] md:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-3 md:rounded-none md:border-t md:border-black/[0.07] md:py-1.5">
                    <h3 className="col-span-2 flex items-center gap-3 px-4 pt-4 text-[15.5px] font-semibold text-black md:col-span-1 md:px-5 md:py-5">
                      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-olive"><Icon size={17} /></span>
                      {r.label}
                    </h3>
                    <p className="flex gap-3 rounded-2xl bg-sage-light px-5 py-4 text-[14.5px] leading-6 text-black md:my-1.5">
                      <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-olive text-cream"><Check size={11} strokeWidth={3.5} /></span>
                      <span><span className="sr-only">UAEGTM: </span>{r.uaegtm}</span>
                    </p>
                    <p className="rounded-2xl px-5 py-4 text-[14.5px] leading-6 text-black/70 md:my-1.5"><span className="sr-only">{c.name}: </span>{r.them}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Why UAEGTM */}
      <section aria-labelledby="why-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Why teams pick UAEGTM</Eyebrow>
          <h2 id="why-title" className={cx(H2, "mt-5 max-w-[18ch]")}>What a UAE-only search <Mark>does differently</Mark></h2>
          <ul className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {c.why.map((w) => (
              <li key={w.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 border-t border-black/15 pt-6">
                <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-sage text-olive"><Check size={16} strokeWidth={3} /></span>
                <div>
                  <h3 className="text-[20px] font-semibold text-black">{w.title}</h3>
                  <p className="mt-2 text-[15.5px] leading-7 text-cream-muted">{w.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Demo: fictional records, real filter names */}
      <section aria-labelledby="demo-title" className="bg-black py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Try the search</Eyebrow>
          <h2 id="demo-title" className="display mt-5 max-w-[20ch] text-[36px] md:text-[52px]">{c.demo.title}</h2>
          <p className="mt-4 max-w-[36rem] text-[16px] leading-7 text-cream/80">{c.demo.line} Click a step to add its filter. Every record is fictional.</p>
          <div className="mt-12"><NarrowDemo search={c.demo.search} filters={c.demo.filters} rows={c.demo.rows} /></div>
        </div>
      </section>

      {/* 6. Pricing (C-136, rebuilt 2026-12-25): one price sheet, UAEGTM's packs read live beside how the other tool charges */}
      <section aria-labelledby="pricing-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="mx-auto max-w-[44rem] text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 id="pricing-title" className={cx(H2, "mt-5")}>Two ways to <Mark>pay for data</Mark></h2>
            <p className="mx-auto mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">UAEGTM sells credit packs you buy when you need them. Here is that next to how {c.name} charges.</p>
          </div>
          <div className="mt-14 overflow-hidden rounded-[26px] border border-black/10 bg-white shadow-[0_30px_70px_-50px_rgb(48_52_45/0.55)]">
            <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              {/* UAEGTM */}
              <div className="flex flex-col border-b border-black/10 lg:border-b-0 lg:border-r">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-olive px-7 py-5 md:px-9">
                  <OurMark dark />
                  <span className="text-[14px] font-semibold text-sage">Pay as you go</span>
                </div>
                <div className="flex flex-1 flex-col px-7 py-7 md:px-9 md:py-8">
                  {d.packs.length > 0 ? (
                    <table className="w-full text-left">
                      <caption className="sr-only">UAEGTM credit packs</caption>
                      <thead>
                        <tr className="text-[13px] text-cream-muted"><th scope="col" className="pb-3 font-medium">Pack</th><th scope="col" className="pb-3 font-medium">Credits</th><th scope="col" className="hidden pb-3 font-medium sm:table-cell">Per 1,000 credits</th><th scope="col" className="pb-3 text-right font-medium">Price</th></tr>
                      </thead>
                      <tbody>
                        {d.packs.map((p) => (
                          <tr key={p.id} className="border-t border-black/10">
                            <th scope="row" className="py-4 text-[16px] font-semibold text-black">{p.name}</th>
                            <td className="py-4 text-[15px] tabular-nums text-black/80">{p.credits.toLocaleString("en-US")}</td>
                            <td className="hidden py-4 text-[15px] tabular-nums text-cream-muted sm:table-cell">{perThousandText(p.amountMinor, p.credits)}</td>
                            <td className="display py-4 text-right text-[24px] tabular-nums text-black">{aed(p.amountMinor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-[15.5px] leading-7 text-cream-muted">Current packs are listed on the pricing page.</p>
                  )}
                  <dl className="mt-6 grid gap-x-6 gap-y-3 rounded-2xl bg-sage-faint px-5 py-5 text-[14.5px] sm:grid-cols-2">
                    <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-cream-muted">Searching and previews</dt><dd className="font-semibold text-black">Free</dd></div>
                    {d.email !== null && <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-cream-muted">Email reveal</dt><dd className="font-semibold text-black">{credits(d.email)}</dd></div>}
                    {d.phone !== null && <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-cream-muted">Phone reveal</dt><dd className="font-semibold text-black">{credits(d.phone)}</dd></div>}
                    <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-cream-muted">Credits</dt><dd className="font-semibold text-black">{d.expiry.mode === "never" ? "Never expire" : d.expiry.mode === "period_end" ? "Expire at the end of the month" : `Expire ${expiryWords(d.expiry)}`}</dd></div>
                    {d.trial.enabled && <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-cream-muted">Free trial</dt><dd className="font-semibold text-black">{credits(d.trial.credits)} for {d.trial.days} days</dd></div>}
                  </dl>
                  <p className="mt-5 text-[14.5px] leading-7 text-cream-muted">A field you unlock stays unlocked for your whole workspace, so nobody pays for it twice.</p>
                  <a href="/pricing" className="pill pill-olive mt-7 self-start">See full pricing<ArrowRight size={16} aria-hidden /></a>
                </div>
              </div>
              {/* The other tool */}
              <div className="flex flex-col bg-[#FBF8F2]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 px-7 py-5 md:px-9">
                  <TheirMark c={c} size={30} />
                  <span className="text-[14px] font-semibold text-black/70">How {c.name} charges</span>
                </div>
                <div className="px-7 py-7 md:px-9 md:py-8">
                  <p className="text-[19px] font-semibold leading-snug text-black">{c.pricing.model}</p>
                  <ul className="mt-5 space-y-3.5">
                    {c.pricing.detail.map((x) => (
                      <li key={x} className="relative pl-6 text-[15.5px] leading-7 text-black/80 before:absolute before:left-0 before:top-[0.8em] before:h-[2px] before:w-3 before:bg-black/30">{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Scenarios */}
      <section aria-labelledby="scenarios-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Real situations</Eyebrow>
          <h2 id="scenarios-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Who should use <Mark>which tool</Mark></h2>
          <ul className="mt-12 border-t border-black/15">
            {c.scenarios.map((s) => (
              <li key={s.who} className="grid gap-3 border-b border-black/15 py-6 md:grid-cols-[minmax(0,1.1fr)_10rem_minmax(0,1fr)] md:items-center md:gap-8">
                <p className="text-[18px] font-semibold text-black">{s.who}</p>
                <span className={cx("inline-flex w-fit items-center rounded-full px-3 py-1 text-[13px] font-semibold", s.pick === "UAEGTM" ? "bg-olive text-cream" : s.pick === "Both" ? "bg-sage text-olive-dark" : "border border-black/15 bg-white text-black")}>
                  {s.pick === "Them" ? `${c.name} fits` : PICK[s.pick]}
                </span>
                <p className="text-[15px] leading-7 text-cream-muted">{s.why}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 8. FAQs */}
      <section aria-labelledby="faq-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
          <div>
            <Eyebrow>FAQs</Eyebrow>
            <h2 id="faq-title" className="display mt-5 text-[32px] text-black md:text-[44px]">UAEGTM vs {c.name}: questions buyers ask</h2>
          </div>
          <FaqList items={c.faqs} />
        </div>
      </section>

      {/* Related pages: the products and the other comparisons */}
      <nav aria-label="Related pages" className="py-16">
        <div className={cx(WRAP, "grid gap-10 md:grid-cols-2")}>
          <div>
            <h2 className="text-[15px] font-semibold text-black">Explore UAEGTM</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {[["UAE B2B Database", "/uae-b2b-database"], ["UAE Company Database", "/uae-company-database"], ["UAE Local Business Database", "/uae-local-business-database"], ["Opportunity Finder", "/opportunity-finder"], ["Pricing", "/pricing"], ["How it works", "/how-it-works"], ["Help Center", "/help"]].map(([l, h]) => (
                <li key={h}><a href={h} className="pill pill-light text-sm">{l}</a></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-black">Other comparisons</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {others.map((o) => <li key={o.slug}><a href={copyFor(o.key).path} className="pill pill-light text-sm">UAEGTM vs {o.name}</a></li>)}
            </ul>
          </div>
        </div>
      </nav>

      {/* 9. Closing call to action */}
      <section aria-labelledby="final-title" className="relative mt-20 bg-black text-cream">
        <svg aria-hidden viewBox="0 0 1200 80" preserveAspectRatio="none" className="absolute -top-[79px] left-0 h-20 w-full text-black">
          <path fill="currentColor" d="M0 80 L0 40 L60 10 L130 45 L210 5 L300 42 L380 14 L470 48 L560 0 L650 44 L740 12 L830 46 L920 8 L1010 42 L1100 16 L1200 50 L1200 80 Z" />
        </svg>
        <div className={cx(WRAP, "py-24 text-center md:py-28")}>
          <h2 id="final-title" className="display mx-auto max-w-[18ch] text-[40px] md:text-[64px]">Find your next UAE business opportunities <Mark dark>with UAEGTM</Mark></h2>
          <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream/80">Search and preview for free. Spend credits only on the contacts you reveal and the records you export.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-sage pill-lg">Get started<ArrowRight size={17} aria-hidden /></a>
            <a href="/pricing" className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">See pricing</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
