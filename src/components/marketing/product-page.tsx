// Core product landing page (C-105): one template, ten sections, each page's own content from
// src/lib/marketing/products.ts and its headline/SEO copy from the content inventory. Sample rows are fictional
// and labelled; contact values are never shown. Buttons open sign-up (the free preview is the sample).
import { ArrowRight, Check, SlidersHorizontal } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import type { ProductContent } from "@/lib/marketing/products";
import { PRODUCT_PAGES } from "@/lib/marketing/site-map";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, SampleCell, SearchWindow, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";

export function ProductPage({ content: c, app, contactEmail }: { content: ProductContent; app: string; contactEmail: string }) {
  const copy = copyFor(c.key);
  const signUp = `${app}/sign-up`;
  const path = copy.path;
  const related = c.related.map((k) => {
    const page = PRODUCT_PAGES.find((p) => p.path === copyFor(k).path)!;
    return { ...page, line: copyFor(k).tagline };
  });

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: c.crumb, url: `${SITE}${path}` }])} />
      <JsonLd data={faqLd(c.faqs)} />

      {/* 1. Hero */}
      <section className="pb-20 pt-10 md:pb-28 md:pt-14">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-16")}>
          <div className="min-w-0">
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: c.crumb }]} />
            <Eyebrow className="mt-8">{c.category}</Eyebrow>
            <h1 className="display mt-5 max-w-[15ch] text-[42px] leading-[1.06] sm:text-[56px] lg:text-[66px]"><Painted text={copy.h1} mark={c.mark} /></h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-8 text-cream-muted">
              <strong className="font-semibold text-black">{copy.tagline}</strong> {copy.body}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={signUp} className="pill pill-olive pill-lg">Explore the data<ArrowRight size={17} aria-hidden /></a>
              <a href="#how" className="pill pill-light pill-lg">See how it works</a>
            </div>
          </div>
          <SearchWindow {...c.visual} />
        </div>
      </section>

      {/* 2. What can you discover? */}
      <section id="discover" aria-labelledby="discover-title" className="border-t border-black/10 py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>What you can discover</Eyebrow>
          <h2 id="discover-title" className={cx(H2, "mt-5 max-w-[20ch]")}><Painted text={c.discover.title} mark={c.discover.mark} tone="sage" /></h2>
          <p className="mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted">{c.discover.intro}</p>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {c.discover.groups.map((g) => (
              <div key={g.name} className="rounded-2xl border border-black/10 bg-white p-6">
                <h3 className="text-lg font-semibold text-black">{g.name}</h3>
                <dl className="mt-4 space-y-4">
                  {g.fields.map(([k, v]) => (
                    <div key={k} className="border-t border-black/[0.07] pt-4 first:border-0 first:pt-0">
                      <dt className="text-sm font-semibold text-olive">{k}</dt>
                      <dd className="mt-1 text-[15px] leading-6 text-cream-muted">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Who uses it */}
      <section aria-labelledby="users-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Who uses it</Eyebrow>
          <h2 id="users-title" className="display mt-5 max-w-[20ch] text-[36px] md:text-[52px]"><Painted text={c.users.title} mark={c.users.mark} tone="sage" /></h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-2 lg:grid-cols-4">
            {c.users.items.map((u, i) => (
              <li key={u.who} className="bg-olive p-6">
                <span aria-hidden className="text-sm font-semibold text-sage">0{i + 1}</span>
                <h3 className="mt-3 text-lg font-semibold">{u.who}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream/85">{u.why}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. Search and filtering */}
      <section aria-labelledby="filters-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow>Search and filtering</Eyebrow>
            <h2 id="filters-title" className={cx(H2, "mt-5 max-w-[16ch]")}><Painted text={c.filters.title} mark={c.filters.mark} /></h2>
            <p className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">{c.filters.intro}</p>
          </div>
          <div className="min-w-0 rounded-2xl border border-black/10 bg-white p-2 shadow-[0_24px_48px_-32px_rgb(48_52_45/0.45)]">
            <p className="flex items-center gap-2 px-4 pb-2 pt-3 text-sm font-semibold text-black"><SlidersHorizontal size={15} aria-hidden className="text-olive" />Filters</p>
            <ul className="divide-y divide-black/[0.07]">
              {c.filters.items.map(([name, what]) => (
                <li key={name} className="flex gap-4 px-4 py-3.5">
                  <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-sage text-olive"><Check size={13} strokeWidth={3} /></span>
                  <span>
                    <span className="block text-[15px] font-semibold text-black">{name}</span>
                    <span className="block text-sm leading-6 text-cream-muted">{what}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 5. Sample preview */}
      <section aria-labelledby="sample-title" className="bg-cream-deep py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Sample preview</Eyebrow>
              <h2 id="sample-title" className="display mt-5 text-[30px] md:text-[40px]">What a search looks like</h2>
              <p className="mt-3 text-[15px] text-cream-muted">{c.sample.caption}. Fictional businesses and people; contact values are never shown here.</p>
            </div>
            <DemoTag />
          </div>
          <div tabIndex={0} role="region" aria-label="Sample results table" className="relative mt-8 overflow-x-auto rounded-2xl border border-black/10 bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">{c.sample.caption} (demonstration data)</caption>
              <thead className="border-b border-black/10 bg-cream/60 text-xs font-semibold uppercase tracking-[0.08em] text-cream-muted">
                <tr>{c.sample.columns.map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {c.sample.rows.map((r, i) => (
                  <tr key={i}>{r.map((cell, j) => <td key={j} className={cx("px-4 py-3.5 align-middle", j === 0 ? "font-semibold text-black" : "text-cream-muted")}><SampleCell cell={cell} /></td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. How it works */}
      <section id="how" aria-labelledby="how-title" className="scroll-mt-20 py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>How it works</Eyebrow>
          <h2 id="how-title" className={cx(H2, "mt-5 max-w-[18ch]")}>From a blank search to <Mark>your list</Mark></h2>
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Choose your audience", `Start with ${c.audience}. Type it, or let Habibi set it from a sentence.`],
              ["Apply filters", "Narrow with the filters above, including or excluding, until the list looks like your buyer."],
              ["Preview your results", "See every match free, with which channels are on file. Save the good ones to a list."],
              ["Unlock your list", "Reveal contacts or export the records and fields you choose. The credit cost shows before you confirm."],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-black/10 bg-white p-6">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-olive text-sm font-bold text-cream">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold text-black">{t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 7. Why UAEGTM */}
      <section aria-labelledby="why-title" className="border-t border-black/10 py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div>
            <Eyebrow>Why UAEGTM</Eyebrow>
            <h2 id="why-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Built for the <Mark tone="sage">seven emirates.</Mark></h2>
          </div>
          <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {WHY.map(([t, d]) => (
              <li key={t}>
                <h3 className="flex items-center gap-2.5 text-lg font-semibold text-black"><span aria-hidden className="size-2 rounded-full bg-olive" />{t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 8. Related products */}
      <section aria-labelledby="related-title" className="bg-cream-deep py-20 md:py-24">
        <div className={WRAP}>
          <h2 id="related-title" className="display text-[30px] md:text-[40px]">Related on UAEGTM</h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {related.map((r) => (
              <li key={r.path}>
                <a href={r.path} className="group flex h-full flex-col rounded-2xl border border-black/10 bg-white p-6 transition-colors hover:border-olive">
                  <span className="text-lg font-semibold text-black">{r.label}</span>
                  <span className="mt-2 flex-1 text-[15px] leading-6 text-cream-muted">{r.line}</span>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-olive">Explore<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 9. FAQs */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Questions about {c.crumb.replace(/^UAE /, "the ")}</h2>
          </div>
          <FaqList items={c.faqs} />
        </div>
      </section>

      {/* 10. Final CTA */}
      <section className="px-3 pb-6 md:px-6">
        <div className="mx-auto max-w-[1180px] rounded-[32px] bg-black px-6 py-16 text-center text-cream md:py-24">
          <h2 className="display mx-auto max-w-[18ch] text-[36px] md:text-[56px]"><Painted text={c.final.title} mark={c.final.mark} tone="cream" /></h2>
          <p className="mx-auto mt-5 max-w-[32rem] text-[17px] leading-8 text-cream/85">{c.final.line}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-sage pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

const WHY: [string, string][] = [
  ["UAE-focused", "Emirate and area filters on every search, not a country checkbox in a global tool."],
  ["Flexible audience selection", "Mix industry, size, role, area and channels, and include or exclude any of them."],
  ["One-time credit packs", "Buy credits once, from AED 99. They're spent only when you reveal or export."],
  ["Sample-first", "Search and preview every result before you spend anything."],
  ["No subscription", "No monthly fee and no per-seat pricing."],
];
