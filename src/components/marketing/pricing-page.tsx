// Public pricing page (C-127, redesigned C-128, /pricing). Every price, credit amount, add-on, expiry rule,
// reveal cost and the trial's availability is read from the database by the route, so the page can't disagree
// with checkout. Trial switched off → "Free trial currently unavailable." and no activation button; checkout
// closed → no buy buttons. Layout (founder, 2026-12-24: the product hero, quiet type and colour, rich cards):
// centred hero above the three package cards, each with its own add-on picker; a trial row; how credits work;
// validity beside an example balance; pay as you go; FAQ; the homepage close.
import { Fragment } from "react";
import type React from "react";
import { ArrowRight, CalendarClock, Check, Coins, Hourglass, Layers, Lock, LockOpen, Mail, Minus, Phone, Receipt, Search, Sparkles } from "lucide-react";
import { cx } from "@/components/ui";
import { aed, perThousandText, type Priced } from "@/lib/billing/quote";
import { copyFor } from "@/lib/marketing/inventory";
import { addMonths, expiryWords, type ExpiryRule } from "@/lib/credits/settings";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, Painted, WRAP } from "./kit";
import { PackChoice } from "./pricing-configurator";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";

export type PricingData = {
  trial: { enabled: boolean; credits: number; days: number };
  packs: Priced[];
  addons: Priced[];
  expiry: ExpiryRule;
  /** Credits per reveal, when that price is switched on. */
  email: number | null;
  phone: number | null;
  checkoutOpen: boolean;
};

const BLURB: Record<string, string> = {
  pack_starter: "For individuals and small teams getting started.",
  pack_growth: "For sales teams and agencies building lists every week.",
  pack_business: "For high-volume prospecting and larger teams.",
};
/**
 * What every package includes. Packages differ only in credits and price; every feature is in each one.
 * Integrations that are not live yet carry "Coming soon" (Google Sheets C-91 and the MCP server C-90 are
 * staging-only and switched off), never a working claim.
 */
const INCLUDED: { group: string; items: { label: string; soon?: boolean }[] }[] = [
  { group: "Search", items: [{ label: "Companies, people and local businesses" }, { label: "Opportunity Finder" }, { label: "Free searching and previews" }] },
  { group: "AI", items: [{ label: "Habibi AI search assistant" }, { label: "Habibi research" }] },
  { group: "Workflow", items: [{ label: "Saved lists and saved searches" }, { label: "CSV exports" }, { label: "Team workspace with roles" }, { label: "Spending limits and team usage" }] },
  { group: "Integrations", items: [{ label: "Google Sheets export", soon: true }, { label: "Claude and ChatGPT (MCP)", soon: true }] },
];
const CTA: Record<string, string> = { pack_starter: "Get Starter", pack_growth: "Choose Growth", pack_business: "Get Business" };
const n = (x: number) => x.toLocaleString("en-US");

