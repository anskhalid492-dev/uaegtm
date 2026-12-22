// Industry and professional landing pages (C-105, phases 2 and 3). Two templates sharing the site frame and
// parts: each page's copy comes from the content inventory (headline, SEO) plus its own content file
// (industries.ts / professionals.ts). Samples are fictional and labelled; contact values are never shown.
import { ArrowRight, Check } from "lucide-react";
import { cx } from "@/components/ui";
import type { IndustryContent } from "@/lib/marketing/industries";
import type { LocationContent } from "@/lib/marketing/locations";
import { copyFor } from "@/lib/marketing/inventory";
import { professionalFor, type ProfessionalContent } from "@/lib/marketing/professionals";
import { pageFor } from "@/lib/marketing/site-map";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, SampleCell, SearchWindow, WRAP, type Cell, type Faq } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
/** Lowercases ordinary words for mid-sentence use but keeps acronyms: "CEOs", "HR directors", "business owners". */
const inline = (name: string) => name.replace(/\b[A-Z][a-z]+\b/g, (w) => w.toLowerCase());

type Shared = { app: string; contactEmail: string };

function Hero({ k, crumb, eyebrow, mark, second, visual, signUp }: { k: string; crumb: string; eyebrow: string; mark: string; second: [string, string]; visual: Parameters<typeof SearchWindow>[0]; signUp: string }) {
  const copy = copyFor(k);
  return (
    <section className="pb-20 pt-10 md:pb-28 md:pt-14">
      <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-16")}>
        <div className="min-w-0">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: crumb }]} />
          <Eyebrow className="mt-8">{eyebrow}</Eyebrow>
          <h1 className="display mt-5 max-w-[16ch] text-[40px] leading-[1.06] sm:text-[54px] lg:text-[62px]"><Painted text={copy.h1} mark={mark} /></h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-8 text-cream-muted"><strong className="font-semibold text-black">{copy.tagline}</strong> {copy.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={signUp} className="pill pill-olive pill-lg">Explore the data<ArrowRight size={17} aria-hidden /></a>
            <a href={second[1]} className="pill pill-light pill-lg">{second[0]}</a>
          </div>
        </div>
        <SearchWindow {...visual} />
      </div>
    </section>
  );
}

function SampleTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: Cell[][] }) {
  return (
    <section aria-labelledby="sample-title" className="bg-cream-deep py-20 md:py-28">
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Sample preview</Eyebrow>
            <h2 id="sample-title" className="display mt-5 text-[30px] md:text-[40px]">What a search looks like</h2>
            <p className="mt-3 text-[15px] text-cream-muted">{caption}. Fictional companies and people; contact values are never shown here.</p>
          </div>
          <DemoTag />
        </div>
        <div tabIndex={0} role="region" aria-label="Sample results table" className="relative mt-8 overflow-x-auto rounded-2xl border border-black/10 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">{caption} (demonstration data)</caption>
            <thead className="border-b border-black/10 bg-cream/60 text-xs font-semibold uppercase tracking-[0.08em] text-cream-muted">
              <tr>{columns.map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {rows.map((r, i) => (
                <tr key={i}>{r.map((cell, j) => <td key={j} className={cx("px-4 py-3.5 align-middle", j === 0 ? "font-semibold text-black" : "text-cream-muted")}><SampleCell cell={cell} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function LinkCards({ id, eyebrow, title, items }: { id: string; eyebrow: string; title: string; items: { label: string; path: string; line: string }[] }) {
  return (
    <section aria-labelledby={id} className="border-t border-black/10 py-20 md:py-24">
      <div className={WRAP}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 id={id} className="display mt-5 text-[30px] md:text-[40px]">{title}</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {items.map((r) => (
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
  );
}

function Faqs({ title, items }: { title: string; items: Faq[] }) {
  return (
    <section aria-labelledby="faq-title" className="py-20 md:py-28">
      <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
        <div>
          <Eyebrow>FAQ</Eyebrow>
          <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[13ch]")}>{title}</h2>
        </div>
        <FaqList items={items} />
      </div>
    </section>
  );
}

function FinalCta({ final, cta, signUp }: { final: { title: string; mark: string; line: string }; cta: string; signUp: string }) {
  return (
    <section className="px-3 pb-6 md:px-6">
      <div className="mx-auto max-w-[1180px] rounded-[32px] bg-black px-6 py-16 text-center text-cream md:py-24">
        <h2 className="display mx-auto max-w-[18ch] text-[36px] md:text-[56px]"><Painted text={final.title} mark={final.mark} tone="cream" /></h2>
        <p className="mx-auto mt-5 max-w-[32rem] text-[17px] leading-8 text-cream/85">{final.line}</p>
        <div className="mt-8 flex justify-center">
          <a href={signUp} className="pill pill-sage pill-lg">{cta}<ArrowRight size={17} aria-hidden /></a>
        </div>
      </div>
    </section>
  );
}

/** A plain-words list of the filters that apply, and an honest line about coverage. */
function Honest() {
  return <p className="mt-6 max-w-[40rem] text-sm leading-6 text-cream-muted">What you see depends on what&rsquo;s on file. The preview is free, so you know exactly who matches before you spend a credit.</p>;
}

/** The filters that apply to any audience, in plain words, with the honest coverage line. */
function FiltersBlock({ subject, place }: { subject: string; place?: string }) {
  return (
    <section aria-labelledby="data-title" className="border-t border-black/10 py-20 md:py-24">
      <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
        <div>
          <Eyebrow>Data and filters</Eyebrow>
          <h2 id="data-title" className="display mt-5 max-w-[14ch] text-[30px] md:text-[40px]">How to narrow {subject} down</h2>
          <Honest />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {[
            ["Companies", ["Industry, included or excluded", place ? `Head office in ${place}` : "Head-office emirate", "Size band and exact headcount", "Founded year", "Channels on file, or missing"]],
            [place ? "People and local businesses" : "People", place ? [`Area within ${place}, where on file`, "Exact job titles, up to five", "Seniority and function", "Business category", "Rating, reviews and channels missing"] : ["Exact job titles, up to five", "Seniority and function", "Emirate or area", "Employer size", "Technologies the employer uses"]],
          ].map(([t, items]) => (
            <div key={t as string} className="rounded-2xl border border-black/10 bg-white p-6">
              <h3 className="font-semibold text-black">{t}</h3>
              <ul className="mt-3 space-y-2">
                {(items as string[]).map((x) => <li key={x} className="flex gap-2.5 text-[15px] text-cream-muted"><Check size={16} aria-hidden className="mt-1 shrink-0 text-olive" />{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Industry page

export function IndustryPage({ content: c, app, contactEmail }: Shared & { content: IndustryContent }) {
  const copy = copyFor(c.key);
  const signUp = `${app}/sign-up`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: c.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(c.faqs)} />
      <Hero
        k={c.key}
        crumb={c.name}
        eyebrow={`Industry · ${c.name}`}
        mark={c.mark}
        second={["See who to talk to", "#roles"]}
        signUp={signUp}
        visual={{ tab: "Companies", query: c.name, chips: [`Industry: ${c.name}`, `Emirate: ${c.sample.rows[0][2]}`], rows: c.sample.rows.slice(0, 3).map(([n, seg, em, size]) => [n, `${seg} · ${size} · ${em}`]) }}
      />

      {/* Overview + business categories */}
      <section aria-labelledby="overview-title" className="border-t border-black/10 py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow>Overview</Eyebrow>
            <h2 id="overview-title" className={cx(H2, "mt-5 max-w-[14ch]")}>{c.name} in the <Mark tone="sage">UAE</Mark></h2>
            {c.overview.map((para) => <p key={para.slice(0, 24)} className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">{para}</p>)}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-cream-muted">Business categories</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {c.segments.map(([name, line]) => (
                <li key={name} className="rounded-2xl border border-black/10 bg-white p-5">
                  <span className="block font-semibold text-black">{name}</span>
                  <span className="mt-1 block text-sm leading-6 text-cream-muted">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Relevant roles */}
      <section id="roles" aria-labelledby="roles-title" className="scroll-mt-20 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Who to talk to</Eyebrow>
          <h2 id="roles-title" className="display mt-5 max-w-[20ch] text-[36px] md:text-[52px]">The people who buy in <Mark tone="sage">{c.name.toLowerCase()}</Mark></h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-2 lg:grid-cols-4">
            {c.roles.map((k) => {
              const r = professionalFor(k);
              return (
                <li key={k} className="bg-olive">
                  <a href={pageFor(k).path} className="group flex h-full flex-col p-6 hover:bg-olive-dark">
                    <span className="text-lg font-semibold">{r.name}</span>
                    <span className="mt-2 flex-1 text-[15px] leading-6 text-cream/85">{r.owns[0]}. {r.owns[1]}.</span>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sage">{r.name} in the UAE<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Prospecting use cases */}
      <section aria-labelledby="uses-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Prospecting use cases</Eyebrow>
          <h2 id="uses-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Who sells into {c.name.toLowerCase()}, and <Mark>how</Mark></h2>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {c.uses.map(([who, how], i) => (
              <li key={who} className="rounded-2xl border border-black/10 bg-white p-6">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-olive text-sm font-bold text-cream">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold text-black">{who}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{how}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <FiltersBlock subject={c.name.toLowerCase()} />

      <SampleTable caption={c.sample.caption} columns={["Company", "Segment", "Emirate", "Size", "Channels on file"]} rows={c.sample.rows.map(([n, seg, em, size, chans]) => [n, seg, em, size, { channels: chans }])} />

      <LinkCards id="related-title" eyebrow="Related industries" title="Nearby markets" items={c.related.map((k) => ({ label: pageFor(k).label, path: pageFor(k).path, line: copyFor(k).tagline }))} />

      <Faqs title={`${c.name} questions`} items={c.faqs} />
      <FinalCta final={c.final} cta={copy.cta} signUp={signUp} />
    </SiteShell>
  );
}

// ------------------------------------------------------------------ Professional page

export function ProfessionalPage({ content: c, app, contactEmail }: Shared & { content: ProfessionalContent }) {
  const copy = copyFor(c.key);
  const signUp = `${app}/sign-up`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: c.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(c.faqs)} />
      <Hero
        k={c.key}
        crumb={c.name}
        eyebrow={`Decision-makers · ${c.name}`}
        mark={c.mark}
        second={["See the job titles", "#titles"]}
        signUp={signUp}
        visual={{ tab: "People", query: c.titles[0], chips: [`Titles: ${c.titles.slice(0, 2).join(", ")}`, `Seniority: ${c.seniority}`], rows: c.sample.rows.slice(0, 3).map(([n, t, co, , em]) => [`${n} · ${t}`, `${co} · ${em}`]) }}
      />

      {/* Who they are */}
      <section aria-labelledby="who-title" className="border-t border-black/10 py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow>Who they are</Eyebrow>
            <h2 id="who-title" className={cx(H2, "mt-5 max-w-[14ch]")}>{c.name} in UAE <Mark tone="sage">companies</Mark></h2>
            <p className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">{c.who}</p>
          </div>
          <div className="min-w-0 rounded-2xl border border-black/10 bg-white p-6">
            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-cream-muted">What they usually own</h3>
            <ul className="mt-4 space-y-3">
              {c.owns.map((o) => <li key={o} className="flex gap-3 text-[16px] text-black"><span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-sage text-olive"><Check size={13} strokeWidth={3} /></span>{o}</li>)}
            </ul>
          </div>
        </div>
      </section>

      {/* Why teams target them */}
      <section aria-labelledby="why-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Why sales and marketing teams target them</Eyebrow>
          <h2 id="why-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">Why <Mark tone="sage">{inline(c.name)}</Mark> are worth the effort</h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/15 md:grid-cols-3">
            {c.why.map(([t, d], i) => (
              <li key={t} className="bg-olive p-6">
                <span aria-hidden className="text-sm font-semibold text-sage">0{i + 1}</span>
                <h3 className="mt-3 text-lg font-semibold">{t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream/85">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Job titles and filters */}
      <section id="titles" aria-labelledby="titles-title" className="scroll-mt-20 py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow>Job-title and company filters</Eyebrow>
            <h2 id="titles-title" className={cx(H2, "mt-5 max-w-[16ch]")}>The titles this search <Mark>runs</Mark></h2>
            <p className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">Each title is matched exactly, word for word, and you can swap in your own (up to five at once).</p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Job titles">
              {c.titles.map((t) => <li key={t} className="rounded-full bg-olive px-3.5 py-1.5 text-sm font-semibold text-cream">{t}</li>)}
            </ul>
            <Honest />
          </div>
          <div className="min-w-0 rounded-2xl border border-black/10 bg-white p-6">
            <h3 className="font-semibold text-black">Narrow it further</h3>
            <ul className="mt-3 space-y-2.5">
              {[`Seniority (${c.seniority.toLowerCase()} and 10 other levels)`, "Function (20 functions)", "Industry, typed exactly", "Emirate or area", "Employer size band and headcount", "Technologies the employer uses", "Work email, direct phone or LinkedIn on file"].map((x) => (
                <li key={x} className="flex gap-2.5 text-[15px] text-cream-muted"><Check size={16} aria-hidden className="mt-1 shrink-0 text-olive" />{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <LinkCards id="segments-title" eyebrow="Business segments" title={`Where teams look for ${inline(c.name)}`} items={c.segments.slice(0, 3).map((k) => ({ label: pageFor(k).label, path: pageFor(k).path, line: copyFor(k).tagline }))} />

      <SampleTable caption={c.sample.caption} columns={["Name", "Job title", "Company", "Industry", "Emirate", "Email", "Phone"]} rows={c.sample.rows.map(([n, t, co, ind, em, mail, phone]) => [n, t, co, ind, em, mail ? { mask: "Email" } : "Not on file", phone ? { mask: "Phone" } : "Not on file"])} />

      <LinkCards id="related-title" eyebrow="Related roles" title="Other decision-makers" items={c.related.map((k) => ({ label: pageFor(k).label, path: pageFor(k).path, line: copyFor(k).tagline }))} />

      <Faqs title={`Questions about ${inline(c.name)}`} items={c.faqs} />
      <FinalCta final={c.final} cta={copy.cta} signUp={signUp} />
    </SiteShell>
  );
}


// ------------------------------------------------------------------ Location page

export function LocationPage({ content: c, app, contactEmail }: Shared & { content: LocationContent }) {
  const copy = copyFor(c.key);
  const signUp = `${app}/sign-up`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: c.name, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(c.faqs)} />
      <Hero
        k={c.key}
        crumb={c.name}
        eyebrow={`Location · ${c.name}`}
        mark={c.mark}
        second={["See the business areas", "#areas"]}
        signUp={signUp}
        visual={{ tab: "All of UAEGTM", query: c.name, chips: [`Emirate: ${c.name}`, `Area: ${c.sample.rows[0][2]}`], rows: c.sample.rows.slice(0, 3).map(([n, sector, area, size]) => [n, `${sector} · ${size} · ${area}`]) }}
      />

      {/* Overview + business areas */}
      <section id="areas" aria-labelledby="overview-title" className="scroll-mt-20 border-t border-black/10 py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow>Overview</Eyebrow>
            <h2 id="overview-title" className={cx(H2, "mt-5 max-w-[14ch]")}>Doing business in <Mark tone="sage">{c.name}</Mark></h2>
            {c.overview.map((para) => <p key={para.slice(0, 24)} className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream-muted">{para}</p>)}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-cream-muted">Business areas</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {c.areas.map(([name, line]) => (
                <li key={name} className="rounded-2xl border border-black/10 bg-white p-5">
                  <span className="block font-semibold text-black">{name}</span>
                  <span className="mt-1 block text-sm leading-6 text-cream-muted">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Leading sectors */}
      <section aria-labelledby="sectors-title" className="bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Leading sectors</Eyebrow>
          <h2 id="sectors-title" className="display mt-5 max-w-[20ch] text-[36px] md:text-[52px]">What <Mark tone="sage">{c.name}</Mark> does for business</h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-2 lg:grid-cols-4">
            {c.sectors.map((k) => (
              <li key={k} className="bg-olive">
                <a href={pageFor(k).path} className="group flex h-full flex-col p-6 hover:bg-olive-dark">
                  <span className="text-lg font-semibold">{pageFor(k).label}</span>
                  <span className="mt-2 flex-1 text-[15px] leading-6 text-cream/85">{copyFor(k).tagline}</span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sage">{pageFor(k).label} in the UAE<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Prospecting use cases */}
      <section aria-labelledby="uses-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Prospecting use cases</Eyebrow>
          <h2 id="uses-title" className={cx(H2, "mt-5 max-w-[18ch]")}>How teams work <Mark>{c.name}</Mark></h2>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {c.uses.map(([who, how], i) => (
              <li key={who} className="rounded-2xl border border-black/10 bg-white p-6">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-olive text-sm font-bold text-cream">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold text-black">{who}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cream-muted">{how}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <FiltersBlock subject={c.name} place={c.name} />

      <SampleTable caption={c.sample.caption} columns={["Business", "Sector", "Area", "Size", "Channels on file"]} rows={c.sample.rows.map(([n, sector, area, size, chans]) => [n, sector, area, size, { channels: chans }])} />

      <LinkCards id="related-title" eyebrow="Nearby emirates" title="Cover the neighbours too" items={c.related.map((k) => ({ label: pageFor(k).label, path: pageFor(k).path, line: copyFor(k).tagline }))} />

      <Faqs title={`${c.name} questions`} items={c.faqs} />
      <FinalCta final={c.final} cta={copy.cta} signUp={signUp} />
    </SiteShell>
  );
}
