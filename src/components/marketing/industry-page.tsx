// Industry landing page (C-115). Content: inventory (headline, SEO), industries.ts (market, segments, roles,
// use cases, sample, FAQs) and industry-pages.ts (hero layout, searches per segment, scenario filters).
// Real filter names only, fictional labelled records, no counts, no prices. The final call to action is the
// homepage's own closing section (founder, 2026-12-23).
import { ArrowRight, ArrowUpRight, Building2, Lock, Store, UsersRound } from "lucide-react";
import { cx } from "@/components/ui";
import { Handles } from "@/components/search/handles";
import type { IndustryContent } from "@/lib/marketing/industries";
import { findHref, industryExtra, industryShots, SEARCH_NAME, type Look } from "@/lib/marketing/industry-pages";
import { copyFor } from "@/lib/marketing/inventory";
import { professionalFor } from "@/lib/marketing/professionals";
import { pageFor } from "@/lib/marketing/site-map";
import { AppShot } from "./app-shot";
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
  const narrowRows: [string, string][] =
    lead.kind === "people"
      ? c.sample.rows.map(([company, , em], i) => [["Adel H.", "Huda R.", "Karim T.", "Leena J."][i % 4], `${professionalFor(c.roles[i % c.roles.length]).titles[0]} · ${company} · ${em}`])
      : c.sample.rows.map(([n, seg, em, size]) => [n, lead.kind === "local" ? `${seg} · ${em}` : `${seg} · ${size} employees · ${em}`]);

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Industries", url: `${SITE}/industries` }, { name: c.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(c.faqs)} />

      <Hero c={c} look={x.look} signUp={signUp}>
        <AppShot initial={x.opens} shots={industryShots(c)} />
      </Hero>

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
            <MarketExplorer label={`Parts of UAE ${name}`} tabs={c.segments.map(([n, line], i) => ({ name: n, line, kind: x.find[i][0], search: SEARCH_NAME[x.find[i][0]], q: x.find[i][1], href: findHref(app, x.find[i]) }))} />
          </div>
        </div>
      </section>

      {/* Who decides */}
      <section id="roles" aria-labelledby="roles-title" className="scroll-mt-24 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Who decides</Eyebrow>
          <h2 id="roles-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">The people who sign off in <Mark dark>{name}</Mark></h2>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.roles.map((k) => {
              const r = professionalFor(k);
              return (
                <li key={k}>
                  <a href={pageFor(k).path} className="group flex h-full flex-col rounded-2xl border border-white/15 bg-white/[0.06] p-6 transition-colors hover:bg-white/[0.12]">
                    <span className="flex items-center justify-between text-lg font-semibold">{r.name}<ArrowUpRight size={18} aria-hidden className="text-sage transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
                    <span className="mt-2 flex-1 text-[15px] leading-6 text-cream/85">{r.owns[0]}.</span>
                    <span className="mt-5 flex flex-wrap gap-1.5">{r.titles.slice(0, 2).map((t) => <span key={t} className="rounded-full bg-cream/15 px-2.5 py-1 text-[12px] font-medium text-cream">{t}</span>)}</span>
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

      {/* How it works, what's on file, what it costs */}
      <section aria-labelledby="how-title" className="bg-cream-deep py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>How it works</Eyebrow>
          <h2 id="how-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Look first. <Mark>Pay later</Mark>, and only for what you keep.</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-4">
            {[
              ["Search", `Filter ${name} companies, people and local businesses by emirate, size, role and more.`],
              ["Preview", "Open records and check the fit. Searching and previewing cost nothing."],
              ["Reveal or export", "Credits unlock emails, phones or a CSV. The cost shows before you confirm."],
              ["Save and share", "Keep records in lists your workspace can see and work through."],
            ].map(([t, l], i) => (
              <li key={t} className="rounded-2xl bg-white p-6">
                <span aria-hidden className="text-[13px] font-bold text-olive">Step {i + 1}</span>
                <h3 className="mt-2 text-[19px] font-semibold text-black">{t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{l}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-black/10 p-6">
              <h3 className="text-[17px] font-semibold text-black">What&apos;s on file is what we show</h3>
              <p className="mt-2 text-[15px] leading-7 text-cream-muted">A record shows which details we hold: website, phone, email, handles. Missing details show as a dash and are never charged. An email status from a source is shown as that source&apos;s claim, not our own check.</p>
            </div>
            <div className="rounded-2xl border border-black/10 p-6">
              <h3 className="text-[17px] font-semibold text-black">Credits, not subscriptions</h3>
              <p className="mt-2 text-[15px] leading-7 text-cream-muted">Credits come in one-time packs with no renewals. A detail your workspace has already unlocked is never charged again, whoever asks for it.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[12ch]")}>{c.name} <Mark>questions</Mark></h2>
          </div>
          <FaqList items={c.faqs} />
        </div>
      </section>

      {/* Related industries */}
      <section aria-labelledby="related-title" className="pb-40">
        <div className={WRAP}>
          <h2 id="related-title" className="text-[13px] font-semibold text-cream-muted">Related industries</h2>
          <ul className="mt-4 grid border-t border-black/15 md:grid-cols-3 md:gap-x-10">
            {c.related.map((k) => (
              <li key={k} className="border-b border-black/15">
                <a href={pageFor(k).path} className="group flex items-start justify-between gap-4 py-6">
                  <span><span className="display block text-[26px] text-black group-hover:text-olive">{pageFor(k).label}</span><span className="mt-1 block text-[14px] leading-6 text-cream-muted">{copyFor(k).tagline}</span></span>
                  <ArrowUpRight size={18} aria-hidden className="mt-2 shrink-0 text-olive" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <HomeClosing signUp={signUp} mail={mail} />
    </SiteShell>
  );
}

/** Three compositions (C-115), so neighbouring industry pages don't read as one template. */
function Hero({ c, look, signUp, children }: { c: IndustryContent; look: Look; signUp: string; children: React.ReactNode }) {
  const copy = copyFor(c.key);
  const crumbs = <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Industries", href: "/industries" }, { label: c.name }]} />;
  const text = (centered: boolean) => (
    <div className={cx("min-w-0", centered && "mx-auto max-w-[52rem] text-center")}>
      <Eyebrow className="mt-8">{c.name}</Eyebrow>
      <h1 className={cx("display mt-5 text-[40px] leading-[1.04] sm:text-[54px]", centered ? "mx-auto max-w-[18ch] lg:text-[68px]" : "max-w-[15ch] lg:text-[60px]")}><Painted text={copy.h1} mark={c.mark} /></h1>
      <p className={cx("mt-6 text-[18px] leading-8 text-cream-muted", centered ? "mx-auto max-w-[40rem]" : "max-w-[32rem]")}><strong className="font-semibold text-black">{copy.tagline}</strong> {copy.body}</p>
      <div className={cx("mt-8 flex flex-wrap gap-3", centered && "justify-center")}>
        <a href={signUp} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
        <a href="#search" className="pill pill-light pill-lg">See a sample search</a>
      </div>
    </div>
  );
  if (look === "stacked")
    return (
      <section className="pb-20 pt-10 md:pb-28 md:pt-14">
        <div className={WRAP}>
          {crumbs}
          {text(true)}
          <div className="mt-14">{children}</div>
        </div>
      </section>
    );
  return (
    <section className="overflow-hidden pb-20 pt-10 md:pb-28 md:pt-14">
      <div className={WRAP}>
        {crumbs}
        <div className={cx("grid gap-12 lg:items-center lg:gap-14", look === "split" ? "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]" : "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]")}>
          <div className={cx(look === "offset" && "lg:order-2")}>{text(false)}</div>
          <div className={cx("min-w-0", look === "offset" && "lg:order-1")}>{children}</div>
        </div>
      </div>
    </section>
  );
}