export function PricingPage({ app, contactEmail, d }: { app: string; contactEmail: string; d: PricingData }) {
  const copy = copyFor("pricing");
  const signUp = `${app}/sign-up`;
  const buy = `${app}/app/pricing`;
  const months = d.expiry.mode === "months" ? d.expiry.months : null;
  const faqs = pricingFaqs(d);
  const ld = { "@context": "https://schema.org", "@type": "Product", name: "UAEGTM credits", brand: { "@type": "Brand", name: "UAEGTM" }, offers: d.packs.map((p) => ({ "@type": "Offer", name: `${p.name}: ${n(p.credits)} credits`, price: (p.amountMinor / 100).toFixed(2), priceCurrency: "AED", url: `${SITE}${copy.path}` })) };

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Pricing", url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(faqs)} />
      {d.packs.length > 0 && <JsonLd data={ld} />}

      {/* 1. Hero: the product pages' layout, above the app's working Buy credits window */}
      <section className="relative pt-10 md:pt-14">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-white md:h-56" />
        <div className={cx(WRAP, "relative text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Pricing" }]} /></div>
          <h1 className="display mx-auto mt-6 max-w-[22ch] text-balance text-[38px] leading-[1.05] sm:text-[48px] lg:text-[56px]"><Painted text={copy.h1} mark="UAE customer" /></h1>
          <p className="mx-auto mt-5 max-w-[38rem] text-[17px] leading-8 text-cream-muted md:text-lg">
            {copy.tagline} {d.trial.enabled ? `Explore with ${d.trial.credits} free credits, then buy the balance that fits your prospecting.` : "Search and preview for free, then buy the balance that fits your prospecting."}
          </p>
          <ul className="mx-auto mt-7 flex flex-wrap justify-center gap-2">
            {(d.trial.enabled
              ? ([[Coins, "AED 0 to start"], [Sparkles, `${d.trial.credits} free credits`], [Hourglass, `${d.trial.days}-day trial`]] as const)
              : ([[Search, "Free to search"], [Receipt, "One-time payments"], [CalendarClock, months ? `Credits valid ${months} months` : "No subscription"]] as const)
            ).map(([I, x]) => (
              <li key={x} className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/80 py-1.5 pl-1.5 pr-4 text-[14px] font-semibold text-black">
                <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-sage text-olive"><I size={14} /></span>{x}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {d.trial.enabled && <a href={signUp} className="pill pill-olive pill-lg">Start Free Trial<ArrowRight size={17} aria-hidden /></a>}
            <a href="#packages" className={cx("pill pill-lg", d.trial.enabled ? "pill-light" : "pill-olive")}>Explore Packages{!d.trial.enabled && <ArrowRight size={17} aria-hidden />}</a>
          </div>
          <div id="packages" className="hero-rise mx-auto mt-12 max-w-[1140px] scroll-mt-24 text-left md:mt-14">
            {d.packs.length ? <PackCards d={d} buy={buy} /> : <p className="rounded-2xl border border-black/10 bg-white p-6 text-center text-[15px]">Credit packages aren&apos;t available right now.</p>}
            {!d.checkoutOpen && d.packs.length > 0 && <p className="mt-4 text-center text-[13.5px] text-cream-muted">Checkout isn&apos;t open yet. Prices are shown so you can plan.</p>}
            {d.packs.length > 0 && <p className="mt-5 text-center"><a href="#compare" className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-olive underline-offset-4 hover:underline">See the detailed pricing comparison<ArrowRight size={15} aria-hidden className="rotate-90" /></a></p>}
          </div>
        </div>
      </section>

      {/* 1b. Detailed comparison: the packages side by side, figures from the database */}
      {d.packs.length > 0 && <Compare d={d} />}

      {/* 2. Free trial: one ruled row */}
      <section aria-labelledby="trial-title" className="bg-white pb-8 pt-20 md:pt-24">
        <div className={WRAP}>
          <div className="grid items-center gap-8 border-y border-black/15 py-8 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:gap-12">
            <div>
              <h2 id="trial-title" className="text-[24px] font-bold leading-tight tracking-[-0.02em] md:text-[28px]">Try UAEGTM before spending <Mark>a dirham.</Mark></h2>
              <p className="mt-2 max-w-[34rem] text-[15.5px] leading-7 text-cream-muted">Run real searches before you buy. No payment method and no automatic paid conversion; trial credits end with the trial.</p>
            </div>
            <dl className="flex divide-x divide-black/15">
              {[["AED 0", "price"], [n(d.trial.credits), "credits"], [String(d.trial.days), "days"]].map(([v, k]) => (
                <div key={k} className="flex flex-col-reverse px-6 first:pl-0"><dt className="text-[13px] text-cream-muted">{k}</dt><dd className="text-[26px] font-bold leading-tight tabular-nums">{v}</dd></div>
              ))}
            </dl>
            {d.trial.enabled ? <a href={signUp} className="pill pill-olive self-start lg:self-center">Start Free Trial<ArrowRight size={15} aria-hidden /></a> : <p className="text-[14px] font-semibold text-cream-muted">Free trial currently unavailable.</p>}
          </div>
        </div>
      </section>

      {/* 3. How credits work: what is free and what a reveal costs, on the app's own record */}
      <section aria-labelledby="credits-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end">
            <div>
              <Eyebrow>How credits work</Eyebrow>
              <h2 id="credits-title" className={cx(H2, "mt-5 max-w-[15ch]")}>Every credit has <Mark>a clear purpose.</Mark></h2>
            </div>
            <p className="max-w-[28rem] text-[16px] leading-7 text-cream-muted lg:justify-self-end">You pay only for the contact details you choose to see. The cost is shown before you confirm.</p>
          </div>
          <ul className="mt-12 grid gap-4 md:grid-cols-3">
            <CreditCard icon={<Search size={18} />} title="Search, preview and save" cost="0 credits" line="Run any search, open records and save them to lists without spending anything.">
              <span className="block text-[13.5px] font-semibold">Saffron Corner Café</span>
              <span className="block text-[12px] text-cream-muted">Café · Al Barsha, Dubai</span>
              <span className="mt-2 flex gap-1">{["Phone", "Instagram"].map((c) => <span key={c} className="inline-flex items-center gap-1 rounded-md border border-olive/25 px-1.5 py-0.5 text-[11px] font-semibold text-olive-dark"><Lock size={9} aria-hidden />{c}</span>)}</span>
            </CreditCard>
            <CreditCard icon={<Mail size={18} />} title="Reveal an email" cost={d.email ? `${d.email} ${d.email === 1 ? "credit" : "credits"}` : "Shown before you confirm"} line="Unlock one email address for your whole workspace.">
              <Masked label="Email" value="s•••••@example.com" cost={d.email} />
            </CreditCard>
            <CreditCard icon={<Phone size={18} />} title="Reveal a phone number" cost={d.phone ? `${d.phone} credits` : "Shown before you confirm"} line="Unlock one phone number for your whole workspace.">
              <Masked label="Phone" value="+971 5• ••• ••••" cost={d.phone} />
            </CreditCard>
          </ul>
          <p className="mt-6 flex items-center gap-3 rounded-[18px] border border-black/10 bg-white px-5 py-4 text-[15px] text-black">
            <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-olive text-cream"><Check size={13} strokeWidth={3} /></span>
            A detail your workspace has already revealed is never charged again, for anyone on your team.
          </p>
        </div>
      </section>

      {/* 4. Validity: the rules beside an example balance, lot by lot */}
      <section aria-labelledby="expiry-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16")}>
          <div>
            <Eyebrow>Credit validity</Eyebrow>
            <h2 id="expiry-title" className={cx(H2, "mt-5 max-w-[15ch]")}>
              {months ? <>Credits that last <Mark>{months} months.</Mark></> : d.expiry.mode === "never" ? <>Purchased credits <Mark>don&apos;t expire.</Mark></> : <>Purchased credits <Mark>{expiryWords(d.expiry)}.</Mark></>}
            </h2>
            <ul className="mt-8 space-y-5">
              {([
                [CalendarClock, months ? `${months} months from each purchase` : "Each purchase keeps its own expiry", "The clock starts on the day you buy, not on the day you sign up."],
                [Layers, "A new purchase never resets an older one", "Every package and add-on is kept as its own balance with its own date."],
                [Hourglass, `Trial credits last ${d.trial.days} days`, "They follow their own expiry and never turn into a paid plan."],
              ] as const).map(([I, t, l]) => (
                <li key={t} className="flex gap-4">
                  <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-olive"><I size={18} /></span>
                  <span><span className="block text-[16px] font-semibold text-black">{t}</span><span className="mt-1 block text-[14.5px] leading-6 text-cream-muted">{l}</span></span>
                </li>
              ))}
            </ul>
          </div>
          {months && d.packs[0] ? <Balance months={months} packs={d.packs} trial={d.trial} /> : null}
        </div>
      </section>

      {/* 6. Pay as you go */}
      <section aria-labelledby="payg-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16")}>
          <div>
            <Eyebrow>Pay as you go</Eyebrow>
            <h2 id="payg-title" className={cx(H2, "mt-5 max-w-[13ch]")}>Your credits. Your pace. <Mark>Your decision.</Mark></h2>
          </div>
          <dl className="grid grid-cols-2 border-t border-black/15 text-[15.5px]">
            {([["One-time purchases", true], ["Monthly subscription", false], ["Automatic recurring charges", false], [d.addons.length ? "Extra credits at checkout" : "Buy again any time", true], [months ? `${months} months to use what you buy` : "Use what you buy at your pace", true], ["Automatic renewal", false]] as const).map(([k, yes]) => (
              <div key={k} className="flex items-center gap-3 border-b border-black/15 py-4 pr-4">
                <span aria-hidden className={cx("flex size-5 shrink-0 items-center justify-center rounded-full", yes ? "bg-olive text-cream" : "border border-black/30 text-black/70")}>{yes ? <Check size={11} strokeWidth={3} /> : <Minus size={11} />}</span>
                <dt>{k}</dt><dd className="sr-only">{yes ? "Yes" : "No"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 7. FAQ */}
      <section aria-labelledby="faq-title" className="bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[12ch]")}>Pricing, <Mark>answered.</Mark></h2>
            <p className="mt-5 max-w-[24rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={`mailto:${contactEmail}`} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={faqs} />
        </div>
      </section>

      <HomeClosing signUp={signUp} mail={`mailto:${contactEmail}`} />
    </SiteShell>
  );
}

