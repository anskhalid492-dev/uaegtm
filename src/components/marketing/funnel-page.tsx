// Product landing page in the homepage's style (C-106, tightened by C-107): eight sections, centred headings,
// rounded cards, the homepage FAQ cards and closing section. Content from src/lib/marketing/funnel.ts, the
// page's filters from products.ts and headline/SEO copy from the content inventory. Every highlight is the
// Olive Forest box. Pre-launch honesty: buttons go to sign-up (which states whether registration is open),
// page anchors, real landing pages or an email to the contact address; nothing says checkout is open.
import { ArrowRight, Check, Download, Lock, Mail, MapPin, Sparkles } from "lucide-react";
import { cx } from "@/components/ui";
import { type Availability, type FunnelContent, SHARED } from "@/lib/marketing/funnel";
import { PACKS } from "@/lib/marketing/home";
import { copyFor } from "@/lib/marketing/inventory";
import type { ProductContent } from "@/lib/marketing/products";
import { INDUSTRY_MENU, INDUSTRY_PAGES, LOCATION_PAGES } from "@/lib/marketing/site-map";
import { FunnelDemo } from "./funnel-demo";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, SampleCell, SearchWindow, Underlink, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const BLOCK = "scroll-mt-20 py-24 md:py-32";
const CARD = "rounded-3xl border border-black/10 bg-white shadow-[0_10px_30px_-24px_rgb(48_52_45/0.5)]";

const csvHref = (rows: string[][]) =>
  `data:text/csv;charset=utf-8,${encodeURIComponent(rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n"))}`;

const AVAIL: Record<Availability, { label: string; cls: string }> = {
  always: { label: "On every record", cls: "bg-olive text-cream" },
  "on-file": { label: "When the source has it", cls: "bg-sage-light text-olive-dark" },
  "not-yet": { label: "Not available", cls: "border border-black/15 text-cream-muted" },
};

const aed = (n: number) => `AED ${n.toLocaleString("en-US")}`;

/** Centred section heading, as on the homepage. */
function Head({ id, eyebrow, title, mark, children }: { id: string; eyebrow: string; title: string; mark: string; children?: React.ReactNode }) {
  return (
    <div className="text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 id={id} className={cx(H2, "mx-auto mt-5 max-w-[18ch]")}><Painted text={title} mark={mark} /></h2>
      {children && <p className="mx-auto mt-5 max-w-[36rem] text-[17px] leading-8 text-cream-muted">{children}</p>}
    </div>
  );
}

