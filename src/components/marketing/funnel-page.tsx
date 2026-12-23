// Full-funnel product landing page (C-106): sixteen sections from hero to closing call to action. Page content
// comes from src/lib/marketing/funnel.ts (plus the page's filters in products.ts and headline/SEO copy in the
// content inventory); shared facts (data quality, delivery, credits, comparison) come from SHARED so they read
// the same on every page. Pre-launch honesty: buttons go to sign-up (which states whether registration is open),
// page anchors, real landing pages or an email to the contact address; nothing says checkout is open.
import { ArrowRight, Check, Download, Lock, Mail, Minus, Sparkles } from "lucide-react";
import { cx } from "@/components/ui";
import { type Availability, type FunnelContent, SHARED } from "@/lib/marketing/funnel";
import { PACKS } from "@/lib/marketing/home";
import { copyFor } from "@/lib/marketing/inventory";
import type { ProductContent } from "@/lib/marketing/products";
import { INDUSTRY_MENU, INDUSTRY_PAGES, LOCATION_PAGES, PROFESSIONAL_MENU, PROFESSIONAL_PAGES, PRODUCT_PAGES } from "@/lib/marketing/site-map";
import { FunnelDemo } from "./funnel-demo";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, JsonLd, Painted, SampleCell, SearchWindow, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const SECTION = "scroll-mt-20 py-20 md:py-28";

const csvHref = (rows: string[][]) =>
  `data:text/csv;charset=utf-8,${encodeURIComponent(rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n"))}`;

function Intro({ id, eyebrow, title, mark, tone, children, dark }: { id: string; eyebrow: string; title: string; mark: string; tone?: "forest" | "sage" | "cream"; children?: React.ReactNode; dark?: boolean }) {
  return (
    <>
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2 id={id} className={cx(dark ? "display text-[36px] md:text-[52px]" : H2, "mt-5 max-w-[20ch]")}><Painted text={title} mark={mark} tone={tone} /></h2>
      {children && <p className={cx("mt-5 max-w-[40rem] text-[17px] leading-8", dark ? "text-cream/85" : "text-cream-muted")}>{children}</p>}
    </>
  );
}

const AVAIL: Record<Availability, { label: string; cls: string }> = {
  always: { label: "On every record", cls: "bg-olive text-cream" },
  "on-file": { label: "When the source has it", cls: "bg-sage text-olive-dark" },
  "not-yet": { label: "Not available", cls: "border border-black/15 text-cream-muted" },
};

function Ctas({ explore, sample, dark, center }: { explore: string; sample: string; dark?: boolean; center?: boolean }) {
  return (
    <div className={cx("flex flex-wrap gap-3", center && "justify-center")}>
      <a href={explore} className={cx("pill pill-lg", dark ? "pill-sage" : "pill-olive")}>Explore the Database<ArrowRight size={17} aria-hidden /></a>
      <a href={sample} className={cx("pill pill-lg", dark ? "pill-dark border border-white/25" : "pill-light")}>See Sample Data</a>
    </div>
  );
}

