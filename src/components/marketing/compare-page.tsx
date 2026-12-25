// Competitor comparison pages (C-136, /compare/[competitor]). Sections: hero (UAEGTM × competitor), the direct
// answer, the comparison table with UAEGTM's column picked out, why UAEGTM, a demo with fictional records, pricing
// (UAEGTM's read live from the database, the competitor's from its own pricing page), scenarios, FAQs, related
// pages and the closing call to action. Content: compare.ts; H1, tagline and SEO: the inventory.
import { ArrowRight, Check, ExternalLink, Scale } from "lucide-react";
import { cx, Logo } from "@/components/ui";
import type { PricingData } from "@/lib/billing/public-pricing";
import { aed, credits } from "@/lib/billing/quote";
import { expiryWords } from "@/lib/credits/settings";
import { COMPETITORS, type Competitor } from "@/lib/marketing/compare";
import { copyFor } from "@/lib/marketing/inventory";
import { NarrowDemo } from "./industry-parts";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const ISO_CHECKED = "2026-12-25";

/** The competitor's mark: its official file when the founder has supplied one, otherwise its name as plain text. */
function TheirMark({ c }: { c: Competitor }) {
  // eslint-disable-next-line @next/next/no-img-element -- an official file served unchanged; no resizing wanted.
  if (c.logo) return <img src={c.logo} alt={c.name} className="h-7 w-auto" />;
  return <span className="text-[18px] font-semibold tracking-tight text-black sm:text-[22px]">{c.name}</span>;
}

const PICK = { UAEGTM: "UAEGTM fits", Them: "", Both: "Use both" } as const;

