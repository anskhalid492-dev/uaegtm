// Industry landing page (C-115). Content: inventory (headline, SEO), industries.ts (market, segments, roles,
// use cases, sample, FAQs) and industry-pages.ts (hero layout, searches per segment, scenario filters).
// Real filter names only, fictional labelled records, no counts, no prices. The final call to action is the
// homepage's own closing section (founder, 2026-12-23).
import { ArrowRight, ArrowUpRight, Building2, Lock, Store, UsersRound } from "lucide-react";
import { cx } from "@/components/ui";
import { Handles } from "@/components/search/handles";
import { INDUSTRY_CONTENT, type IndustryContent } from "@/lib/marketing/industries";
import { findHref, industryExtra, industryFaqs, industryShots, SEARCH_NAME } from "@/lib/marketing/industry-pages";
import { copyFor } from "@/lib/marketing/inventory";
import { professionalFor } from "@/lib/marketing/professionals";
import { pageFor } from "@/lib/marketing/site-map";
import { AppShot } from "./app-shot";
import { HowItWorks } from "./how-it-works";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, Painted, WRAP } from "./kit";
import { MarketExplorer, NarrowDemo } from "./industry-parts";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const KIND_ICON = { companies: Building2, people: UsersRound, local: Store } as const;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 18);

export function IndustryPage({ content: c, app, contactEmail }: { content: IndustryContent; app: string; contactEmail: string }) {
  const copy = copyFor(c.key);
  const x = industryExtra(c.key);
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}`;
  const name = lower(c.name);
  const lead = x.scenarios[0];
  const faqs = industryFaqs(c, contactEmail, c.roles.map((k) => professionalFor(k)));
  const narrowRows: [string, string][] =
    lead.kind === "people"
      ? c.sample.rows.map(([company, , em], i) => [["Adel H.", "Huda R.", "Karim T.", "Leena J."][i % 4], `${professionalFor(c.roles[i % c.roles.length]).titles[0]} · ${company} · ${em}`])
      : c.sample.rows.map(([n, seg, em, size]) => [n, lead.kind === "local" ? `${seg} · ${em}` : `${seg} · ${size} employees · ${em}`]);

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Industries", url: `${SITE}/industries` }, { name: c.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(faqs)} />

      <CentredHero copyKey={c.key} parent={{ label: "Industries", href: "/industries" }} name={c.name} mark={c.mark} signUp={signUp}>
        <AppShot initial={x.opens} shots={industryShots(c)} />
      </CentredHero>

      {/* Market context + how the market splits */}
      <section id="market" aria-labelledby="market-title" className="scroll-mt-24 border-t border-black/10 py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Eyebrow>The market</Eyebrow>
              <h2 id="market-title" className={cx(H2, "mt-5 max-w-[15ch]")}>How UAE {name} <Mark>splits up</Mark></h2>
            </div>
            <div className="space-y-4 text-[17px] leading-8 text-cream-muted lg:pt-12">{c.overview.map((p) => <p key={p.slice(0, 20)}>{p}</p>)}</div>
          </div>
          <div className="mt-12">
            <MarketExplorer label={`Parts of UAE ${name}`} tabs={c.segments.map(([n, line], i) => ({ name: n, line: `${line}.`, kind: x.find[i][0], search: SEARCH_NAME[x.find[i][0]], filters: [`Keywords: ${x.find[i][1]}`], cta: `Search ${SEARCH_NAME[x.find[i][0]].toLowerCase()} for “${x.find[i][1]}”`, href: findHref(app, x.find[i]) }))} />
          </div>
        </div>
      </section>

      {/* Who decides: thin-line rows (C-125) */}
      <section id="roles" aria-labelledby="roles-title" className="scroll-mt-24 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Who decides</Eyebrow>
          <h2 id="roles-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">The people who sign off in <Mark dark>{name}</Mark></h2>
          <ul className="mt-12 border-t border-white/20">
            {c.roles.map((k) => {
              const r = professionalFor(k);
              return (
                <li key={k} className="border-b border-white/20">
                  <a href={pageFor(k).path} className="group grid items-center gap-2 py-6 transition-colors hover:bg-white/[0.04] md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.1fr)_minmax(0,1fr)_auto] md:gap-8 md:px-2">
                    <span className="text-[20px] font-semibold">{r.name}</span>
                    <span className="text-[15.5px] leading-7 text-cream/85">{r.owns[0]}.</span>
                    <span className="flex flex-wrap gap-y-1 text-[13.5px] font-medium text-cream/80">{r.titles.slice(0, 3).map((t, i) => <span key={t} className={cx(i > 0 && "border-l border-white/25 pl-3", "pr-3")}>{t}</span>)}</span>
                    <ArrowUpRight size={20} aria-hidden className="hidden text-sage transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 md:block" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Commercial scenarios */}
      <section aria-labelledby="who-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Who&apos;s searching</Eyebrow>
          <h2 id="who-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Three teams that sell into {name}, <Mark>and their filters</Mark></h2>
          <ul className="mt-12 divide-y divide-black/10 border-y border-black/10">
            {c.uses.map(([who, want], i) => {
              const s = x.scenarios[i];
              const Icon = KIND_ICON[s.kind];
              return (
                <li key={who} className="grid gap-4 py-7 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.3fr)] md:gap-8">
                  <h3 className="text-[19px] font-semibold text-black">{who}</h3>
                  <p className="text-[15.5px] leading-7 text-cream-muted">{want}</p>
                  <p className="flex flex-wrap content-start gap-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-olive px-3 py-1 text-[12.5px] font-semibold text-cream"><Icon size={13} aria-hidden />{SEARCH_NAME[s.kind]}</span>
                    {s.filters.map((f) => <span key={f} className="rounded-full bg-sage px-3 py-1 text-[12.5px] font-semibold text-olive-dark">{f}</span>)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Broad to targeted */}
      <section id="search" aria-labelledby="narrow-title" className="scroll-mt-24 bg-black py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Search it yourself</Eyebrow>
          <h2 id="narrow-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">From every {name} firm to <Mark dark>the right few</Mark></h2>
          <p className="mt-5 max-w-[36rem] text-[16px] leading-7 text-cream/80">Each step is a real filter in the app. Click through to see how the list tightens.</p>
          <div className="mt-12"><NarrowDemo search={lead.kind} filters={lead.filters} rows={narrowRows} /></div>
        </div>
      </section>

      {/* Sample records */}
      <section id="sample" aria-labelledby="sample-title" className="scroll-mt-24 py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Sample records</Eyebrow>
              <h2 id="sample-title" className={cx(H2, "mt-5")}>What a <Mark>company row</Mark> shows</h2>
              <p className="mt-4 text-[15.5px] text-cream-muted">{c.sample.caption}: the columns of the Companies search, with fictional firms. Contact values stay hidden until revealed.</p>
            </div>
            <DemoTag />
          </div>
          <div tabIndex={0} role="region" aria-label="Sample company records" className="relative mt-8 overflow-x-auto rounded-[22px] border border-black/10 bg-white">
            <table className="w-full min-w-[760px] text-left">
              <caption className="sr-only">{c.sample.caption} (demonstration data)</caption>
              <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
                <tr>{["Company", "Industry", "Employees", "Headquarters", "Phone", "Handles"].map((h) => <th key={h} scope="col" className="h-11 px-4 text-[12px] font-semibold text-cream-muted">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13.5px]">
                {c.sample.rows.map(([n, seg, em, size, [web, phone, li]]) => (
                  <tr key={n}>
                    <td className="px-4 py-3.5"><span className="block font-semibold text-black">{n}</span><span className="block text-[12px] text-cream-muted">{web[1] ? `${slug(n)}.example` : "No website on file"}</span></td>
                    <td className="px-4 py-3.5">{seg}</td>
                    <td className="px-4 py-3.5">{size}</td>
                    <td className="px-4 py-3.5">{em}</td>
                    <td className="px-4 py-3.5">{phone[1] ? <span className="inline-flex items-center gap-1 rounded-lg border border-olive/25 bg-sage-faint px-2.5 py-1 text-[12px] font-semibold text-olive-dark"><Lock size={11} aria-hidden />Reveal<span className="sr-only"> phone (on file)</span></span> : <span className="text-cream-muted">—<span className="sr-only">No phone on file</span></span>}</td>
                    <td className="px-4 py-3.5"><Handles items={[...(web[1] ? (["website"] as const) : []), ...(li[1] ? (["linkedin"] as const) : [])]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* How it works: the homepage walkthrough, with this industry's heading (C-118) */}
      <HowItWorks href={(p) => `${app}${p}`} signUp={signUp} home={false} title={<>How UAEGTM works for <Mark>{name}</Mark></>} />

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>FAQs about the UAE <Mark>{c.name.replace(/\b\w/g, (l) => l.toUpperCase())} Database</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={mail} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={faqs} />
        </div>
      </section>

      {/* Related industries (C-118) */}
      <section aria-labelledby="related-title" className="bg-white pb-40 pt-20 md:pt-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Related industries</Eyebrow>
              <h2 id="related-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Markets that sit next to <Mark>{name}</Mark></h2>
            </div>
            <a href={copyFor("industries").path} className="pill pill-light pill-lg">All industries<ArrowRight size={17} aria-hidden /></a>
          </div>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {c.related.map((k) => {
              const r = INDUSTRY_CONTENT.find((i) => i.key === k)!;
              return (
                <li key={k} className="flex flex-col rounded-[26px] border border-black/10 bg-cream p-7">
                  <h3 className="display text-[30px] text-black">{r.name}</h3>
                  <p className="mt-3 flex-1 text-[15.5px] leading-7 text-cream-muted">{copyFor(k).tagline}</p>
                  <ul aria-label={`Parts of ${r.name.toLowerCase()}`} className="mt-5 flex flex-wrap gap-1.5">
                    {r.segments.slice(0, 3).map(([seg]) => <li key={seg} className="rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-black">{seg}</li>)}
                  </ul>
                  <a href={pageFor(k).path} className="pill pill-olive mt-7 self-start">Explore {r.name.toLowerCase()}<ArrowRight size={16} aria-hidden /></a>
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

/** One centred hero on industry and professional pages (C-117, C-119): headline and buttons above the full-width app screenshot. */
export function CentredHero({ copyKey, parent, name, mark, signUp, children }: { copyKey: string; parent: { label: string; href: string }; name: string; mark: string; signUp: string; children: React.ReactNode }) {
  const copy = copyFor(copyKey);
  return (
    <section className="pb-20 pt-10 md:pb-28 md:pt-14">
      <div className={WRAP}>
        <Breadcrumbs items={[{ label: "Home", href: "/" }, parent, { label: name }]} />
        <div className="mx-auto max-w-[52rem] text-center">
          <Eyebrow className="mt-8">{name}</Eyebrow>
          <h1 className="display mx-auto mt-5 max-w-[18ch] text-[40px] leading-[1.04] sm:text-[54px] lg:text-[68px]"><Painted text={copy.h1} mark={mark} /></h1>
          <p className="mx-auto mt-6 max-w-[40rem] text-[18px] leading-8 text-cream-muted"><strong className="font-semibold text-black">{copy.tagline}</strong> {copy.body}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href="#search" className="pill pill-light pill-lg">See a sample search</a>
          </div>
        </div>
        <div className="mt-14">{children}</div>
      </div>
    </section>
  );
}