export function FunnelPage({ funnel: f, product: p, app, contactEmail }: { funnel: FunnelContent; product: ProductContent; app: string; contactEmail: string }) {
  const copy = copyFor(f.key);
  const signUp = `${app}/sign-up`;
  const mail = (subject: string) => `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`;
  const industries = INDUSTRY_MENU.map((k) => INDUSTRY_PAGES.find((x) => x.key === k)!);
  const roles = PROFESSIONAL_MENU.map((k) => PROFESSIONAL_PAGES.find((x) => x.key === k)!);
  const products = PRODUCT_PAGES.filter((x) => x.live && x.path !== copy.path);

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: p.crumb, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(f.faqs)} />

      {/* 1. Hero */}
      <section className="pb-16 pt-10 md:pb-24 md:pt-14">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-16")}>
          <div className="min-w-0">
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: p.crumb }]} />
            <Eyebrow className="mt-8">{p.category} · {p.crumb}</Eyebrow>
            <h1 className="display mt-5 max-w-[17ch] text-[40px] leading-[1.06] sm:text-[54px] lg:text-[62px]"><Painted text={copy.h1} mark={f.mark} /></h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-8 text-cream-muted">{copy.tagline}</p>
            <div className="mt-8"><Ctas explore={signUp} sample="#sample" /></div>
            <p className="mt-4 text-sm text-cream-muted">Searching and previewing are free. We&apos;re opening access in stages; sign-up shows whether registration is open.</p>
            <dl className="mt-10 grid max-w-[34rem] grid-cols-4 gap-4 border-t border-black/10 pt-6">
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
            <div className="relative z-10 -mt-6 ml-auto mr-4 max-w-[19rem] rounded-2xl border border-black/10 bg-black p-4 text-cream shadow-xl sm:-mt-10">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-sage"><Sparkles size={13} aria-hidden />Habibi</p>
              <p className="mt-1.5 text-sm leading-6">&ldquo;{f.habibi}&rdquo;</p>
              <p className="mt-2 text-xs text-cream/70">Habibi turns a sentence into filters. You still see and edit every one.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Customer problem */}
      <section aria-labelledby="problem-title" className={cx(SECTION, "border-t border-black/10")}>
        <div className={WRAP}>
          <Intro id="problem-title" eyebrow="The problem" title={f.problem.title} mark={f.problem.mark} />
          <ul className="mt-12 divide-y divide-black/10 border-y border-black/10">
            {f.problem.pairs.map(([pain, fix]) => (
              <li key={pain} className="grid gap-3 py-5 md:grid-cols-2 md:gap-10">
                <p className="flex gap-3 text-[16px] leading-7 text-cream-muted"><Minus size={18} aria-hidden className="mt-1 shrink-0" /><span><span className="sr-only">Without UAEGTM: </span>{pain}</span></p>
                <p className="flex gap-3 text-[16px] font-medium leading-7 text-black"><Check size={18} aria-hidden className="mt-1 shrink-0 text-olive" /><span><span className="sr-only">With UAEGTM: </span>{fix}</span></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. What you actually get */}
      <section id="fields" aria-labelledby="get-title" className={cx(SECTION, "bg-cream-deep")}>
        <div className={WRAP}>
          <Intro id="get-title" eyebrow="What you get" title={f.get.title} mark={f.get.mark} tone="sage">{f.get.intro}</Intro>
          <ul className="mt-8 flex flex-wrap gap-2 text-xs font-semibold" aria-label="Key">
            {(["always", "on-file", "not-yet"] as const).map((a) => <li key={a} className={cx("rounded-full px-2.5 py-1", AVAIL[a].cls)}>{AVAIL[a].label}</li>)}
          </ul>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {f.get.groups.map((g) => (
              <div key={g.name} className="rounded-2xl border border-black/10 bg-white p-6">
                <h3 className="text-lg font-semibold text-black">{g.name}</h3>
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
          <div className="mt-5 rounded-2xl border border-dashed border-black/20 p-6">
            <h3 className="text-[15px] font-semibold text-black">Not available yet</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {f.get.notYet.map((n) => <li key={n} className={cx("rounded-full px-3 py-1 text-sm", AVAIL["not-yet"].cls)}>{n}</li>)}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Who it's for */}
      <section aria-labelledby="who-title" className={cx(SECTION, "bg-olive text-cream")}>
        <div className={WRAP}>
          <Intro id="who-title" eyebrow="Who it's for" title={f.audiences.title} mark={f.audiences.mark} tone="sage" dark />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-2 lg:grid-cols-3">
            {f.audiences.items.map(([who, use]) => (
              <li key={who} className="bg-olive p-6">
                <h3 className="text-lg font-semibold">{who}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream/85">{use}</p>
              </li>
            ))}
          </ul>
          <div className="mt-10"><a href={signUp} className="pill pill-sage pill-lg">Build your first list<ArrowRight size={17} aria-hidden /></a></div>
        </div>
      </section>

      {/* 5. What can you find */}
      <section aria-labelledby="find-title" className={SECTION}>
        <div className={WRAP}>
          <Intro id="find-title" eyebrow="What you can find" title={f.find.title} mark={f.find.mark}>{f.find.intro}</Intro>
          {[["By industry", industries], ["By decision-maker", roles], ["By record type", products]].map(([label, pages]) => (
            <div key={label as string} className="mt-10">
              <h3 className="text-sm font-semibold text-black">{label as string}</h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {(pages as typeof industries).map((x) => (
                  <li key={x.path}>
                    <a href={x.path} className="group flex h-full items-center justify-between gap-3 rounded-xl border border-black/10 bg-white px-4 py-3.5 text-[15px] font-semibold text-black transition-colors hover:border-olive">
                      {x.label}<ArrowRight size={15} aria-hidden className="shrink-0 text-olive transition-transform group-hover:translate-x-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Search and filter */}
      <section id="search" aria-labelledby="demo-title" className={cx(SECTION, "border-t border-black/10 bg-cream-deep")}>
        <div className={WRAP}>
          <Intro id="demo-title" eyebrow="Search and filter" title={f.demo.title} mark={f.demo.mark}>Every filter below is in the product today. Include or exclude, combine as many as you like.</Intro>
          <div className="mt-12"><FunnelDemo steps={f.demo.steps} /></div>
          <ul className="mt-12 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {p.filters.items.map(([name, what]) => (
              <li key={name} className="flex gap-3">
                <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-sage text-olive"><Check size={13} strokeWidth={3} /></span>
                <span><span className="block text-[15px] font-semibold text-black">{name}</span><span className="block text-sm leading-6 text-cream-muted">{what}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 7. Data preview */}
      <section id="sample" aria-labelledby="sample-title" className={SECTION}>
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="min-w-0">
              <Intro id="sample-title" eyebrow="Sample data" title="Don't take our word for it. Look at the data." mark="Look at the data.">Fictional companies and people, laid out exactly like a search result. Contact details show as on file or not, and stay hidden until revealed.</Intro>
            </div>
            <DemoTag />
          </div>
          <div tabIndex={0} role="region" aria-label="Sample results table" className="relative mt-10 overflow-x-auto rounded-2xl border border-black/10 bg-white">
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
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <span className="inline-flex items-center gap-1.5 text-cream-muted"><Lock size={13} aria-hidden />Hidden until you reveal it with credits</span>
            <span className="italic text-cream-muted">Not on file: the source didn&apos;t have it</span>
            <a href={csvHref(f.preview.csv)} download={f.preview.csvName} className="pill pill-light ml-auto"><Download size={15} aria-hidden />Download sample CSV</a>
          </div>
        </div>
      </section>

      {/* 8. Use cases */}
      <section aria-labelledby="cases-title" className={cx(SECTION, "border-t border-black/10")}>
        <div className={WRAP}>
          <Intro id="cases-title" eyebrow="Use cases" title="Five briefs, five searches." mark="five searches." tone="sage">How different teams would use it. Illustrations of a workflow, not results we promise.</Intro>
          <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {f.scenarios.map((s) => (
              <li key={s.who} className="flex flex-col rounded-2xl border border-black/10 bg-white p-6">
                <h3 className="text-lg font-semibold text-black">{s.who}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{s.problem}</p>
                <p className="mt-4 rounded-lg bg-sage-faint px-3 py-2 text-sm font-semibold text-olive-dark"><span className="sr-only">Search: </span>{s.search}</p>
                <p className="mt-4 text-[15px] leading-6 text-cream-muted">{s.helps}</p>
                <p className="mt-auto pt-4 text-[15px] font-semibold leading-6 text-black">{s.outcome}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 9. How it works */}
      <section id="how" aria-labelledby="how-title" className={cx(SECTION, "bg-cream-deep")}>
        <div className={WRAP}>
          <Intro id="how-title" eyebrow="How it works" title="Search free. Pay when it's worth it." mark="Pay when it's worth it." />
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Search", "Type a market or let Habibi set filters from a sentence.", "Free"],
              ["Filter and preview", "Narrow until the list looks like your buyer. See every match and which channels are on file.", "Free"],
              ["Save to a list", "Keep the records worth working, shared with your workspace.", "Free"],
              ["Reveal or export", "Unlock contact details or export the fields you choose. You see the credit cost first.", "Credits"],
            ].map(([t, d, cost], i) => (
              <li key={t} className="rounded-2xl border border-black/10 bg-white p-6">
                <p className="flex items-center justify-between">
                  <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-olive text-sm font-bold text-cream">{i + 1}</span>
                  <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-semibold", cost === "Free" ? "bg-sage text-olive-dark" : "bg-black text-cream")}>{cost}</span>
                </p>
                <h3 className="mt-5 text-lg font-semibold text-black">{t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 10. Data quality */}
      <section aria-labelledby="quality-title" className={SECTION}>
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div>
            <Intro id="quality-title" eyebrow="Data quality" title="What we do to the data, and what we don't claim." mark="what we don't claim.">{"No accuracy percentages here. We'll publish numbers when we've measured them on live data."}</Intro>
          </div>
          <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {SHARED.quality.map(([t, d]) => (
              <li key={t}>
                <h3 className="flex items-start gap-2.5 text-[17px] font-semibold text-black"><span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-olive" />{t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 11. UAE coverage */}
      <section aria-labelledby="coverage-title" className={cx(SECTION, "bg-olive text-cream")}>
        <div className={WRAP}>
          <Intro id="coverage-title" eyebrow="UAE coverage" title="One market. Seven Emirates. Your choice." mark="Your choice." tone="sage" dark>Target one emirate, several, or all seven, and go down to the area where the record has one. Each emirate has its own page.</Intro>
          <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LOCATION_PAGES.map((l) => (
              <li key={l.path}>
                <a href={l.path} className="group flex h-full items-center justify-between gap-3 rounded-xl border border-white/20 px-5 py-4 text-[17px] font-semibold transition-colors hover:border-sage hover:bg-white/5">
                  {l.label}<ArrowRight size={16} aria-hidden className="text-sage transition-transform group-hover:translate-x-0.5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 12. Integrations and workflow */}
      <section aria-labelledby="flow-title" className={SECTION}>
        <div className={WRAP}>
          <Intro id="flow-title" eyebrow="Workflow" title="From search to your outreach tool." mark="your outreach tool." tone="sage">{"What exists today, what opens at launch and what's still in testing, labelled as such."}</Intro>
          <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {SHARED.delivery.map((d) => (
              <li key={d.name} className={cx("rounded-2xl border p-5", d.status === "later" ? "border-dashed border-black/20" : "border-black/10 bg-white")}>
                <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", d.status === "available" ? "bg-olive text-cream" : d.status === "launch" ? "bg-sage text-olive-dark" : "border border-black/15 text-cream-muted")}>
                  {d.status === "available" ? "In the product" : d.status === "launch" ? "Opens at launch" : "Not available yet"}
                </span>
                <h3 className="mt-4 text-[17px] font-semibold text-black">{d.name}</h3>
                <p className="mt-1.5 text-sm leading-6 text-cream-muted">{d.line}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-cream-muted">No CRM integrations yet. A CSV imports into HubSpot, Salesforce, Zoho, Pipedrive and most outreach tools.</p>
        </div>
      </section>

      {/* 13. Pricing */}
      <section id="pricing" aria-labelledby="pricing-title" className={cx(SECTION, "bg-cream-deep")}>
        <div className={WRAP}>
          <Intro id="pricing-title" eyebrow="Pricing" title="Buy the data you need. Leave subscriptions behind." mark="Leave subscriptions behind.">One-time credit packs, no monthly fee, no seats. Packs below are the planned launch prices; purchases open at launch.</Intro>
          <div className="mt-12 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <ul className="grid content-start items-start gap-4 sm:grid-cols-3">
              {PACKS.map((k) => (
                <li key={k.name} className={cx("relative rounded-2xl border bg-white p-6", "bestValue" in k && k.bestValue ? "border-olive" : "border-black/10")}>
                  {"bestValue" in k && k.bestValue && <span className="absolute -top-3 left-6 rounded-full bg-olive px-2.5 py-0.5 text-[11px] font-semibold text-cream">Best value</span>}
                  <h3 className="text-[15px] font-semibold text-black">{k.name}</h3>
                  <p className="mt-3"><span className="display text-[34px] text-black">AED {k.priceAed}</span></p>
                  <p className="text-sm font-semibold text-olive">{k.credits.toLocaleString("en-US")} credits</p>
                  <p className="mt-3 text-sm leading-6 text-cream-muted">{k.note}</p>
                </li>
              ))}
            </ul>
            <dl className="rounded-2xl border border-black/10 bg-white p-6">
              {SHARED.credits.map(([t, d]) => (
                <div key={t} className="border-t border-black/[0.07] py-3 first:border-0 first:pt-0">
                  <dt className="text-[15px] font-semibold text-black">{t}</dt>
                  <dd className="mt-1 text-sm leading-6 text-cream-muted">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 14. Why UAEGTM */}
      <section aria-labelledby="why-title" className={SECTION}>
        <div className={WRAP}>
          <Intro id="why-title" eyebrow="Why UAEGTM" title="Why teams use it instead of building lists by hand." mark="building lists by hand." />
          <div tabIndex={0} role="region" aria-label="Comparison table" className="relative mt-12 overflow-x-auto rounded-2xl border border-black/10">
            <table className="w-full min-w-[640px] text-left text-[15px]">
              <caption className="sr-only">UAEGTM compared with building lists by hand</caption>
              <thead className="border-b border-black/10 bg-cream/60 text-sm">
                <tr><th scope="col" className="px-5 py-3.5 font-semibold text-cream-muted">What matters</th><th scope="col" className="px-5 py-3.5 font-semibold text-olive">UAEGTM</th><th scope="col" className="px-5 py-3.5 font-semibold text-cream-muted">Building it by hand</th></tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] bg-white">
                {SHARED.compare.map(([what, us, them]) => (
                  <tr key={what}><th scope="row" className="px-5 py-4 font-semibold text-black">{what}</th><td className="px-5 py-4 text-black"><span className="inline-flex items-center gap-2"><Check size={15} aria-hidden className="text-olive" />{us}</span></td><td className="px-5 py-4 text-cream-muted">{them}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 15. FAQ */}
      <section aria-labelledby="faq-title" className={cx(SECTION, "border-t border-black/10")}>
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Questions buyers ask first</h2>
            <p className="mt-5 text-[15px] leading-7 text-cream-muted">Something else? <a className="font-semibold text-olive underline underline-offset-4" href={mail(`Question about the ${p.crumb}`)}>Email {contactEmail}</a></p>
          </div>
          <FaqList items={f.faqs} />
        </div>
      </section>

      {/* 16. Final CTA */}
      <section className="px-3 pb-6 md:px-6">
        <div className="mx-auto max-w-[1180px] rounded-[32px] bg-black px-6 py-16 text-center text-cream md:py-24">
          <h2 className="display mx-auto max-w-[18ch] text-[36px] md:text-[56px]"><Painted text={f.final.title} mark={f.final.mark} tone="cream" /></h2>
          <p className="mx-auto mt-5 max-w-[32rem] text-[17px] leading-8 text-cream/85">{f.final.line}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-sage pill-lg">Explore the Database<ArrowRight size={17} aria-hidden /></a>
            <a href={mail(`Sample request: ${p.crumb}`)} className="pill pill-dark pill-lg border border-white/25"><Mail size={16} aria-hidden />Request a Sample</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