export function ComparePage({ c, d, app, contactEmail }: { c: Competitor; d: PricingData; app: string; contactEmail: string }) {
  const copy = copyFor(c.key);
  const url = `${SITE}${copy.path}`;
  const signUp = `${app}/sign-up`;
  const others = COMPETITORS.filter((o) => o.slug !== c.slug);
  const firstHand = c.sources.filter((s) => !s.secondHand);
  const secondHand = c.sources.filter((s) => s.secondHand);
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
          <div className="mx-auto mt-8 inline-flex max-w-full items-center gap-3 rounded-full border border-black/10 bg-white py-3 pl-4 pr-5 sm:gap-5 sm:pl-6 sm:pr-7 shadow-[0_12px_30px_-22px_rgb(48_52_45/0.6)]">
            <Logo size={22} />
            <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-sage text-[15px] font-semibold text-olive">×</span>
            <TheirMark c={c} />
          </div>
          <h1 className="display mx-auto mt-8 max-w-[20ch] text-balance break-words text-[34px] leading-[1.05] sm:text-[48px] lg:text-[58px]"><Painted text={copy.h1} mark={c.mark} /></h1>
          <p className="mx-auto mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="/uae-b2b-database" className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href="#compare" className="pill pill-light pill-lg">Compare features</a>
          </div>
        </div>
      </section>

      {/* 2. The direct answer, before any table */}
      <section aria-labelledby="answer-title" className="bg-white py-16 md:py-20">
        <div className={cx(WRAP, "grid gap-8 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16")}>
          <div>
            <Eyebrow>The short answer</Eyebrow>
            <h2 id="answer-title" className="display mt-5 text-[30px] text-black md:text-[40px]">Which one should you pick?</h2>
            <p className="mt-4 text-sm text-cream-muted">Facts about {c.name} read on its own website on {c.checked}.</p>
          </div>
          <div className="border-l-4 border-olive pl-6 md:pl-8">
            <p className="text-[19px] leading-9 text-black">{c.answer[0]}</p>
            <p className="mt-5 text-[16px] leading-8 text-cream-muted">{c.answer[1]}</p>
          </div>
        </div>
      </section>

      {/* 3. Comparison table */}
      <section id="compare" aria-labelledby="table-title" className="scroll-mt-24 bg-white pb-20 md:pb-28">
        <div className={WRAP}>
          <h2 id="table-title" className={cx(H2, "max-w-[18ch]")}>UAEGTM and {c.name}, <Mark>side by side</Mark></h2>
          <div tabIndex={0} role="region" aria-label={`UAEGTM and ${c.name} compared`} className="relative mt-10 overflow-x-auto rounded-[24px] border border-black/10 focus-visible:outline-2 focus-visible:outline-olive">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr>
                  <th scope="col" className="w-[22%] bg-[#FBF8F2] px-6 py-5 text-[13px] font-semibold text-cream-muted">What matters</th>
                  <th scope="col" className="w-[39%] bg-olive px-6 py-5 text-cream">
                    <span className="flex items-center gap-2 text-[16px] font-semibold"><Logo size={16} tone="dark" /><span className="sr-only">UAEGTM</span></span>
                    <span className="mt-1 block text-[12.5px] font-normal text-cream/80">UAE sales intelligence</span>
                  </th>
                  <th scope="col" className="w-[39%] bg-[#FBF8F2] px-6 py-5">
                    <span className="block text-[16px] font-semibold text-black">{c.name}</span>
                    <span className="mt-1 block text-[12.5px] font-normal text-cream-muted">{c.kind}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.rows.map((r) => (
                  <tr key={r.label} className="border-t border-black/[0.08]">
                    <th scope="row" className="bg-[#FBF8F2] px-6 py-5 align-top text-[14px] font-semibold text-black">{r.label}</th>
                    <td className="bg-sage-light/70 px-6 py-5 align-top text-[14.5px] leading-6 text-black">
                      <span className="flex gap-2.5"><Check size={16} strokeWidth={3} aria-hidden className="mt-1 shrink-0 text-olive" />{r.uaegtm}</span>
                    </td>
                    <td className="px-6 py-5 align-top text-[14.5px] leading-6 text-black/80">{r.them}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-5 text-[13px] leading-6 text-cream-muted">
            <p>
              {c.name} facts from{" "}
              {firstHand.map((s, i) => (
                <span key={s.url}>{i > 0 && (i === firstHand.length - 1 ? " and " : ", ")}<a href={s.url} rel="nofollow noopener" target="_blank" className="font-medium text-black underline underline-offset-4">{s.label}<ExternalLink size={11} aria-hidden className="ml-0.5 inline" /></a></span>
              ))}
              , read on {c.checked}. Plans change, so check their site before you buy.
            </p>
            {secondHand.length > 0 && (
              <p className="mt-1">
                Marked &ldquo;reported&rdquo;: {c.name}&rsquo;s site couldn&rsquo;t be read automatically, so these come from{" "}
                {secondHand.map((s) => <a key={s.url} href={s.url} rel="nofollow noopener" target="_blank" className="font-medium text-black underline underline-offset-4">{s.label}</a>)}.
              </p>
            )}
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

      {/* 6. Pricing */}
      <section aria-labelledby="pricing-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Pricing</Eyebrow>
          <h2 id="pricing-title" className={cx(H2, "mt-5 max-w-[20ch]")}>Two ways to <Mark>pay for data</Mark></h2>
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[24px] bg-olive p-7 text-cream md:p-9">
              <h3 className="flex items-center gap-2 text-[20px] font-semibold"><Logo size={18} tone="dark" /><span className="sr-only">UAEGTM</span><span className="text-cream/80">credit packs</span></h3>
              <p className="mt-3 text-[15px] leading-7 text-cream/85">Pay as you go. Searching and previewing are free; credits are spent on reveals and exports.</p>
              {d.packs.length > 0 ? (
                <ul className="mt-6 divide-y divide-white/15 border-y border-white/15">
                  {d.packs.map((p) => (
                    <li key={p.id} className="flex items-baseline justify-between gap-4 py-3.5 text-[15px]">
                      <span className="font-semibold">{p.name}<span className="ml-2 font-normal text-cream/75">{credits(p.credits)}</span></span>
                      <span className="tabular-nums">{aed(p.amountMinor)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 border-y border-white/15 py-4 text-[15px] text-cream/85">Current packs are listed on the pricing page.</p>
              )}
              <ul className="mt-5 space-y-2 text-[14px] text-cream/85">
                {d.email !== null && <li>Email reveal: {credits(d.email)}</li>}
                {d.phone !== null && <li>Phone reveal: {credits(d.phone)}</li>}
                <li>Credits {expiryWords(d.expiry)}</li>
                {d.trial.enabled && <li>Free trial: {credits(d.trial.credits)} for {d.trial.days} days</li>}
              </ul>
              <a href="/pricing" className="pill pill-sage mt-7">See full pricing<ArrowRight size={16} aria-hidden /></a>
            </div>
            <div className="rounded-[24px] border border-black/10 bg-[#FBF8F2] p-7 md:p-9">
              <h3 className="text-[20px] font-semibold text-black">{c.name}: <span className="font-normal text-cream-muted">{c.pricing.model}</span></h3>
              <ul className="mt-6 space-y-3">
                {c.pricing.detail.map((x) => (
                  <li key={x} className="flex gap-3 text-[15px] leading-7 text-black/85"><Scale size={16} aria-hidden className="mt-1.5 shrink-0 text-cream-muted" />{x}</li>
                ))}
              </ul>
              <p className="mt-6 text-[13px] leading-6 text-cream-muted">From {c.name}&rsquo;s site, {c.checked}. <a href={c.sources[0].url} rel="nofollow noopener" target="_blank" className="font-medium text-black underline underline-offset-4">Check current prices</a>.</p>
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
              {[["UAE B2B Database", "/uae-b2b-database"], ["UAE Company Database", "/uae-company-database"], ["UAE Local Business Database", "/uae-local-business-database"], ["Opportunity Finder", "/opportunity-finder"], ["Pricing", "/pricing"], ["How it works", "/#how"], ["Help Center", "/help"]].map(([l, h]) => (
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
