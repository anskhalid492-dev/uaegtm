// Opportunity Finder marketing page (C-120, /opportunity-finder). Explains the real Opportunity Finder
// (/app/opportunities): local businesses searched by what is and isn't on file. Fictional businesses only, no
// contact values, no counts, no scores, no prices. Content: opportunity.ts; copy (H1, SEO): the inventory.
import { ArrowRight, Check, CircleHelp, ListPlus, Lock, Mail, Minus, Phone, SlidersHorizontal } from "lucide-react";
import { HandleMark } from "@/components/search/handles";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { LOCATION_CONTENT } from "@/lib/marketing/locations";
import { AUDIENCES, CHANNEL_LABEL, DEMO, domainOf, FAQS, matches, SCENARIOS, STEPS, TYPES, typeFilters, typeHref, WHY, type Channel } from "@/lib/marketing/opportunity";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { EmirateExplorer } from "./opportunity-parts";
import { OpportunityDemo, OpportunityWindow } from "./opportunity-demo";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const SHORT: Record<string, string> = { "AE-DU": "DXB", "AE-AZ": "AUH", "AE-SH": "SHJ", "AE-AJ": "AJM", "AE-RK": "RAK", "AE-FU": "FUJ", "AE-UQ": "UAQ" };
const MATRIX: Channel[] = ["website", "email", "phone", "whatsapp", "instagram", "facebook", "tiktok"];
/** A channel's mark: brand marks for web and social, plain icons for email and phone. */
const ChannelIcon = ({ c, size = 16 }: { c: Channel; size?: number }) =>
  c === "email" ? <Mail size={size} aria-hidden /> : c === "phone" ? <Phone size={size} aria-hidden /> : <HandleMark k={c as "website"} size={size} />;
/** One channel in a listing: filled when it is on file, dashed when it isn't. */
const Slot = ({ c, on }: { c: Channel; on: boolean }) => (
  <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold", on ? "bg-olive text-cream" : "border border-dashed border-black/35 bg-white text-black/70")}>
    {on ? <Check size={11} strokeWidth={3} aria-hidden /> : <Minus size={11} aria-hidden />}{on ? CHANNEL_LABEL[c] : `No ${CHANNEL_LABEL[c].toLowerCase()}`}
  </span>
);
const TONE = ["bg-olive text-cream", "bg-white", "bg-sage", "bg-cream-deep", "bg-black text-cream", "bg-white"];
const Recipe = ({ items, dark }: { items: string[]; dark?: boolean }) => (
  <ul className="flex flex-wrap gap-1.5">
    {items.map((f) => <li key={f} className={cx("rounded-full px-2.5 py-1 text-[12px] font-semibold", dark ? "bg-white/12 text-cream" : "bg-white text-olive-dark ring-1 ring-black/[0.06]")}>{f}</li>)}
  </ul>
);