/** The three packages as rich cards. Every package has the same product; what differs is the balance. */
function PackCards({ d, buy }: { d: PricingData; buy: string }) {
  const validity = d.expiry.mode === "months" ? `${d.expiry.months} months` : d.expiry.mode === "never" ? "No expiry" : expiryWords(d.expiry);
  return (
    <ul className="grid gap-5 lg:grid-cols-3">
      {d.packs.map((p, i) => {
        const rec = i === 1;
        return (
          <li key={p.id} className={cx("flex flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_30px_70px_-45px_rgb(48_52_45/0.45)]", rec ? "ring-2 ring-olive" : "ring-1 ring-black/10")}>
            <div className="flex flex-1 flex-col p-7">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[19px] font-bold">{p.name}</h3>
                {rec && <span className="rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark">Recommended</span>}
              </div>
              <p className="mt-1.5 min-h-[3rem] text-[14.5px] leading-6 text-cream-muted">{BLURB[p.id] ?? ""}</p>
              <p className="mt-5 flex items-baseline gap-2"><span className="text-[32px] font-bold leading-none tracking-[-0.02em] tabular-nums">{aed(p.amountMinor)}</span><span className="text-[13.5px] text-cream-muted">one-time</span></p>
              <dl className="mt-5 grid grid-cols-3 divide-x divide-black/10 rounded-2xl border border-black/10 text-center">
                {([["Credits", n(p.credits)], ["Per 1,000", perThousandText(p.amountMinor, p.credits).replace(" per 1,000 credits", "")], ["Valid for", validity]] as const).map(([k, v]) => (
                  <div key={k} className="flex flex-col-reverse px-2 py-3"><dt className="mt-0.5 text-[11.5px] text-cream-muted">{k}</dt><dd className="text-[14.5px] font-bold tabular-nums">{v}</dd></div>
                ))}
              </dl>
              {d.email && d.phone ? (
                <div className="mt-5 space-y-2 text-[14px]">
                  <p className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-cream-muted"><Mail size={15} aria-hidden className="text-olive" />Email reveals</span><span className="font-semibold tabular-nums">up to {n(Math.floor(p.credits / d.email))}</span></p>
                  <p className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-cream-muted"><Phone size={15} aria-hidden className="text-olive" />or phone reveals</span><span className="font-semibold tabular-nums">up to {n(Math.floor(p.credits / d.phone))}</span></p>
                </div>
              ) : <p className="mt-5 text-[14px] text-cream-muted">Reveal costs are shown before you confirm.</p>}
              <div className="mt-5 space-y-4 border-t border-black/10 pt-5">
                <p className="text-[13px] font-semibold text-black">Everything included</p>
                {INCLUDED.map((g) => (
                  <div key={g.group}>
                    <p className="text-[12px] font-semibold text-cream-muted">{g.group}</p>
                    <ul className="mt-1.5 space-y-1.5 text-[14px]">
                      {g.items.map((x) => (
                        <li key={x.label} className="flex items-start gap-2.5">
                          <Check size={15} strokeWidth={3} aria-hidden className="mt-0.5 shrink-0 text-olive" />
                          <span className="flex flex-wrap items-center gap-x-2">{x.label}{x.soon && <span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-olive-dark">Coming soon</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
            <PackChoice pack={p} addons={d.addons} buyHref={buy} checkoutOpen={d.checkoutOpen} cta={CTA[p.id] ?? `Get ${p.name}`} primary={rec} />
          </li>
        );
      })}
    </ul>
  );
}

function Compare({ d }: { d: PricingData }) {
  const validity = d.expiry.mode === "months" ? `${d.expiry.months} months` : d.expiry.mode === "never" ? "No expiry" : expiryWords(d.expiry);
  const rows: { label: string; cells: React.ReactNode[]; group?: string }[] = [
    { group: "Price and credits", label: "Price", cells: d.packs.map((p) => <span key={p.id} className="font-semibold">{aed(p.amountMinor)}</span>) },
    { label: "Payment", cells: d.packs.map((p) => <span key={p.id}>One-time</span>) },
    { label: "Credits", cells: d.packs.map((p) => <span key={p.id} className="font-semibold">{n(p.credits)}</span>) },
    { label: "Price per 1,000 credits", cells: d.packs.map((p) => <span key={p.id}>{perThousandText(p.amountMinor, p.credits)}</span>) },
    { label: "Credits valid for", cells: d.packs.map((p) => <span key={p.id}>{validity}</span>) },
    ...(d.email && d.phone
      ? [
          { group: "What the credits cover", label: `Email reveals (${d.email} ${d.email === 1 ? "credit" : "credits"} each), at most`, cells: d.packs.map((p) => <span key={p.id}>{n(Math.floor(p.credits / d.email!))}</span>) },
          { label: `Phone reveals (${d.phone} credits each), at most`, cells: d.packs.map((p) => <span key={p.id}>{n(Math.floor(p.credits / d.phone!))}</span>) },
        ]
      : []),
    { label: "Add extra credits at checkout", cells: d.packs.map((p) => <span key={p.id}>{d.addons.length ? "Yes" : "Not right now"}</span>) },
    ...INCLUDED.flatMap((g) => g.items.map((x, i) => ({ group: i === 0 ? g.group : undefined, label: x.label, cells: d.packs.map((p) => <span key={p.id} className="inline-flex items-center gap-1.5">{x.soon ? <span className="rounded-full bg-sage px-2 py-0.5 text-[11.5px] font-semibold text-olive-dark">Coming soon</span> : <><Check size={16} strokeWidth={3} aria-hidden className="text-olive" /><span className="sr-only">Included</span></>}</span>) }))),
  ];
  return (
    <section id="compare" aria-labelledby="compare-title" className="scroll-mt-24 bg-white pb-20 pt-6 md:pb-24">
      <div className={WRAP}>
        <h2 id="compare-title" className={cx(H2, "max-w-[18ch]")}>Detailed <Mark>pricing comparison</Mark></h2>
        <p className="mt-4 max-w-[38rem] text-[16px] leading-7 text-cream-muted">Every package includes every feature. They differ only in credits, and in what each credit costs.</p>
        <div tabIndex={0} role="region" aria-label="Pricing comparison (scrolls sideways)" className="relative mt-10 overflow-x-auto rounded-[22px] border border-black/10">
          <table className="w-full min-w-[640px] border-collapse text-left text-[14.5px]">
            <caption className="sr-only">The packages compared</caption>
            <thead>
              <tr className="border-b border-black/10 bg-[#FBF8F2]">
                <th scope="col" className="w-[38%] px-5 py-4 text-[13px] font-semibold text-cream-muted">Package</th>
                {d.packs.map((p, i) => <th key={p.id} scope="col" className="px-5 py-4 text-[16px] font-bold">{p.name}{i === 1 && <span className="ms-2 rounded-full bg-sage px-2 py-0.5 align-[2px] text-[11px] font-semibold text-olive-dark">Recommended</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.label}>
                  {r.group && <tr className="border-b border-black/10"><th colSpan={d.packs.length + 1} scope="colgroup" className="bg-cream/40 px-5 pb-2 pt-5 text-[12.5px] font-semibold text-olive-dark">{r.group}</th></tr>}
                  <tr className="border-b border-black/[0.07] last:border-0">
                    <th scope="row" className="px-5 py-3 font-normal text-black/85">{r.label}</th>
                    {r.cells.map((c, i) => <td key={i} className="px-5 py-3 tabular-nums">{c}</td>)}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/** One step of how credits work: what it costs, and the app's own record beneath it. */
function CreditCard({ icon, title, cost, line, children }: { icon: React.ReactNode; title: string; cost: string; line: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col rounded-[24px] border border-black/10 bg-white p-2">
      <div className="flex-1 p-5">
        <span className="flex items-center justify-between gap-3">
          <span aria-hidden className="flex size-10 items-center justify-center rounded-xl bg-sage text-olive">{icon}</span>
          <span className="rounded-full bg-cream px-3 py-1 text-[13px] font-bold text-black">{cost}</span>
        </span>
        <h3 className="mt-5 text-[17px] font-semibold text-black">{title}</h3>
        <p className="mt-1.5 text-[14.5px] leading-6 text-cream-muted">{line}</p>
      </div>
      <div aria-hidden className="rounded-[18px] bg-[#FBF8F2] p-4 ring-1 ring-black/[0.05]">{children}</div>
    </li>
  );
}

/** A masked contact field as the app shows it (example domain, no real value). */
const Masked = ({ label, value, cost }: { label: string; value: string; cost: number | null }) => (
  <span className="block">
    <span className="block text-[12px] font-semibold text-cream-muted">{label}</span>
    <span className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-black/[0.07]">
      <span className="font-mono text-[13px] text-black/70">{value}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-olive px-2.5 py-1 text-[11.5px] font-semibold text-cream"><LockOpen size={11} />Reveal{cost ? ` · ${cost}` : ""}</span>
    </span>
  </span>
);

/** An example balance, purchase by purchase, each with its own expiry (fictional dates). */
function Balance({ months, packs, trial }: { months: number; packs: Priced[]; trial: PricingData["trial"] }) {
  const trialDays = trial.days;
  const a = packs[0];
  const b = packs[1] ?? packs[0];
  const asOf = new Date(Date.UTC(2027, 7, 1));
  const fmt = (x: Date) => x.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const rows = [
    { label: `${b.name} package`, credits: b.credits, from: new Date(Date.UTC(2027, 6, 1)), trial: false },
    { label: `${a.name} package`, credits: a.credits, from: new Date(Date.UTC(2027, 1, 15)), trial: false },
    { label: "Free trial", credits: trial.credits, from: new Date(Date.UTC(2027, 0, 20)), trial: true },
  ].map((r) => {
    const to = r.trial ? new Date(r.from.getTime() + trialDays * 86_400_000) : addMonths(r.from, months);
    const left = Math.max(0, Math.min(1, (to.getTime() - asOf.getTime()) / (to.getTime() - r.from.getTime())));
    return { ...r, to, left, expired: to <= asOf };
  });
  return (
    <figure className="overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-[0_40px_90px_-45px_rgb(48_52_45/0.5)]">
      <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-4">
        <span className="flex items-center gap-2.5 text-[15px] font-bold"><span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-sage text-olive"><Coins size={15} /></span>Credit balance</span>
        <span className="text-[12px] font-semibold text-cream-muted">As of {fmt(asOf)}</span>
      </div>
      <ul className="divide-y divide-black/[0.07]">
        {rows.map((r) => (
          <li key={r.label} className="px-5 py-4">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-[14.5px] font-semibold text-black">{r.label}</span>
              <span className={cx("text-[14px] font-semibold tabular-nums", r.expired ? "text-cream-muted line-through" : "text-black")}>{n(r.credits)} credits</span>
            </p>
            <div className="mt-2.5 h-1.5 rounded-full bg-black/[0.07]"><span className="block h-full rounded-full bg-olive" style={{ width: `${r.left * 100}%` }} /></div>
            <p className="mt-2 flex justify-between gap-3 text-[12.5px] text-cream-muted"><span>Bought {fmt(r.from)}</span><span className={cx(r.expired && "font-semibold text-black")}>{r.expired ? `Expired ${fmt(r.to)}` : `Expires ${fmt(r.to)}`}</span></p>
          </li>
        ))}
      </ul>
      <figcaption className="border-t border-black/[0.08] bg-[#FBF8F2] px-5 py-3 text-[12.5px] text-cream-muted">Example dates. Buying the second package didn&apos;t move the first one&apos;s expiry.</figcaption>
    </figure>
  );
}

function pricingFaqs(d: PricingData) {
  const m = d.expiry.mode === "months" ? d.expiry.months : null;
  const sizes = d.packs.map((p) => `${p.name} ${n(p.credits)}`).join(", ");
  return [
    { q: "Is UAEGTM free to try?", a: d.trial.enabled ? `Yes. Eligible new accounts get ${d.trial.credits} free credits for ${d.trial.days} days, at AED 0, with no payment method needed.` : `The ${d.trial.days}-day free trial is currently unavailable. Searching and previewing results never use credits.` },
    { q: "How many credits do I receive?", a: sizes ? `${sizes}${d.trial.enabled ? `, or ${d.trial.credits} on the free trial` : ""}. Add-on credits add to any package.` : "Credit packages aren't available right now." },
    { q: "Do I need a subscription?", a: "No. Credits are bought with one-time payments. Nothing renews on its own." },
    { q: "How long do purchased credits last?", a: m ? `${m} months from each purchase date. Each purchase has its own expiry, and a new purchase never changes an older one.` : d.expiry.mode === "never" ? "Purchased credits don't expire." : `Purchased credits ${expiryWords(d.expiry)}.` },
    { q: "Can I add additional credits?", a: d.addons.length ? "Yes. Choose a package, add extra credits on its card and pay for both in one payment. You can also buy extra credits on their own in the app." : "Add-on credits aren't available right now. You can buy another package at any time." },
    { q: "What happens when my trial ends?", a: "Unused trial credits expire. Your account stays open, nothing is charged, and you can buy a package whenever you choose." },
    ...(d.email ? [{ q: "How much does an email reveal cost?", a: `${d.email} ${d.email === 1 ? "credit" : "credits"}, shown before you confirm.` }] : []),
    ...(d.phone ? [{ q: "How much does a phone reveal cost?", a: `${d.phone} credits, shown before you confirm.` }] : []),
    { q: "Which payment methods are supported?", a: "Checkout runs on a hosted payment page; the methods shown there are the ones available to you." },
  ];
}
