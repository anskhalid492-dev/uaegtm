// Professional landing page (C-119), built the same way as the industry pages (C-115 to C-118): centred hero
// with the role's own fictional people, where the role works (explorer with real People searches), why teams
// target them, broad-to-targeted demo, sample people rows, the homepage walkthrough, ten FAQs, related roles
// and the homepage closing section. Real filter names only, no counts, no prices.
import { ArrowRight, Check } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { roleFaqs, roleNarrow, roleSampleCsv, roleShots, roleTabs, singularOf } from "@/lib/marketing/professional-pages";
import { PROFESSIONAL_CONTENT, type ProfessionalContent } from "@/lib/marketing/professionals";
import { pageFor } from "@/lib/marketing/site-map";
import { AppShot } from "./app-shot";
import { HowItWorks } from "./how-it-works";
import { MarketExplorer, NarrowDemo } from "./industry-parts";
import { CentredHero } from "./industry-page";
import { breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, WRAP } from "./kit";
import { SampleSheet } from "./sample-sheet";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";

export function ProfessionalPage({ content: p, app, contactEmail }: { content: ProfessionalContent; app: string; contactEmail: string }) {
  const copy = copyFor(p.key);
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}`;
  const faqs = roleFaqs(p, contactEmail);
  const one = singularOf(p);

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Professionals", url: `${SITE}/professionals` }, { name: p.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(faqs)} />

      <CentredHero copyKey={p.key} parent={{ label: "Professionals", href: "/professionals" }} name={p.name} mark={p.mark} signUp={signUp}>
        <AppShot initial="people" shots={roleShots(p)} />
      </CentredHero>

      {/* The role and where it works */}
      <section id="role" aria-labelledby="role-title" className="scroll-mt-24 border-t border-black/10 py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Eyebrow>The role</Eyebrow>
              <h2 id="role-title" className={cx(H2, "mt-5 max-w-[15ch]")}>What UAE {p.name} <Mark>actually own</Mark></h2>
            </div>
            <div className="lg:pt-12">
              <p className="text-[17px] leading-8 text-cream-muted">{p.who}</p>
              <ul className="mt-6 space-y-2.5">
                {p.owns.map((o) => (
                  <li key={o} className="flex items-start gap-3 text-[16px] font-medium text-black">
                    <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-olive text-cream"><Check size={13} strokeWidth={3} /></span>{o}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-14">
            <p className="mb-5 text-[13px] font-semibold text-cream-muted">Where teams look for {p.name}</p>
            <MarketExplorer label={`Industries where teams target ${p.name}`} tabs={roleTabs(app, p)} />
          </div>
        </div>
      </section>

      {/* Why teams target them: thin-line rows (C-125) */}
      <section aria-labelledby="why-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16")}>
          <div>
            <Eyebrow dark>Why teams target them</Eyebrow>
            <h2 id="why-title" className="display mt-5 max-w-[14ch] text-[36px] md:text-[52px]">Why your pitch should reach <Mark dark>{p.name}</Mark></h2>
            <div className="mt-10 border-t border-white/20 pt-5">
              <p className="text-[13px] font-semibold text-cream/70">Titles we search</p>
              <ul className="mt-3 flex flex-wrap items-center gap-y-2 text-[15px] font-medium text-cream">
                {p.titles.map((t, i) => <li key={t} className={cx(i > 0 && "border-l border-white/25 pl-3", "pr-3")}>{t}</li>)}
              </ul>
            </div>
          </div>
          <ul className="border-t border-white/20">
            {p.why.map(([t, l]) => (
              <li key={t} className="grid gap-2 border-b border-white/20 py-7 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-8">
                <h3 className="text-[20px] font-semibold leading-snug">{t}</h3>
                <p className="text-[16px] leading-7 text-cream/85">{l}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Broad to targeted */}
      <section id="search" aria-labelledby="narrow-title" className="scroll-mt-24 bg-black py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Search it yourself</Eyebrow>
          <h2 id="narrow-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">From every {p.titles[0]} to <Mark dark>the right few</Mark></h2>
          <p className="mt-5 max-w-[36rem] text-[16px] leading-7 text-cream/80">Each step is a real filter in the app. Click through to see how the list tightens.</p>
          <div className="mt-12"><NarrowDemo search="people" filters={roleNarrow(p)} rows={p.sample.rows.map(([n, t, co, , em]) => [n, `${t} · ${co} · ${em}`])} /></div>
        </div>
      </section>

      {/* Sample records */}
      <section id="sample" aria-labelledby="sample-title" className="scroll-mt-24 py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Sample records</Eyebrow>
              <h2 id="sample-title" className={cx(H2, "mt-5")}>A sample list of <Mark>UAE {p.name}</Mark></h2>
              <p className="mt-4 max-w-[44rem] text-[15.5px] text-cream-muted">{p.sample.caption}: eight fictional people in the People search&apos;s columns. Emails, phones and profiles are masked here; in the app they stay hidden until you reveal them, and details a record doesn&apos;t have show as not on file.</p>
            </div>
            <DemoTag />
          </div>
          <div className="mt-8"><SampleSheet name={`uaegtm-sample-${p.key}.csv`} csv={roleSampleCsv(p)} /></div>
        </div>
      </section>

      <HowItWorks href={(path) => `${app}${path}`} signUp={signUp} home={false} title={<>How UAEGTM works for finding <Mark>{p.name}</Mark></>} />

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>FAQs about the UAE <Mark>{one} Database</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={mail} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={faqs} />
        </div>
      </section>

      {/* Related roles */}
      <section aria-labelledby="related-title" className="bg-white pb-40 pt-20 md:pt-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Related roles</Eyebrow>
              <h2 id="related-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Roles that sit next to <Mark>{p.name}</Mark></h2>
            </div>
            <a href={copyFor("professionals").path} className="pill pill-light pill-lg">All professionals<ArrowRight size={17} aria-hidden /></a>
          </div>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {p.related.map((k) => {
              const r = PROFESSIONAL_CONTENT.find((x) => x.key === k)!;
              return (
                <li key={k} className="flex flex-col rounded-[26px] border border-black/10 bg-cream p-7">
                  <h3 className="display text-[30px] text-black">{r.name}</h3>
                  <p className="mt-3 flex-1 text-[15.5px] leading-7 text-cream-muted">{copyFor(k).tagline}</p>
                  <ul aria-label={`Titles searched for ${r.name}`} className="mt-5 flex flex-wrap gap-1.5">
                    {r.titles.slice(0, 3).map((t) => <li key={t} className="rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-black">{t}</li>)}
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
