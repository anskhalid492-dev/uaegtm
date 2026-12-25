// Emirate landing pages (C-105, product pages' theme C-137): the industry and product pages' layout. Centred hero
// over the app screenshot with this emirate's fictional records, the business areas as an explorer of real
// searches, leading sectors, who prospects here, the step demo, sample records, the homepage walkthrough, FAQs,
// neighbouring emirates and the homepage closing section. Content: locations.ts + location-pages.ts.
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { industryFor } from "@/lib/marketing/industries";
import { emirateHref, locationDemo, locationFaqs, locationShots } from "@/lib/marketing/location-pages";
import { locationFor, type LocationContent } from "@/lib/marketing/locations";
import { pageFor } from "@/lib/marketing/site-map";
import { AppShot } from "./app-shot";
import { HowItWorks } from "./how-it-works";
import { CentredHero } from "./industry-page";
import { MarketExplorer, NarrowDemo } from "./industry-parts";
import { breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, SampleCell, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";

export function LocationPage({ content: c, app, contactEmail }: { content: LocationContent; app: string; contactEmail: string }) {
  const copy = copyFor(c.key);
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}`;
  const demo = locationDemo(c);
  const faqs = locationFaqs(c, contactEmail);
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Locations", url: `${SITE}/uae` }, { name: c.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(faqs)} />

      <CentredHero copyKey={c.key} parent={{ label: "Locations", href: "/uae" }} name={c.name} mark={c.mark} signUp={signUp}>
        <AppShot initial="local" shots={locationShots(c)} />
      </CentredHero>

      {/* The emirate + its business areas, each a real search */}
      <section id="areas" aria-labelledby="areas-title" className="scroll-mt-24 border-t border-black/10 py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Eyebrow>The market</Eyebrow>
              <h2 id="areas-title" className={cx(H2, "mt-5 max-w-[15ch]")}>Doing business in <Mark>{c.name}</Mark></h2>
            </div>
            <div className="space-y-4 text-[17px] leading-8 text-cream-muted lg:pt-12">{c.overview.map((p) => <p key={p.slice(0, 20)}>{p}</p>)}</div>
          </div>
          <div className="mt-12">
            <MarketExplorer
              label={`Business areas in ${c.name}`}
              tabs={c.areas.map(([name, line]) => ({ name, line: `${line}.`, kind: "local", search: "Local businesses", filters: [`Emirate: ${c.name}`, `Area: ${name}`], cta: `Search local businesses in ${c.name}`, href: emirateHref(app, "local", c.code) }))}
            />
          </div>
        </div>
      </section>

      {/* Leading sectors: thin-line rows to the industry pages */}
      <section id="sectors" aria-labelledby="sectors-title" className="scroll-mt-24 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Leading sectors</Eyebrow>
          <h2 id="sectors-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">What <Mark dark>{c.name}</Mark> does for business</h2>
          <ul className="mt-12 border-t border-white/20">
            {c.sectors.map((k) => {
              const ind = industryFor(k);
              return (
                <li key={k} className="border-b border-white/20">
                  <a href={pageFor(k).path} className="group grid items-center gap-2 py-6 transition-colors hover:bg-white/[0.04] md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] md:gap-8 md:px-2">
                    <span className="text-[20px] font-semibold">{ind.name}</span>
                    <span className="text-[15.5px] leading-7 text-cream/85">{copyFor(k).tagline}</span>
                    <span className="flex flex-wrap gap-y-1 text-[13.5px] font-medium text-cream/80">{ind.segments.slice(0, 3).map(([s], i) => <span key={s} className={cx(i > 0 && "border-l border-white/25 pl-3", "pr-3")}>{s}</span>)}</span>
                    <ArrowUpRight size={20} aria-hidden className="hidden text-sage transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 md:block" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Who prospects here */}
      <section aria-labelledby="who-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Who&apos;s searching</Eyebrow>
          <h2 id="who-title" className={cx(H2, "mt-5 max-w-[18ch]")}>How teams work <Mark>{c.name}</Mark></h2>
          <ul className="mt-12 divide-y divide-black/10 border-y border-black/10">
            {c.uses.map(([who, how]) => (
              <li key={who} className="grid gap-3 py-7 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] md:gap-8">
                <h3 className="text-[19px] font-semibold text-black">{who}</h3>
                <p className="text-[15.5px] leading-7 text-cream-muted">{how}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Broad to targeted */}
      <section id="search" aria-labelledby="narrow-title" className="scroll-mt-24 bg-black py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Search it yourself</Eyebrow>
          <h2 id="narrow-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">From all of {c.name} to <Mark dark>one street&apos;s worth</Mark></h2>
          <p className="mt-5 max-w-[36rem] text-[16px] leading-7 text-cream/80">Each step is a real filter in the app. Click through to see how the list tightens.</p>
          <div className="mt-12"><NarrowDemo search="local" filters={demo.filters} rows={demo.rows} /></div>
        </div>
      </section>

      {/* Sample records */}
      <section id="sample" aria-labelledby="sample-title" className="scroll-mt-24 py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Sample records</Eyebrow>
              <h2 id="sample-title" className={cx(H2, "mt-5")}>What a <Mark>{c.name} row</Mark> shows</h2>
              <p className="mt-4 text-[15.5px] text-cream-muted">{c.sample.caption}, with fictional businesses. Contact values stay hidden until revealed.</p>
            </div>
            <DemoTag />
          </div>
          <div tabIndex={0} role="region" aria-label={`Sample ${c.name} records`} className="relative mt-8 overflow-x-auto rounded-[22px] border border-black/10 bg-white">
            <table className="w-full min-w-[760px] text-left">
              <caption className="sr-only">{c.sample.caption} (demonstration data)</caption>
              <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
                <tr>{["Business", "Sector", "Area", "Employees", "Channels on file"].map((h) => <th key={h} scope="col" className="h-11 px-4 text-[12px] font-semibold text-cream-muted">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13.5px]">
                {c.sample.rows.map(([n, sector, area, size, chans]) => (
                  <tr key={n}>
                    <td className="px-4 py-3.5 font-semibold text-black">{n}</td>
                    <td className="px-4 py-3.5">{sector}</td>
                    <td className="px-4 py-3.5">{area}</td>
                    <td className="px-4 py-3.5">{size}</td>
                    <td className="px-4 py-3.5"><SampleCell cell={{ channels: chans }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <HowItWorks href={(p) => `${app}${p}`} signUp={signUp} home={false} title={<>How UAEGTM works in <Mark>{c.name}</Mark></>} />

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>FAQs about the <Mark>{c.name} Business Database</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={mail} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={faqs} />
        </div>
      </section>

      {/* Neighbouring emirates */}
      <section aria-labelledby="related-title" className="bg-white pb-40 pt-20 md:pt-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Nearby emirates</Eyebrow>
              <h2 id="related-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Cover <Mark>the neighbours</Mark> too</h2>
            </div>
            <a href={copyFor("locations").path} className="pill pill-light pill-lg">All locations<ArrowRight size={17} aria-hidden /></a>
          </div>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {c.related.map((k) => {
              const r = locationFor(k);
              return (
                <li key={k} className="flex flex-col rounded-[26px] border border-black/10 bg-cream p-7">
                  <h3 className="display text-[30px] text-black">{r.name}</h3>
                  <p className="mt-3 flex-1 text-[15.5px] leading-7 text-cream-muted">{copyFor(k).tagline}</p>
                  <ul aria-label={`Business areas in ${r.name}`} className="mt-5 flex flex-wrap gap-1.5">
                    {r.areas.slice(0, 3).map(([a]) => <li key={a} className="rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-black">{a}</li>)}
                  </ul>
                  <a href={pageFor(k).path} className="pill pill-olive mt-7 self-start">Explore {r.name}<ArrowRight size={16} aria-hidden /></a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <HomeClosing signUp={signUp} mail={mail} />
    </SiteShell>
  );
}