export function OpportunityPage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const copy = copyFor("opportunity");
  const open = `${app}/app/opportunities`;
  const sample = TYPES[0];
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Opportunity Finder", url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(FAQS)} />

      {/* 1. Hero: the product pages' layout (C-113), centred above the app's own screen */}
      <section className="relative pt-10 md:pt-14">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-white md:h-56" />
        <div className={cx(WRAP, "relative text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Opportunity Finder" }]} /></div>
          <h1 className="display mx-auto mt-6 max-w-[22ch] text-balance text-[38px] leading-[1.05] sm:text-[48px] lg:text-[56px]"><Painted text={copy.h1} mark="Start the conversation." /></h1>
          <p className="mx-auto mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={open} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href="#how" className="pill pill-light pill-lg">See how it works</a>
          </div>
          <div className="hero-rise mx-auto mt-12 max-w-[1140px] text-left md:mt-14"><OpportunityWindow type={sample} /></div>
        </div>
      </section>

      {/* 2. Problem recognition: four sellers, each with the listing they look for */}
      <section aria-labelledby="problem-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16")}>
          <div className="lg:self-center">
            <Eyebrow>Why gaps matter</Eyebrow>
            <h2 id="problem-title" className={cx(H2, "mt-5 max-w-[16ch]")}>Your next prospect might not be <Mark>the business with the biggest website.</Mark></h2>
            <p className="mt-6 max-w-[30rem] text-[17px] leading-8 text-cream-muted">Plenty of UAE businesses have listings with gaps: no website recorded, no business email, a phone number and nothing else. A gap isn&apos;t a promise that they want what you sell. It is a sensible place to start looking, and a better first line than a generic pitch.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {SCENARIOS.map((sc) => (
              <li key={sc.who} className="flex flex-col rounded-[24px] bg-cream p-6">
                <h3 className="text-[19px] font-semibold text-black">{sc.who}</h3>
                <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]">
                  <p className="text-[12px] font-semibold text-cream-muted">The listing they look for</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {sc.has.map((c) => <Slot key={c} c={c} on />)}
                    {sc.not.map((c) => <Slot key={c} c={c} on={false} />)}
                  </div>
                </div>
                <p className="mt-4 text-[15px] leading-7 text-cream-muted">{sc.what}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. Six opportunity types */}
      <section aria-labelledby="types-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Six ways to start</Eyebrow>
          <h2 id="types-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Pick the gap <Mark>you sell into.</Mark></h2>
          <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {TYPES.map((t, i) => {
              const dark = TONE[i].includes("text-cream");
              return (
                <li key={t.key} className={cx("flex flex-col rounded-[26px] border border-black/10 p-7", TONE[i])}>
                  <p className={cx("text-[12.5px] font-semibold", dark ? "text-sage" : "text-olive")}>{i === 5 ? "Build your own" : `Opportunity ${i + 1}`}</p>
                  <h3 className="display mt-2 text-[28px] leading-tight">{t.name}</h3>
                  <p className={cx("mt-3 text-[15.5px] leading-7", dark ? "text-cream/85" : "text-cream-muted")}>{t.line}</p>
                  <div className="mt-5"><Recipe items={typeFilters(t)} dark={dark} /></div>
                  <p className={cx("mt-5 flex-1 text-[13.5px] leading-6", dark ? "text-cream/80" : "text-cream-muted")}><span className={cx("font-semibold", dark ? "text-cream" : "text-black")}>Useful for:</span> {t.for.join(", ")}.{t.note ? ` ${t.note}` : ""}</p>
                  <a href={typeHref(app, t)} className={cx("pill mt-6 self-start text-sm", dark ? "pill-sage" : "pill-olive")}>Open this search<ArrowRight size={15} aria-hidden /></a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 4. Interactive demonstration */}
      <section id="demo" aria-labelledby="demo-title" className="scroll-mt-24 bg-black py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>Try it here</Eyebrow>
          <h2 id="demo-title" className="display mt-5 max-w-[20ch] text-[36px] md:text-[52px]">Don&apos;t just browse businesses. Know <Mark dark>why they&apos;re on your list.</Mark></h2>
          <div className="mt-12"><OpportunityDemo app={app} /></div>
        </div>
      </section>

      {/* 5. Who it's for: one feature card and four, each with the search it starts from */}
      <section aria-labelledby="who-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Who it&apos;s for</Eyebrow>
          <h2 id="who-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Five kinds of seller, <Mark>five starting points.</Mark></h2>
          <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {AUDIENCES.map(([who, line, key], i) => {
              const t = TYPES.find((x) => x.key === key)!;
              const lead = i === 0;
              return (
                <li key={who} className={cx("flex flex-col rounded-[26px] p-7", lead ? "bg-olive text-cream md:col-span-2 lg:col-span-1 lg:row-span-2 lg:p-9" : "border border-black/10 bg-white")}>
                  <p className={cx("text-[12.5px] font-semibold", lead ? "text-sage" : "text-olive")}>Starts from: {t.name}</p>
                  <h3 className={cx("mt-2 font-semibold", lead ? "display text-[30px] leading-tight lg:text-[36px]" : "text-[20px] leading-snug text-black")}>{who}</h3>
                  <p className={cx("mt-3 text-[15px] leading-7", lead ? "text-cream/85 lg:text-[16.5px] lg:leading-8" : "text-cream-muted")}>{line}</p>
                  <div className={cx("mt-6 rounded-2xl p-3", lead ? "bg-white/[0.08] ring-1 ring-white/15 lg:mt-auto" : "bg-cream")}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold", lead ? "bg-cream text-olive" : "bg-olive text-cream")}><SlidersHorizontal size={11} aria-hidden />Filters</span>
                      {typeFilters(t).map((f) => <span key={f} className={cx("rounded-full px-2.5 py-1 text-[12px] font-semibold", lead ? "bg-white/12 text-cream" : "bg-white text-olive-dark ring-1 ring-black/[0.06]")}>{f}</span>)}
                    </div>
                  </div>
                  <a href={typeHref(app, t)} className={cx("pill mt-5 self-start text-sm", lead ? "pill-sage" : "pill-light")}>Start here<ArrowRight size={15} aria-hidden /></a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 6. How it works: a sequence, each step with the screen it happens on */}
      <section id="how" aria-labelledby="how-title" className="scroll-mt-24 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>How it works</Eyebrow>
          <h2 id="how-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">Four steps from a gap <Mark dark>to a prospect list.</Mark></h2>
          <ol className="mt-14 grid gap-10 md:grid-cols-2 md:gap-x-8 lg:grid-cols-4 lg:gap-6">
            {STEPS.map(([t, l], i) => (
              <li key={t} className="flex flex-col">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cream text-[15px] font-bold text-olive">{i + 1}</span>
                  {i < STEPS.length - 1 && <span aria-hidden className="hidden h-px flex-1 bg-white/25 lg:block" />}
                </div>
                <h3 className="mt-5 text-[20px] font-semibold">{t}</h3>
                <p className="mt-2 text-[15px] leading-7 text-cream/85">{l}</p>
                <div aria-hidden className="mt-6 flex min-h-[8.5rem] flex-col justify-center gap-2 rounded-2xl bg-cream p-4 text-black lg:mt-auto">
                  {i === 0 && TYPES.slice(0, 3).map((x, j) => (
                    <span key={x.key} className={cx("rounded-full px-3 py-1.5 text-[12.5px] font-semibold", j === 0 ? "bg-olive text-cream" : "bg-white text-black ring-1 ring-black/[0.08]")}>{x.name}</span>
                  ))}
                  {i === 1 && (
                    <>
                      <span className="flex flex-wrap gap-1.5">{["Sharjah", "Dubai", "Ajman"].map((e, j) => <span key={e} className={cx("rounded-full px-2.5 py-1 text-[12px] font-semibold", j === 0 ? "bg-olive text-cream" : "bg-white ring-1 ring-black/[0.08]")}>{e}</span>)}</span>
                      <span className="flex flex-wrap gap-1.5"><span className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">Area: Al Nahda</span><span className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">Keywords: salon</span></span>
                    </>
                  )}
                  {i === 2 && (
                    <span className="rounded-xl bg-white p-3 ring-1 ring-black/[0.06]">
                      <span className="block text-[13.5px] font-semibold">{DEMO[0].name}</span>
                      <span className="block text-[12px] text-cream-muted">{DEMO[0].category} · {DEMO[0].area}, {DEMO[0].emirate}</span>
                      <span className="mt-2 flex flex-wrap gap-1">{DEMO[0].on.map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-md border border-olive/25 px-1.5 py-0.5 text-[10.5px] font-semibold text-olive-dark"><Lock size={9} />{CHANNEL_LABEL[c]}</span>)}</span>
                    </span>
                  )}
                  {i === 3 && (
                    <span className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-black/[0.06]">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-sage text-olive"><ListPlus size={17} /></span>
                      <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold">Sharjah salons</span><span className="block text-[12px] text-cream-muted">Shared with your workspace</span></span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-olive px-2 py-0.5 text-[11px] font-semibold text-cream"><Check size={10} strokeWidth={3} />Saved</span>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-10 border-t border-white/15 pt-6 text-[14px] text-cream/80">Opportunity Finder lists businesses. It doesn&apos;t contact anyone for you, and a match isn&apos;t a confirmed sales opportunity.</p>
        </div>
      </section>

      {/* 7. What makes a match: one fictional record, taken apart */}
      <section aria-labelledby="match-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16")}>
          <div className="lg:order-2">
            <Eyebrow>What makes a match</Eyebrow>
            <h2 id="match-title" className={cx(H2, "mt-5 max-w-[16ch]")}>No hidden scores. <Mark>Just the filters you chose.</Mark></h2>
            <p className="mt-5 max-w-[34rem] text-[16.5px] leading-8 text-cream-muted">One fictional business from the &ldquo;No website listed&rdquo; search. &ldquo;Not on file&rdquo; means not listed in the record we hold, not that the business doesn&apos;t have it.</p>
            {[
              ["What the record tells you", ["Which channels are on file", "Its category, area and emirate", "Which of your filters it fits"], true],
              ["What it can't tell you", ["Whether they want a website", "Whether they have one we haven't seen", "Who decides"], false],
            ].map(([title, items, yes]) => (
              <div key={title as string} className="mt-8">
                <h3 className="text-[16px] font-semibold text-black">{title as string}</h3>
                <ul className="mt-3 space-y-2.5">
                  {(items as string[]).map((x) => (
                    <li key={x} className="flex items-center gap-2.5 text-[15px] text-black">
                      <span aria-hidden className={cx("flex size-6 shrink-0 items-center justify-center rounded-full", yes ? "bg-olive text-cream" : "bg-white text-olive ring-1 ring-olive/30")}>{yes ? <Check size={13} strokeWidth={3} /> : <CircleHelp size={13} />}</span>{x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {(() => {
            const b = DEMO[0];
            const all: Channel[] = ["website", "email", "phone", "whatsapp", "instagram", "facebook"];
            return (
              <div className="overflow-hidden rounded-[26px] border border-black/10 bg-white shadow-[0_40px_90px_-45px_rgb(48_52_45/0.55)]">
                <div className="flex items-start justify-between gap-3 border-b border-black/[0.08] px-6 py-5">
                  <div>
                    <p className="text-[18px] font-bold text-black">{b.name}</p>
                    <p className="text-[13.5px] text-cream-muted">{b.category} · {b.area}, {b.emirate}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-black/10 px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-b border-black/[0.08] bg-[#FBF8F2] px-6 py-3 text-[12.5px]">
                  <span className="font-semibold text-cream-muted">Search:</span>
                  {typeFilters(sample).map((f) => <span key={f} className="rounded-full bg-sage px-2.5 py-1 font-semibold text-olive-dark">{f}</span>)}
                </div>
                <ul className="divide-y divide-black/[0.06]">
                  {all.map((c) => {
                    const on = b.on.includes(c);
                    const why = sample.not.includes(c) || sample.has.includes(c);
                    return (
                      <li key={c} className={cx("px-6 py-3.5", why && "bg-sage/60")}>
                        <div className="flex items-center gap-3">
                          <span className={cx("flex size-8 items-center justify-center rounded-lg", on ? "bg-cream text-olive" : "bg-white text-black/45 ring-1 ring-black/[0.08]")}><ChannelIcon c={c} /></span>
                          <span className="flex-1 text-[15px] font-semibold text-black">{CHANNEL_LABEL[c]}</span>
                          {on
                            ? <span className="inline-flex items-center gap-1 rounded-full bg-olive px-2.5 py-1 text-[12px] font-semibold text-cream"><Lock size={10} aria-hidden />On file, hidden</span>
                            : <span className="rounded-full border border-dashed border-black/35 px-2.5 py-1 text-[12px] font-semibold text-black/70">Not on file</span>}
                        </div>
                        {why && <p className="mt-2 pl-11 text-[13px] font-medium text-olive-dark">This is why it&apos;s in the search: the search asks for no {CHANNEL_LABEL[c].toLowerCase()} on file.</p>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 8. Geography: pick an emirate, open any search there */}
      <section aria-labelledby="geo-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Seven emirates</Eyebrow>
              <h2 id="geo-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Find opportunities across <Mark>all seven Emirates.</Mark></h2>
            </div>
            <p className="max-w-[26rem] text-[15.5px] leading-7 text-cream-muted">Pick an emirate, then open any opportunity search there. Narrow to areas inside it in the app.</p>
          </div>
          <div className="mt-12">
            <EmirateExplorer items={LOCATION_CONTENT.map((l) => ({
              code: l.code, short: SHORT[l.code], name: l.name, areas: l.areas, about: copyFor(l.key).path,
              searches: TYPES.slice(0, 5).map((t) => ({ name: t.name, href: typeHref(app, t, l.code) })),
            }))} />
          </div>
        </div>
      </section>

      {/* 9. Sample results: which channels each fictional business has on file */}
      <section id="sample" aria-labelledby="sample-title" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Sample results</Eyebrow>
              <h2 id="sample-title" className={cx(H2, "mt-5")}>What a <Mark>results list</Mark> looks like</h2>
              <p className="mt-4 max-w-[44rem] text-[15.5px] leading-7 text-cream-muted">Twelve fictional businesses and the channels on file for each. The last column is our note on which searches each one would appear in; the app shows your filters instead.</p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12.5px] font-semibold text-black">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-olive text-cream"><Check size={11} strokeWidth={3} /></span>On file</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="flex size-5 items-center justify-center rounded-full border border-dashed border-black/35"><Minus size={11} /></span>Not on file</span>
              <DemoTag />
            </div>
          </div>
          <div tabIndex={0} role="region" aria-label="Sample Opportunity Finder results" className="relative mt-8 overflow-x-auto rounded-[22px] border border-black/10">
            <table className="w-full min-w-[1000px] text-left">
              <caption className="sr-only">Sample Opportunity Finder results (demonstration data)</caption>
              <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
                <tr>
                  <th scope="col" className="h-12 px-5 text-[12px] font-semibold text-cream-muted">Business</th>
                  {MATRIX.map((c) => <th key={c} scope="col" className="h-12 px-2 text-center text-[12px] font-semibold text-cream-muted">{CHANNEL_LABEL[c]}</th>)}
                  <th scope="col" className="h-12 px-5 text-[12px] font-semibold text-cream-muted">Would appear in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13.5px]">
                {DEMO.map((b) => {
                  const fits = TYPES.slice(0, 5).filter((t) => matches(b, t)).map((t) => t.name);
                  return (
                    <tr key={b.name} className="hover:bg-[#FBF8F2]">
                      <td className="px-5 py-3.5">
                        <span className="block font-semibold text-black">{b.name}</span>
                        <span className="block text-[12.5px] text-cream-muted">{b.category} · {b.area}, {b.emirate}{b.on.includes("website") ? ` · ${domainOf(b)}` : ""}</span>
                      </td>
                      {MATRIX.map((c) => (
                        <td key={c} className="px-2 py-3.5 text-center">
                          {b.on.includes(c)
                            ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-olive text-cream"><Check size={12} strokeWidth={3} aria-hidden /><span className="sr-only">On file</span></span>
                            : <span className="inline-flex size-6 items-center justify-center rounded-full border border-dashed border-black/30 text-black/55"><Minus size={12} aria-hidden /><span className="sr-only">Not on file</span></span>}
                        </td>
                      ))}
                      <td className="px-5 py-3.5">
                        {fits.length
                          ? <span className="flex flex-wrap gap-1">{fits.map((f) => <span key={f} className="rounded-full bg-sage px-2 py-0.5 text-[11.5px] font-semibold text-olive-dark">{f}</span>)}</span>
                          : <span className="text-cream-muted">Custom searches only</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 10. Why UAEGTM */}
      <section aria-labelledby="why-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div>
            <Eyebrow>Why UAEGTM</Eyebrow>
            <h2 id="why-title" className={cx(H2, "mt-5 max-w-[14ch]")}>Made for prospecting <Mark>in the UAE.</Mark></h2>
          </div>
          <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {WHY.map(([t, l]) => (
              <li key={t}>
                <h3 className="flex items-center gap-2 text-[17px] font-semibold text-black"><span aria-hidden className="flex size-6 items-center justify-center rounded-full bg-olive text-cream"><Check size={13} strokeWidth={3} /></span>{t}</h3>
                <p className="mt-2 pl-8 text-[15px] leading-7 text-cream-muted">{l}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 11. Pricing */}
      <section aria-labelledby="price-title" className="bg-sage py-20 md:py-24">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center")}>
          <div>
            <Eyebrow>Pricing</Eyebrow>
            <h2 id="price-title" className={cx(H2, "mt-5 max-w-[16ch]")}>Search for free. <Mark>Pay only to reveal.</Mark></h2>
            <p className="mt-5 max-w-[30rem] text-[16.5px] leading-7 text-black/75">Opportunity Finder has no price of its own. It follows the same credit rules as the rest of UAEGTM.</p>
          </div>
          <ul className="space-y-3">
            {[
              ["Searching and previewing", "Free"],
              ["Saving businesses to lists", "Free"],
              ["Revealing a contact detail", "Credits, cost shown first"],
              ["Exporting business details", "No credits, opens at launch"],
              ["How credits are bought", "One-time packs, no subscription"],
            ].map(([k, v]) => (
              <li key={k} className="flex items-center justify-between gap-4 rounded-2xl bg-white px-5 py-4 text-[15px]"><span className="font-semibold text-black">{k}</span><span className="text-right text-olive-dark">{v}</span></li>
            ))}
          </ul>
        </div>
      </section>

      {/* 12. FAQ */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>FAQs about the UAE <Mark>Opportunity Finder</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={`mailto:${contactEmail}`} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={FAQS} />
        </div>
      </section>

      {/* 13. Closing */}
      <section aria-labelledby="final-title" className="bg-olive py-24 text-cream md:py-28">
        <div className={cx(WRAP, "text-center")}>
          <h2 id="final-title" className="display mx-auto max-w-[16ch] text-[42px] md:text-[64px]">Your next prospect could be <Mark dark>hiding in plain sight.</Mark></h2>
          <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream/85">Choose the opportunity you&apos;re looking for and explore businesses across the UAE.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={open} className="pill pill-sage pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            <a href={copyFor("local").path} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">Explore UAE Local Businesses</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
