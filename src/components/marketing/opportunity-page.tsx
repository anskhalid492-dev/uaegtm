// Opportunity Finder marketing page (C-120, /opportunity-finder). Explains the real Opportunity Finder
// (/app/opportunities): local businesses searched by what is and isn't on file. Fictional businesses only, no
// contact values, no counts, no scores, no prices. Content: opportunity.ts; copy (H1, SEO): the inventory.
import { ArrowRight, Check, CircleHelp, Minus } from "lucide-react";
import { cx } from "@/components/ui";
import { copyFor } from "@/lib/marketing/inventory";
import { LOCATION_CONTENT } from "@/lib/marketing/locations";
import { AUDIENCES, CHANNEL_LABEL, DEMO, domainOf, FAQS, matches, SCENARIOS, STEPS, TYPES, typeFilters, typeHref, WHY, type Channel } from "@/lib/marketing/opportunity";
import { Breadcrumbs, breadcrumbLd, DemoTag, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { OpportunityDemo, OpportunityWindow } from "./opportunity-demo";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
const SHORT: Record<string, string> = { "AE-DU": "DXB", "AE-AZ": "AUH", "AE-SH": "SHJ", "AE-AJ": "AJM", "AE-RK": "RAK", "AE-FU": "FUJ", "AE-UQ": "UAQ" };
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

      {/* 1. Hero */}
      <section className="overflow-hidden pb-20 pt-10 md:pb-28 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Opportunity Finder" }]} />
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
            <div>
              <Eyebrow>Opportunity Finder</Eyebrow>
              <h1 className="display mt-6 max-w-[14ch] text-[44px] leading-[1.02] sm:text-[58px] lg:text-[68px]"><Painted text={copy.h1} mark="Start the conversation." /></h1>
              <p className="mt-6 max-w-[34rem] text-[19px] font-medium leading-8 text-black">{copy.tagline}</p>
              <p className="mt-3 max-w-[34rem] text-[16.5px] leading-7 text-cream-muted">{copy.body}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href={open} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
                <a href="#how" className="pill pill-light pill-lg">See how it works</a>
              </div>
            </div>
            <div className="min-w-0"><OpportunityWindow type={sample} compact /></div>
          </div>
        </div>
      </section>

      {/* 2. Problem recognition */}
      <section aria-labelledby="problem-title" className="border-t border-black/10 bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16")}>
          <div>
            <Eyebrow>Why gaps matter</Eyebrow>
            <h2 id="problem-title" className={cx(H2, "mt-5 max-w-[16ch]")}>Your next prospect might not be <Mark>the business with the biggest website.</Mark></h2>
            <p className="mt-6 max-w-[30rem] text-[17px] leading-8 text-cream-muted">Plenty of UAE businesses have listings with gaps: no website recorded, no business email, a phone number and nothing else. A gap isn&apos;t a promise that they want what you sell. It is a sensible place to start looking, and a better first line than a generic pitch.</p>
          </div>
          <ul className="divide-y divide-black/10 border-y border-black/10 lg:mt-4">
            {SCENARIOS.map(([who, what]) => (
              <li key={who} className="py-6 text-[17px] leading-8"><strong className="font-semibold text-black">{who}</strong> <span className="text-cream-muted">{what}</span></li>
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

      {/* 5. Who it's for */}
      <section aria-labelledby="who-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Who it&apos;s for</Eyebrow>
          <h2 id="who-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Five kinds of seller, <Mark>five starting points.</Mark></h2>
          <ul className="mt-12 divide-y divide-black/10 border-y border-black/10">
            {AUDIENCES.map(([who, line, key]) => {
              const t = TYPES.find((x) => x.key === key)!;
              return (
                <li key={who} className="grid gap-4 py-7 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-center md:gap-8">
                  <h3 className="text-[19px] font-semibold text-black">{who}</h3>
                  <p className="text-[15.5px] leading-7 text-cream-muted">{line}</p>
                  <Recipe items={typeFilters(t)} />
                  <a href={typeHref(app, t)} className="pill pill-light self-start text-sm md:self-center">Start here<ArrowRight size={15} aria-hidden /></a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 6. How it works */}
      <section id="how" aria-labelledby="how-title" className="scroll-mt-24 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Eyebrow dark>How it works</Eyebrow>
          <h2 id="how-title" className="display mt-5 max-w-[18ch] text-[36px] md:text-[52px]">Four steps from a gap <Mark dark>to a prospect list.</Mark></h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-4">
            {STEPS.map(([t, l], i) => (
              <li key={t} className="relative rounded-2xl border border-white/15 bg-white/[0.06] p-6">
                <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-cream text-[14px] font-bold text-olive">{i + 1}</span>
                <h3 className="mt-5 text-[19px] font-semibold">{t}</h3>
                <p className="mt-2 text-[15px] leading-7 text-cream/85">{l}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-[14px] text-cream/80">Opportunity Finder lists businesses. It doesn&apos;t contact anyone for you, and a match isn&apos;t a confirmed sales opportunity.</p>
        </div>
      </section>

      {/* 7. What makes a match */}
      <section aria-labelledby="match-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>What makes a match</Eyebrow>
          <h2 id="match-title" className={cx(H2, "mt-5 max-w-[18ch]")}>No hidden scores. <Mark>Just the filters you chose.</Mark></h2>
          <p className="mt-5 max-w-[40rem] text-[17px] leading-8 text-cream-muted">Here is one fictional business in the &ldquo;No website listed&rdquo; search, taken apart. &ldquo;Not on file&rdquo; means not listed in the record we hold, not that the business doesn&apos;t have it.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {(() => {
              const b = DEMO[0];
              const all: Channel[] = ["website", "email", "phone", "whatsapp", "instagram", "facebook"];
              return [
                ["Recorded in the listing", b.on.map((c) => CHANNEL_LABEL[c]), "check"],
                ["Not on file", all.filter((c) => !b.on.includes(c)).map((c) => CHANNEL_LABEL[c]), "minus"],
                ["Filters it matched", typeFilters(sample), "check"],
                ["What we don't know", ["Whether they want a website", "Whether they have one we haven't seen", "Who decides"], "help"],
              ].map(([title, items, icon]) => (
                <div key={title as string} className="rounded-2xl border border-black/10 bg-cream p-6">
                  <h3 className="text-[16px] font-semibold text-black">{title as string}</h3>
                  <ul className="mt-4 space-y-2">
                    {(items as string[]).map((x) => (
                      <li key={x} className="flex items-start gap-2 text-[14.5px] text-black">
                        <span aria-hidden className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", icon === "minus" ? "bg-black text-cream" : icon === "help" ? "bg-white text-olive ring-1 ring-olive/30" : "bg-olive text-cream")}>
                          {icon === "minus" ? <Minus size={11} /> : icon === "help" ? <CircleHelp size={11} /> : <Check size={11} strokeWidth={3} />}
                        </span>{x}
                      </li>
                    ))}
                  </ul>
                </div>
              ));
            })()}
          </div>
          <p className="mt-4 text-[13.5px] text-cream-muted">{DEMO[0].name}, {DEMO[0].category.toLowerCase()} in {DEMO[0].area}, {DEMO[0].emirate}. Demonstration data.</p>
        </div>
      </section>

      {/* 8. Geography */}
      <section aria-labelledby="geo-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Seven emirates</Eyebrow>
          <h2 id="geo-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Find opportunities across <Mark>all seven Emirates.</Mark></h2>
          <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LOCATION_CONTENT.map((l) => (
              <li key={l.key} className="flex flex-col rounded-2xl border border-black/10 bg-white p-5">
                <span className="flex items-center gap-3">
                  <span aria-hidden className="rounded-lg bg-olive px-2 py-1 text-[11px] font-bold tracking-wide text-cream">{SHORT[l.code]}</span>
                  <span className="text-[19px] font-semibold text-black">{l.name}</span>
                </span>
                <p className="mt-3 flex-1 text-[13.5px] leading-6 text-cream-muted">Areas include {l.areas.slice(0, 2).map(([a]) => a).join(" and ")}.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={typeHref(app, sample, l.code)} className="pill pill-olive h-9! text-[13px]">No website listed<ArrowRight size={14} aria-hidden /></a>
                  <a href={copyFor(l.key).path} className="pill pill-light h-9! text-[13px]">About {l.name}</a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 9. Sample results */}
      <section id="sample" aria-labelledby="sample-title" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>Sample results</Eyebrow>
              <h2 id="sample-title" className={cx(H2, "mt-5")}>What a <Mark>results list</Mark> looks like</h2>
              <p className="mt-4 max-w-[44rem] text-[15.5px] text-cream-muted">Fictional businesses with example domains. The last column is our explanation of which of the opportunity searches each one would appear in; the app shows the filters instead.</p>
            </div>
            <DemoTag />
          </div>
          <div tabIndex={0} role="region" aria-label="Sample Opportunity Finder results" className="relative mt-8 overflow-x-auto rounded-[22px] border border-black/10">
            <table className="w-full min-w-[920px] text-left">
              <caption className="sr-only">Sample Opportunity Finder results (demonstration data)</caption>
              <thead className="border-b border-black/[0.08] bg-[#FBF8F2]">
                <tr>{["Business", "Category", "Emirate", "Area", "Website", "Channels on file", "Appears in"].map((h) => <th key={h} scope="col" className="h-11 px-4 text-[12px] font-semibold text-cream-muted">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13.5px]">
                {DEMO.map((b) => {
                  const fits = TYPES.slice(0, 5).filter((t) => matches(b, t)).map((t) => t.name);
                  const channels = b.on.filter((c) => c !== "website").map((c) => CHANNEL_LABEL[c]);
                  return (
                    <tr key={b.name}>
                      <td className="px-4 py-3.5 font-semibold text-black">{b.name}</td>
                      <td className="px-4 py-3.5">{b.category}</td>
                      <td className="px-4 py-3.5">{b.emirate}</td>
                      <td className="px-4 py-3.5">{b.area}</td>
                      <td className="px-4 py-3.5">{b.on.includes("website") ? domainOf(b) : <span className="text-cream-muted">Not on file</span>}</td>
                      <td className="px-4 py-3.5">{channels.length ? channels.join(", ") : <span className="text-cream-muted">None on file</span>}</td>
                      <td className="px-4 py-3.5">{fits.length ? fits.join("; ") : <span className="text-cream-muted">Custom searches only</span>}</td>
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
