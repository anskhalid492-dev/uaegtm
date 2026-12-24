// Public pricing page (C-127, redesigned C-128, /pricing). Every price, credit amount, add-on, expiry rule,
// reveal cost and the trial's availability is read from the database by the route, so the page can't disagree
// with checkout. Trial switched off → "Free trial currently unavailable." and no activation button; checkout
// closed → no buy buttons. Layout (founder, 2026-12-24: the product hero, quiet type and colour, rich cards):
// centred hero above the three package cards; the app's working "Buy credits" window for add-ons; a thin-line trial row; the packages side by side as one
// ruled sheet; what a credit buys; a validity timeline; pay as you go; FAQ; a cream close.
import { ArrowRight, Check, Mail, Minus, Phone } from "lucide-react";
import { cx } from "@/components/ui";
import { aed, perThousandText, type Priced } from "@/lib/billing/quote";
import { copyFor } from "@/lib/marketing/inventory";
import { addMonths, expiryWords, type ExpiryRule } from "@/lib/credits/settings";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { BuyWindow } from "./pricing-configurator";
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
const CTA: Record<string, string> = { pack_starter: "Get Starter", pack_growth: "Choose Growth", pack_business: "Get Business" };
const n = (x: number) => x.toLocaleString("en-US");

export function PricingPage({ app, contactEmail, d }: { app: string; contactEmail: string; d: PricingData }) {
  const copy = copyFor("pricing");
  const signUp = `${app}/sign-up`;
  const buy = `${app}/app/pricing`;
  const months = d.expiry.mode === "months" ? d.expiry.months : null;
  const validity = months ? `valid ${months} months` : d.expiry.mode === "never" ? "no expiry" : expiryWords(d.expiry);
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
          <ul className="mx-auto mt-6 flex flex-wrap justify-center gap-y-2 text-[14px] font-semibold text-black">
            {(d.trial.enabled ? ["AED 0 to start", `${d.trial.credits} free credits`, `${d.trial.days}-day trial`] : ["Free to search", "One-time payments", months ? `Credits valid ${months} months` : "No subscription"]).map((x, i) => <li key={x} className={cx("px-4", i > 0 && "border-l border-black/20")}>{x}</li>)}
          </ul>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {d.trial.enabled && <a href={signUp} className="pill pill-olive pill-lg">Start Free Trial<ArrowRight size={17} aria-hidden /></a>}
            <a href="#packages" className={cx("pill pill-lg", d.trial.enabled ? "pill-light" : "pill-olive")}>Explore Packages{!d.trial.enabled && <ArrowRight size={17} aria-hidden />}</a>
          </div>
          <div id="packages" className="hero-rise mx-auto mt-12 max-w-[1140px] scroll-mt-24 text-left md:mt-14">
            {d.packs.length ? <PackCards d={d} buy={buy} validity={validity} /> : <p className="rounded-2xl border border-black/10 bg-white p-6 text-center text-[15px]">Credit packages aren&apos;t available right now.</p>}
            {!d.checkoutOpen && d.packs.length > 0 && <p className="mt-4 text-center text-[13.5px] text-cream-muted">Checkout isn&apos;t open yet. Prices are shown so you can plan.</p>}
          </div>
        </div>
      </section>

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

      {/* 3. Add-on credits: the app's Buy credits window, working */}
      {d.packs.length > 0 && (
        <section id="add-credits" aria-labelledby="addon-title" className="scroll-mt-24 bg-white pb-20 pt-12 md:pb-28">
          <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:items-center lg:gap-14")}>
            <div>
              <Eyebrow>Add-on credits</Eyebrow>
              <h2 id="addon-title" className={cx(H2, "mt-5 max-w-[14ch]")}>Need a little more? <Mark>Build your balance.</Mark></h2>
              <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Choose a package, add extra credits on top, and pay for both in one payment. The total is checked again at checkout.</p>
            </div>
            <BuyWindow packs={d.packs} addons={d.addons} buyHref={buy} checkoutOpen={d.checkoutOpen} validity={validity} />
          </div>
        </section>
      )}

      {/* 4. What a credit buys */}
      <section aria-labelledby="credits-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16")}>
          <div>
            <Eyebrow>How credits work</Eyebrow>
            <h2 id="credits-title" className={cx(H2, "mt-5 max-w-[14ch]")}>Every credit has <Mark>a clear purpose.</Mark></h2>
            {d.email && d.phone ? (
              <dl className="mt-8 divide-y divide-black/15 border-y border-black/15">
                {([[Mail, "Reveal an email", d.email], [Phone, "Reveal a phone number", d.phone]] as const).map(([I, k, v]) => (
                  <div key={k} className="flex items-center gap-4 py-4">
                    <I size={18} aria-hidden className="text-olive" />
                    <dt className="flex-1 text-[16px]">{k}</dt>
                    <dd className="text-[16px] font-bold">{v} {v === 1 ? "credit" : "credits"}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-6 text-[16px] leading-7 text-cream-muted">Credits are used when you reveal a contact detail; the cost is shown in the app before you confirm.</p>
            )}
            <p className="mt-4 text-[14px] leading-6 text-cream-muted">Searching and previewing use no credits. A detail your workspace already revealed is never charged again.</p>
          </div>
          {d.email && d.phone && (
            <div tabIndex={0} role="region" aria-label="What each package covers" className="relative overflow-x-auto self-end">
              <table className="w-full min-w-[480px] text-left">
                <caption className="sr-only">The most reveals each package covers, if every credit goes to one kind of reveal</caption>
                <thead><tr className="border-b border-black/15 text-[13px] text-cream-muted">{["Package", "Email reveals, at most", "Phone reveals, at most"].map((h) => <th key={h} scope="col" className="py-3 pr-6 font-semibold">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-black/10 text-[16px]">
                  {d.packs.map((p) => <tr key={p.id}><th scope="row" className="py-4 pr-6 font-semibold">{p.name} <span className="font-normal text-cream-muted">· {n(p.credits)}</span></th><td className="py-4 pr-6 tabular-nums">{n(Math.floor(p.credits / d.email!))}</td><td className="py-4 pr-6 tabular-nums">{n(Math.floor(p.credits / d.phone!))}</td></tr>)}
                </tbody>
              </table>
              <p className="mt-3 text-[13px] text-cream-muted">Theoretical maximums, when every credit goes to that one kind of reveal.</p>
            </div>
          )}
        </div>
      </section>

      {/* 5. Validity */}
      <section aria-labelledby="expiry-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Credit validity</Eyebrow>
          <h2 id="expiry-title" className={cx(H2, "mt-5 max-w-[17ch]")}>
            {months ? <>Your purchased credits stay available for <Mark>{months} months.</Mark></> : d.expiry.mode === "never" ? <>Your purchased credits <Mark>don&apos;t expire.</Mark></> : <>Purchased credits <Mark>{expiryWords(d.expiry)}.</Mark></>}
          </h2>
          {months && d.packs[0] ? <Timeline months={months} packs={d.packs} trialDays={d.trial.days} /> : null}
          <ul className="mt-10 grid gap-x-10 gap-y-3 text-[15.5px] md:grid-cols-2">
            {[months ? `Valid for ${months} months from each purchase date` : "Each purchase keeps the expiry it was given", "Every purchase has its own expiry date", "A new purchase never resets an older one", `Trial credits follow their own ${d.trial.days}-day expiry`].map((x) => <li key={x} className="flex items-center gap-3"><Check size={15} strokeWidth={3} aria-hidden className="shrink-0 text-olive" />{x}</li>)}
          </ul>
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

      {/* 8. Close */}
      <section aria-labelledby="final-title" className="border-t border-black/10 py-24 md:py-28">
        <div className={cx(WRAP, "text-center")}>
          <h2 id="final-title" className={cx(H2, "mx-auto max-w-[17ch] text-balance")}>Find your next UAE customer. <Mark>Start on your terms.</Mark></h2>
          <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream-muted">{d.trial.enabled ? `Start with ${d.trial.credits} free credits, then choose your credit package when you're ready.` : "Search for free, then choose your credit package when you're ready."}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-olive pill-lg">{d.trial.enabled ? "Start Free Trial" : "Create an account"}<ArrowRight size={17} aria-hidden /></a>
            <a href="#packages" className="pill pill-light pill-lg">Explore Packages</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

/** The three packages as rich cards. Every package has the same product; what differs is the balance. */
function PackCards({ d, buy, validity }: { d: PricingData; buy: string; validity: string }) {
  const covers = (p: Priced) =>
    d.email && d.phone ? [`Up to ${n(Math.floor(p.credits / d.email))} email reveals`, `or up to ${n(Math.floor(p.credits / d.phone))} phone reveals`] : ["Reveal contact details, cost shown first"];
  const shared = ["Free searching and previews", "Companies, people and local businesses", "Saved lists for your workspace", d.addons.length ? "Add-on credits at checkout" : "Buy again whenever you need"];
  return (
    <ul className="grid gap-4 lg:grid-cols-3">
      {d.packs.map((p, i) => {
        const rec = i === 1;
        return (
          <li key={p.id} className={cx("relative flex flex-col rounded-[24px] bg-white p-7 shadow-[0_30px_70px_-45px_rgb(48_52_45/0.45)]", rec ? "border-2 border-olive" : "border border-black/10")}>
            {rec && <span className="absolute -top-3 left-7 rounded-full bg-olive px-3 py-1 text-[12px] font-semibold text-cream">Recommended</span>}
            <h3 className="text-[19px] font-bold">{p.name}</h3>
            <p className="mt-1 min-h-[3rem] text-[14.5px] leading-6 text-cream-muted">{BLURB[p.id] ?? ""}</p>
            <div className="mt-5 flex items-end justify-between gap-3 border-b border-black/10 pb-5">
              <p><span className="block text-[34px] font-bold leading-none tracking-[-0.02em] tabular-nums">{aed(p.amountMinor)}</span><span className="mt-1.5 block text-[13px] text-cream-muted">one-time payment</span></p>
              <p className="text-right"><span className="block text-[20px] font-bold leading-none tabular-nums">{n(p.credits)}</span><span className="mt-1.5 block text-[13px] text-cream-muted">credits</span></p>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
              <div className="flex flex-col-reverse"><dt className="text-cream-muted">validity</dt><dd className="text-[14.5px] font-semibold">{d.expiry.mode === "months" ? `${d.expiry.months} months` : d.expiry.mode === "never" ? "No expiry" : expiryWords(d.expiry)}</dd></div>
              <div className="flex flex-col-reverse"><dt className="text-cream-muted">per 1,000 credits</dt><dd className="text-[14.5px] font-semibold tabular-nums">{perThousandText(p.amountMinor, p.credits)}</dd></div>
            </dl>
            <div className="mt-5 rounded-2xl bg-cream/70 p-4">
              <p className="text-[12.5px] font-semibold text-olive-dark">What this covers</p>
              <ul className="mt-2 space-y-1 text-[14px] font-medium">{covers(p).map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <ul className="mt-5 space-y-2 text-[14px]">
              {shared.map((x) => <li key={x} className="flex items-start gap-2.5"><Check size={15} strokeWidth={3} aria-hidden className="mt-0.5 shrink-0 text-olive" />{x}</li>)}
            </ul>
            <div className="mt-auto pt-7">
              {d.checkoutOpen ? <a href={`${buy}?pack=${p.id}`} className={cx("pill w-full justify-center", rec ? "pill-olive" : "pill-light border border-black/15")}>{CTA[p.id] ?? `Get ${p.name}`}<ArrowRight size={15} aria-hidden /></a> : <p className="rounded-full border border-black/15 px-4 py-2.5 text-center text-[13.5px] font-semibold text-black/80">Checkout isn&apos;t open yet</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Two purchases and a trial on one line of months (fictional dates). */
function Timeline({ months, packs, trialDays }: { months: number; packs: Priced[]; trialDays: number }) {
  const a = packs[0];
  const b = packs[1] ?? packs[0];
  const span = months + 8;
  const pos = (dt: Date) => (((dt.getUTCFullYear() - 2027) * 12 + dt.getUTCMonth() + (dt.getUTCDate() - 1) / 30) / span) * 100;
  const fmt = (x: Date) => x.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const rows = [
    { label: `${a.name}, ${n(a.credits)} credits`, from: new Date(Date.UTC(2027, 1, 15)), tone: "bg-olive", trial: false },
    { label: `${b.name}, ${n(b.credits)} credits`, from: new Date(Date.UTC(2027, 6, 1)), tone: "bg-black/70", trial: false },
    { label: `Trial, ${trialDays} days`, from: new Date(Date.UTC(2027, 0, 20)), tone: "bg-olive/40", trial: true },
  ].map((r) => ({ ...r, to: r.trial ? new Date(r.from.getTime() + trialDays * 86_400_000) : addMonths(r.from, months) }));
  const ticks = Array.from({ length: span + 1 }, (_, k) => new Date(Date.UTC(2027, k, 1))).filter((_, k) => k % 3 === 0);
  return (
    <figure className="relative mt-12 overflow-x-auto rounded-[22px] border border-black/10 bg-cream/60 p-6 sm:p-8" tabIndex={0} aria-label="Example: two purchases and a trial, each with its own expiry">
      <div className="min-w-[620px]">
        <div className="relative h-6 border-b border-black/15 text-[12px] font-semibold text-cream-muted">
          {ticks.map((t) => <span key={t.toISOString()} className="absolute -translate-x-1/2" style={{ left: `${pos(t)}%` }}>{t.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" })}</span>)}
        </div>
        <ol className="mt-5 space-y-5">
          {rows.map((r) => (
            <li key={r.label}>
              <p className="text-[14px] font-semibold text-black">{r.label}</p>
              <div className="relative mt-2 h-3 rounded-full bg-black/[0.06]">
                <span className={cx("absolute inset-y-0 rounded-full", r.tone)} style={{ left: `${pos(r.from)}%`, width: `${Math.max(1.2, pos(r.to) - pos(r.from))}%` }} />
              </div>
              <p className="mt-1.5 text-[12.5px] text-cream-muted">{fmt(r.from)} → expires {fmt(r.to)}</p>
            </li>
          ))}
        </ol>
        <figcaption className="mt-6 text-[13px] text-cream-muted">Example dates. Buying the second package didn&apos;t move the first one&apos;s expiry.</figcaption>
      </div>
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
    { q: "Can I add additional credits?", a: d.addons.length ? "Yes. Choose a package, add extra credits in the configurator and pay for both in one payment. You can also buy extra credits on their own in the app." : "Add-on credits aren't available right now. You can buy another package at any time." },
    { q: "What happens when my trial ends?", a: "Unused trial credits expire. Your account stays open, nothing is charged, and you can buy a package whenever you choose." },
    ...(d.email ? [{ q: "How much does an email reveal cost?", a: `${d.email} ${d.email === 1 ? "credit" : "credits"}, shown before you confirm.` }] : []),
    ...(d.phone ? [{ q: "How much does a phone reveal cost?", a: `${d.phone} credits, shown before you confirm.` }] : []),
    { q: "Which payment methods are supported?", a: "Checkout runs on a hosted payment page; the methods shown there are the ones available to you." },
  ];
}