export function FunnelPage({ funnel: f, product: p, app, contactEmail }: { funnel: FunnelContent; product: ProductContent; app: string; contactEmail: string }) {
  const copy = copyFor(f.key);
  const signUp = `${app}/sign-up`;
  const mail = (subject: string) => `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`;
  const markets = [...INDUSTRY_MENU.map((k) => INDUSTRY_PAGES.find((x) => x.key === k)!), ...LOCATION_PAGES];

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: p.crumb, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(f.faqs)} />

      {/* 1. Hero */}
      <section className="pb-16 pt-10 md:pb-24 md:pt-14">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-16")}>
          <div className="min-w-0">
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: p.crumb }]} />
            <Eyebrow className="mt-8">{p.crumb}</Eyebrow>
            <h1 className="display mt-5 max-w-[17ch] text-[40px] leading-[1.06] sm:text-[54px] lg:text-[62px]"><Painted text={copy.h1} mark={f.mark} /></h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-8 text-cream-muted">{copy.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={signUp} className="pill pill-olive pill-lg">Explore the Database<ArrowRight size={17} aria-hidden /></a>
              <a href="#sample" className="pill pill-light pill-lg">See Sample Data</a>
            </div>
            <p className="mt-4 text-sm text-cream-muted">Searching and previewing are free. We&apos;re opening access in stages; sign-up shows whether registration is open.</p>
            <dl className="mt-10 grid max-w-[34rem] gap-4 border-t border-black/10 pt-6" style={{ gridTemplateColumns: `repeat(${f.indicators.length}, minmax(0, 1fr))` }}>
              {f.indicators.map(([n, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd><span className="display block text-[28px] text-olive md:text-[34px]">{n}</span><span className="block text-xs leading-5 text-cream-muted md:text-sm">{l}</span></dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative min-w-0">
            <SearchWindow {...f.heroWindow} />
            <div className="relative z-10 -mt-6 ml-auto mr-4 max-w-[19rem] rounded-2xl bg-black p-4 text-cream shadow-xl sm:-mt-10">
              <p className="flex items-center gap-1.5 text-xs font-semibold"><Sparkles size={13} aria-hidden />Habibi</p>
              <p className="mt-1.5 text-sm leading-6">&ldquo;{f.habibi}&rdquo;</p>
              <p className="mt-2 text-xs text-cream/70">Habibi turns a sentence into filters. You still see and edit every one.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. What you get */}
      <section id="fields" aria-labelledby="get-title" className={BLOCK}>
        <div className={WRAP}>
          <Head id="get-title" eyebrow="What you get" title={f.get.title} mark={f.get.mark}>{f.get.intro}</Head>
          <div className="mt-14 grid gap-4 lg:grid-cols-3">
            {f.get.groups.map((g) => (
              <div key={g.name} className={cx(CARD, "p-6")}>
                <h3 className="text-lg font-bold tracking-tight text-black">{g.name}</h3>
                <ul className="mt-4 divide-y divide-black/[0.07]">
                  {g.fields.map(([name, a, note]) => (
                    <li key={name} className="py-3 first:pt-0">
                      <p className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[15px] font-semibold text-black">{name}</span>
                        <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", AVAIL[a].cls)}>{AVAIL[a].label}</span>
                      </p>
                      <p className="mt-1 text-sm leading-6 text-cream-muted">{note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-[52rem] text-center text-sm leading-6 text-cream-muted">
            <span className="font-semibold text-black">Not available yet: </span>{f.get.notYet.join(", ")}.
          </p>
        </div>
      </section>

      {/* 3. Search and filter */}
      <section id="search" aria-labelledby="demo-title" className="scroll-mt-20 px-3 md:px-6">
        <div className="mx-auto max-w-[1200px] rounded-[40px] bg-cream-deep px-6 py-16 md:px-14 md:py-20">
          <Head id="demo-title" eyebrow="Search and filter" title={f.demo.title} mark={f.demo.mark}>Click through one search, from a single word to the people worth calling.</Head>
          <div className="mt-12"><FunnelDemo steps={f.demo.steps} /></div>
          <ul className="mt-10 flex flex-wrap justify-center gap-2" aria-label="Filters in the product today">
            {p.filters.items.map(([name]) => <li key={name} className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-sm font-semibold text-black"><Check size={13} strokeWidth={3} aria-hidden className="text-olive" />{name}</li>)}
          </ul>
        </div>
      </section>

      {/* 4. Sample data */}
      <section id="sample" aria-labelledby="sample-title" className={BLOCK}>
        <div className={WRAP}>
          <Head id="sample-title" eyebrow="Sample data" title="Don't take our word for it. Look at the data." mark="Look at the data.">Fictional companies and people, laid out like a real result. Contact details show as on file, and stay hidden until revealed.</Head>
          <div className="mt-12 flex justify-end"><DemoTag /></div>
          <div tabIndex={0} role="region" aria-label="Sample results table" className={cx(CARD, "relative mt-3 overflow-x-auto")}>
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">Sample search results (fictional demonstration data)</caption>
              <thead className="border-b border-black/10 bg-cream/60 text-xs font-semibold uppercase tracking-[0.08em] text-cream-muted">
                <tr>{f.preview.columns.map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {f.preview.rows.map((r, i) => (
                  <tr key={i}>{r.map((cell, j) => <td key={j} className={cx("px-4 py-3.5 align-middle", j === 0 ? "font-semibold text-black" : "text-cream-muted")}><SampleCell cell={cell} /></td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm">
            <span className="inline-flex items-center gap-1.5 text-cream-muted"><Lock size={13} aria-hidden />Hidden until you reveal it with credits</span>
            <a href={csvHref(f.preview.csv)} download={f.preview.csvName} className="pill pill-light"><Download size={15} aria-hidden />Download sample CSV</a>
          </div>
        </div>
      </section>

      {/* 5. Built for, and where to start */}
      <section aria-labelledby="who-title" className="scroll-mt-20 pb-24 md:pb-32">
        <div className={WRAP}>
          <Head id="who-title" eyebrow="Built for" title={f.audiences.title} mark={f.audiences.mark} />
          <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {f.audiences.items.map(([who, use]) => (
              <li key={who} className={cx(CARD, "p-6")}>
                <h3 className="text-lg font-bold tracking-tight text-black">{who}</h3>
                <p className="mt-2 text-sm leading-6 text-cream-muted">{use}</p>
              </li>
            ))}
          </ul>
          <h3 className="mt-20 text-center text-2xl font-bold tracking-tight text-black">Or start from a market</h3>
          <ul className="mx-auto mt-8 flex max-w-[1060px] flex-wrap justify-center gap-2.5">
            {markets.map((x) => (
              <li key={x.path}>
                <a href={x.path} className="group inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/10 bg-white py-2 pl-2 pr-4 text-[15px] font-semibold text-black shadow-[0_2px_8px_-4px_rgb(48_52_45/0.2)] transition-colors hover:border-olive hover:bg-sage-faint">
                  <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-sage-light text-olive-dark transition-colors group-hover:bg-olive group-hover:text-cream">{"code" in x ? <MapPin size={14} /> : <ArrowRight size={14} />}</span>
                  {x.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 6. Pricing card */}
      <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 px-3 pb-24 md:px-6 md:pb-32">
        <div className="mx-auto grid max-w-[1120px] gap-10 rounded-[36px] bg-black px-7 py-14 text-cream shadow-[0_30px_60px_-30px_rgb(48_52_45/0.7)] md:px-14 md:py-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center">
          <div>
            <Eyebrow dark>Pricing</Eyebrow>
            <h2 id="pricing-title" className="display mt-5 text-[38px] md:text-[54px]">Buy the data you need. <Mark dark>Leave subscriptions behind.</Mark></h2>
            <p className="mt-5 max-w-[30rem] text-[17px] leading-8 text-cream/90">One-time credit packs, used only when you reveal a contact or export records. These are the planned launch prices; purchases open at launch.</p>
            <ul className="mt-7 grid gap-x-6 gap-y-3 text-sm font-medium sm:grid-cols-2">
              {SHARED.credits.map((t) => (
                <li key={t} className="flex items-center gap-2.5"><span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-cream text-black"><Check size={12} strokeWidth={3} aria-hidden /></span>{t}</li>
              ))}
            </ul>
          </div>
          <ul className="grid gap-3">
            {PACKS.map((k) => {
              const best = "bestValue" in k && k.bestValue;
              return (
                <li key={k.name} className={cx("flex items-center justify-between gap-4 rounded-3xl bg-cream px-6 py-5 text-black", best && "ring-2 ring-olive")}>
                  <span>
                    <span className="flex items-center gap-2 text-base font-bold">{k.name}{best && <span className="rounded-full bg-olive px-2 py-0.5 text-[11px] font-semibold text-cream">Best value</span>}</span>
                    <span className="mt-0.5 block text-sm text-cream-muted">{k.credits.toLocaleString("en-US")} credits · one-time purchase</span>
                  </span>
                  <span className="display text-[30px]">{aed(k.priceAed)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 pb-28 md:pb-36">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>What buyers ask <Mark>first</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[17px] leading-8 text-cream-muted">Anything else? We read every email.</p>
            <div className="mt-6"><Underlink href={mail(`Question about the ${p.crumb}`)}>Email {contactEmail}</Underlink></div>
          </div>
          <FaqList items={f.faqs} />
        </div>
      </section>

      {/* 8. Closing section: zig-zag edge into black, as on the homepage */}
      <section aria-labelledby="final-title" className="relative bg-black text-cream">
        <svg aria-hidden viewBox="0 0 1200 80" preserveAspectRatio="none" className="absolute -top-[79px] left-0 h-20 w-full text-black">
          <path fill="currentColor" d="M0 80 L0 40 L60 10 L130 45 L210 5 L300 42 L380 14 L470 48 L560 0 L650 44 L740 12 L830 46 L920 8 L1010 42 L1100 16 L1200 50 L1200 80 Z" />
        </svg>
        <div className={cx(WRAP, "py-24 text-center md:py-28")}>
          <h2 id="final-title" className="display mx-auto max-w-[16ch] text-[42px] md:text-[64px]"><Painted text={f.final.title} mark={f.final.mark} dark /></h2>
          <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream/80">{f.final.line}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-sage pill-lg">Explore the Database<ArrowRight size={17} aria-hidden /></a>
            <a href={mail(`Sample request: ${p.crumb}`)} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10"><Mail size={16} aria-hidden />Request a Sample</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
