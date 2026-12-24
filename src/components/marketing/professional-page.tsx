// Professional landing page (C-119), built the same way as the industry pages (C-115 to C-118): centred hero
// with the role's own fictional people, where the role works (explorer with real People searches), why teams
// target them, broad-to-targeted demo, sample people rows, the homepage walkthrough, ten FAQs, related roles
// and the homepage closing section. Real filter names only, no counts, no prices.
import { ArrowRight, Check, Lock } from "lucide-react";
import { cx } from "@/components/ui";
import { Handles } from "@/components/search/handles";
import { copyFor } from "@/lib/marketing/inventory";
import { roleFaqs, roleNarrow, roleShots, roleTabs, singularOf } from "@/lib/marketing/professional-pages";
import { PROFESSIONAL_CONTENT, type ProfessionalContent } from "@/lib/marketing/professionals";
import { pageFor } from "@/lib/marketing/site-map";
import { AppShot } from "./app-shot";
import { HowItWorks } from "./how-it-works";
import { MarketExplorer, NarrowDemo } from "./industry-parts";
import { CentredHero } from "./industry-page";
import { breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, WRAP } from "./kit";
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

      {/* Why teams target them */}
      <section aria-labelledby="why-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Why teams target them</Eyebrow>
          <h2 id="why-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">Why your pitch should reach <Mark dark>{p.name}</Mark></h2>
          <ul className="mt-12 grid gap-4 md:grid-cols-3">
            {p.why.map(([t, l]) => (
              <li key={t} className="rounded-2xl border border-white/15 bg-white/[0.06] p-7">
                <h3 className="text-[20px] font-semibold">{t}</h3>
                <p className="mt-3 text-[15.5px] leading-7 text-cream/85">{l}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 flex flex-wrap items-center gap-2 text-[14px] text-cream/85">
            <span className="font-semibold text-cream">Titles we search:</span>
            {p.titles.map((t) => <span key={t} className="rounded-full bg-cream/15 px-3 py-1 font-medium text-cream">{t}</span>)}
          </p>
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
              <h2 id="sample-title" className={cx(H2, "mt-5")}>What a <Mark>person row</Mark> shows</h2>
              <p className="mt-4 text-[15.5px] text-cream-muted">{p.sample.caption}: the columns of the People search, with fictional people. Contact values stay hidden until revealed.</p>
            </div>
            <DemoTag />
          </div>
          <div tabIndex={0} role="region" aria-label="Sample people records" className="relative mt-8 overflow-x-auto rounded-[22px] border border-black/10 bg-white">
            <table className="w-full min-w-[760px] text-left">
              <caption className="sr-only">{p.sample.caption} (demonstration data)</caption>
              <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
                <tr>{["Name", "Job title", "Company", "Location", "Email", "Phone", "Handles"].map((h) => <th key={h} scope="col" className="h-11 px-4 text-[12px] font-semibold text-cream-muted">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13.5px]">
                {p.sample.rows.map(([n, t, co, ind, em, email, phone]) => (
                  <tr key={n}>
                    <td className="px-4 py-3.5 font-semibold text-black">{n}</td>
                    <td className="px-4 py-3.5">{t}</td>
                    <td className="px-4 py-3.5"><span className="block">{co}</span><span className="block text-[12px] text-cream-muted">{ind}</span></td>
                    <td className="px-4 py-3.5">{em}</td>
                    <td className="px-4 py-3.5"><Reveal on={email} what="email" /></td>
                    <td className="px-4 py-3.5"><Reveal on={phone} what="phone" /></td>
                    <td className="px-4 py-3.5"><Handles items={["linkedin"]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

function Reveal({ on, what }: { on: boolean; what: string }) {
  return on ? (
    <span className="inline-flex items-center gap-1 rounded-lg border border-olive/25 bg-sage-faint px-2.5 py-1 text-[12px] font-semibold text-olive-dark"><Lock size={11} aria-hidden />Reveal<span className="sr-only"> {what} (on file)</span></span>
  ) : (
    <span className="text-cream-muted">—<span className="sr-only">No {what} on file</span></span>
  );
}
