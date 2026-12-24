// Public pricing page (C-127, /pricing). Every price, credit amount, add-on, expiry rule, reveal cost and the
// trial's availability is read from the database by the route (billing_packs / billing_prices, credit
// policies, trial settings, credit prices), so this page can't disagree with checkout. Trial switched off →
// "Free trial currently unavailable." with no activation button; checkout closed → no buy buttons.
import { ArrowRight, Check, CircleHelp, Minus } from "lucide-react";
import { cx } from "@/components/ui";
import { aed, type Priced } from "@/lib/billing/quote";
import { copyFor } from "@/lib/marketing/inventory";
import { addMonths, expiryWords, type ExpiryRule } from "@/lib/credits/settings";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, WRAP } from "./kit";
import { PricingCards, type CardPack } from "./pricing-cards";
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

const LOOK: Record<string, Pick<CardPack, "blurb" | "cta" | "popular" | "tone">> = {
  pack_starter: { blurb: "For individuals and smaller teams getting started with UAE business prospecting.", cta: "Get Starter", tone: "white" },
  pack_growth: { blurb: "For growing sales teams and agencies building targeted prospect lists.", cta: "Choose Growth", popular: true, tone: "olive" },
  pack_business: { blurb: "For high-volume prospecting, extensive business research and larger teams.", cta: "Get Business", tone: "dark" },
};

const n = (x: number) => x.toLocaleString("en-US");

export function PricingPage({ app, contactEmail, d }: { app: string; contactEmail: string; d: PricingData }) {
  const copy = copyFor("pricing");
  const signUp = `${app}/sign-up`;
  const buy = `${app}/app/pricing`;
  const months = d.expiry.mode === "months" ? d.expiry.months : null;
  const validity = d.expiry.mode === "never" ? "Credits don't expire" : `Valid ${expiryWords(d.expiry).replace(" after purchase", "")}`;
  const cards: CardPack[] = d.packs.map((p) => ({ ...p, ...(LOOK[p.id] ?? { blurb: "", cta: `Get ${p.name}`, tone: "white" as const }) }));
  const biggest = [...d.packs].sort((a, b) => b.credits - a.credits)[0];
  const faqs = pricingFaqs(d, contactEmail);
  const ld = { "@context": "https://schema.org", "@type": "Product", name: "UAEGTM credits", brand: { "@type": "Brand", name: "UAEGTM" }, offers: d.packs.map((p) => ({ "@type": "Offer", name: `${p.name}: ${n(p.credits)} credits`, price: (p.amountMinor / 100).toFixed(2), priceCurrency: "AED", url: `${SITE}${copy.path}` })) };

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Pricing", url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(faqs)} />
      {d.packs.length > 0 && <JsonLd data={ld} />}

      {/* Hero */}
      <section className="pb-16 pt-10 md:pb-24 md:pt-14">
        <div className={cx(WRAP, "text-center")}>
          <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Pricing" }]} /></div>
          <h1 className="display mx-auto mt-6 max-w-[16ch] text-balance text-[44px] leading-[1.02] sm:text-[60px] lg:text-[76px]"><Painted text={copy.h1} mark="Start free." /></h1>
          <p className="mx-auto mt-6 max-w-[40rem] text-[17px] leading-8 text-cream-muted md:text-lg">
            {d.trial.enabled ? `Explore UAEGTM with ${d.trial.credits} free credits. ` : ""}Buy credits whenever you need them, add extra credits to your package{months ? `, and use your purchased balance within ${months} months` : ""}.
          </p>
          <ul className="mx-auto mt-7 flex max-w-[48rem] flex-wrap justify-center gap-y-2 text-[14px] font-semibold text-black">
            {[d.trial.enabled ? `${d.trial.credits} free trial credits` : null, "One-time payments", months ? `Credits valid for ${months} months` : d.expiry.mode === "never" ? "Credits don't expire" : null, "No monthly subscription"].filter(Boolean).map((x, i) => (
              <li key={x} className={cx("px-4", i > 0 && "border-l border-black/20")}>{x}</li>
            ))}
          </ul>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            {d.trial.enabled ? <a href={signUp} className="pill pill-olive pill-lg">Start Free Trial<ArrowRight size={17} aria-hidden /></a> : null}
            <a href="#packages" className={cx("pill pill-lg", d.trial.enabled ? "pill-light" : "pill-olive")}>Explore Pricing{d.trial.enabled ? null : <ArrowRight size={17} aria-hidden />}</a>
          </div>
          <div className="mx-auto mt-14 max-w-[760px] text-left"><BalanceShot d={d} /></div>
        </div>
      </section>

      {/* Free trial */}
      <section aria-labelledby="trial-title" className="bg-olive py-20 text-cream md:py-24">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center")}>
          <div>
            <Eyebrow dark>Free trial</Eyebrow>
            <h2 id="trial-title" className="display mt-5 max-w-[16ch] text-[38px] md:text-[54px]">Try UAEGTM before spending <Mark dark>a dirham.</Mark></h2>
            <p className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream/85">Explore UAEGTM, understand the prospecting workflow and experience the platform before purchasing a credit package.</p>
            <dl className="mt-10 grid max-w-[34rem] grid-cols-3 border-y border-white/20">
              {[["Price", "AED 0"], ["Credits", n(d.trial.credits)], ["Duration", `${d.trial.days} days`]].map(([k, v], i) => (
                <div key={k} className={cx("py-5", i > 0 && "border-l border-white/20 pl-5")}><dt className="text-[13px] font-semibold text-sage">{k}</dt><dd className="display mt-1 text-[30px] leading-none md:text-[38px]">{v}</dd></div>
              ))}
            </dl>
          </div>
          <div>
            <ol className="border-t border-white/20">
              {["Create an account and workspace.", "Activate your eligible trial.", `Explore the platform using your ${d.trial.credits} credits.`].map((x, i) => (
                <li key={x} className="flex items-center gap-4 border-b border-white/20 py-4 text-[16px]"><span aria-hidden className="w-6 font-mono text-[13px] text-sage">{String(i + 1).padStart(2, "0")}</span>{x}</li>
              ))}
            </ol>
            <ul className="mt-6 space-y-2 text-[14.5px] text-cream/85">
              {["No paid package required to start the trial", "No automatic paid conversion", `Trial credits expire at the end of the ${d.trial.days}-day trial`].map((x) => <li key={x} className="flex items-center gap-2"><Check size={14} strokeWidth={3} aria-hidden className="text-sage" />{x}</li>)}
            </ul>
            <div className="mt-8">
              {d.trial.enabled ? (
                <div className="flex flex-wrap items-center gap-4"><a href={signUp} className="pill pill-sage pill-lg">Start Free Trial<ArrowRight size={17} aria-hidden /></a><span className="text-[15px] font-medium text-cream/85">Explore first. Decide later.</span></div>
              ) : (
                <p className="rounded-2xl border border-white/20 px-5 py-4 text-[15px] font-semibold">Free trial currently unavailable.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Packages */}
      <section id="packages" aria-labelledby="packages-title" className="scroll-mt-24 py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Credit packages</Eyebrow>
          <h2 id="packages-title" className={cx(H2, "mt-5 max-w-[18ch]")}>Three packages. <Mark>One-time payments.</Mark></h2>
          <p className="mt-5 max-w-[40rem] text-[16.5px] leading-8 text-cream-muted">Every package gets the same product. The difference is how many credits you hold. Add extra credits to any package before you pay.</p>
          <div className="mt-12">
            {cards.length ? <PricingCards packs={cards} addons={d.addons} validity={validity} buyHref={buy} checkoutOpen={d.checkoutOpen} /> : <p className="rounded-2xl border border-black/10 bg-white p-6 text-[15px]">Credit packages aren&apos;t available right now.</p>}
          </div>
          {!d.checkoutOpen && cards.length > 0 && <p className="mt-5 text-[14px] text-cream-muted">Checkout isn&apos;t open yet. Prices are shown so you can plan; nothing can be bought from this page until it opens.</p>}
        </div>
      </section>

      {/* Pay as you go */}
      <section aria-labelledby="payg-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Eyebrow>Pay as you go</Eyebrow>
              <h2 id="payg-title" className={cx(H2, "mt-5 max-w-[17ch]")}>Use credits when you need them. <Mark>Buy more when you run low.</Mark></h2>
            </div>
            <p className="text-[17px] leading-8 text-cream-muted lg:pt-14">UAEGTM is built around one-time credit purchases. Choose a package, add extra credits if you need them, and use your balance without a monthly subscription. Nothing renews on its own.</p>
          </div>
          <div className="mt-14 grid border-t border-black/15 md:grid-cols-2">
            {([["A subscription model", ["Recurring billing", "A fixed payment cycle", "A monthly commitment"], false], ["UAEGTM", ["One-time credit purchases", "Optional additional credits", months ? `${months}-month credit validity` : d.expiry.mode === "never" ? "Credits that don't expire" : `Credits that ${expiryWords(d.expiry)}`, "No mandatory monthly payment"], true]] as const).map(([t, items, us], i) => (
              <div key={t} className={cx("py-8", i > 0 && "md:border-l md:border-black/15 md:pl-10", i === 0 && "md:pr-10")}>
                <h3 className={cx("text-[18px] font-semibold", us ? "text-olive" : "text-black")}>{t}</h3>
                <ul className="mt-4 divide-y divide-black/10">
                  {items.map((x) => <li key={x} className="flex items-center gap-3 py-3 text-[16px]"><span aria-hidden className={cx("flex size-5 items-center justify-center rounded-full", us ? "bg-olive text-cream" : "border border-black/25 text-black/60")}>{us ? <Check size={11} strokeWidth={3} /> : <Minus size={11} />}</span>{x}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Expiry */}
      <section aria-labelledby="expiry-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16")}>
          <div>
            <Eyebrow>Credit expiry</Eyebrow>
            <h2 id="expiry-title" className={cx(H2, "mt-5 max-w-[16ch]")}>
              {months ? <>Your purchased credits stay available for <Mark>{months} months.</Mark></> : d.expiry.mode === "never" ? <>Your purchased credits <Mark>don&apos;t expire.</Mark></> : <>Purchased credits <Mark>{expiryWords(d.expiry)}.</Mark></>}
            </h2>
            <p className="mt-5 max-w-[32rem] text-[17px] leading-8 text-cream-muted">{months ? `Purchased credits remain valid for ${months} months from their purchase date, so you can use them across your prospecting work.` : "Each purchase keeps the expiry it was given when it was bought."}</p>
            <ul className="mt-8 divide-y divide-black/10 border-y border-black/10">
              {["Each purchase has its own expiry date, set when it's paid", "A new purchase never changes the date of an older one", "Expired credits can't be spent", `Trial credits follow their own ${d.trial.days}-day expiry`, "Nothing is bought or renewed when credits expire", "Your balance and each expiry date show on Credits & usage"].map((x) => <li key={x} className="flex items-center gap-3 py-3 text-[15.5px]"><Check size={15} strokeWidth={3} aria-hidden className="shrink-0 text-olive" />{x}</li>)}
            </ul>
          </div>
          {months && <ExpiryTimeline months={months} packs={d.packs} />}
        </div>
      </section>

      {/* How credits work */}
      <section aria-labelledby="credits-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>How credits work</Eyebrow>
          <h2 id="credits-title" className={cx(H2, "mt-5 max-w-[16ch]")}>Every credit has <Mark>a clear purpose.</Mark></h2>
          {d.email && d.phone ? (
            <>
              <dl className="mt-12 grid max-w-[40rem] grid-cols-2 border-y border-black/15">
                {[["Reveal an email", d.email], ["Reveal a phone number", d.phone]].map(([k, v], i) => (
                  <div key={k as string} className={cx("py-6", i > 0 && "border-l border-black/15 pl-6")}><dt className="text-[14px] font-semibold text-cream-muted">{k}</dt><dd className="display mt-1 text-[36px] leading-none">{v} {v === 1 ? "credit" : "credits"}</dd></div>
                ))}
              </dl>
              <div tabIndex={0} role="region" aria-label="What each package covers" className="relative mt-10 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <caption className="sr-only">Most reveals each package covers, if all credits go to one kind of reveal</caption>
                  <thead><tr className="border-b border-black/15 text-[13px] text-cream-muted">{["Package", "Credits", "Up to, email reveals only", "Up to, phone reveals only"].map((h) => <th key={h} scope="col" className="py-3 pr-6 font-semibold">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-black/10 text-[15.5px]">
                    {d.packs.map((p) => <tr key={p.id}><th scope="row" className="py-4 pr-6 font-semibold">{p.name}</th><td className="py-4 pr-6 tabular-nums">{n(p.credits)}</td><td className="py-4 pr-6 tabular-nums">{n(Math.floor(p.credits / d.email!))}</td><td className="py-4 pr-6 tabular-nums">{n(Math.floor(p.credits / d.phone!))}</td></tr>)}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-[13.5px] text-cream-muted">Theoretical maximums, assuming every credit goes to that one kind of reveal. Searching and previewing results use no credits. A detail your workspace already revealed is never charged again.</p>
            </>
          ) : (
            <p className="mt-8 max-w-[40rem] text-[16.5px] leading-8 text-cream-muted">Credits are used when you reveal a contact detail. The cost of each reveal is shown in the app before you confirm it.</p>
          )}
        </div>
      </section>

      {/* Comparison */}
      <section aria-labelledby="compare-title" className="py-20 md:py-28">
        <div className={WRAP}>
          <Eyebrow>Compare</Eyebrow>
          <h2 id="compare-title" className={cx(H2, "mt-5")}>Choose your <Mark>credit balance.</Mark></h2>
          <div tabIndex={0} role="region" aria-label="Package comparison" className="relative mt-12 overflow-x-auto rounded-[22px] border border-black/10 bg-white">
            <table className="w-full min-w-[720px] text-left">
              <caption className="sr-only">Free trial and credit packages compared</caption>
              <thead><tr className="border-b border-black/10 bg-[#FBF8F2]"><td className="px-5 py-4" />{["Free trial", ...d.packs.map((p) => p.name)].map((h) => <th key={h} scope="col" className="px-5 py-4 text-right text-[14px] font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-black/[0.07] text-[15px]">
                {([
                  ["Price", "AED 0", ...d.packs.map((p) => aed(p.amountMinor))],
                  ["Base credits", n(d.trial.credits), ...d.packs.map((p) => n(p.credits))],
                  ["Payment", "Free", ...d.packs.map(() => "One-time")],
                  ["Validity", `${d.trial.days} days`, ...d.packs.map(() => (months ? `${months} months` : d.expiry.mode === "never" ? "No expiry" : expiryWords(d.expiry)))],
                  ["Add-on credits", "No", ...d.packs.map(() => (d.addons.length ? "Available" : "Not available yet"))],
                  ["Subscription", "No", ...d.packs.map(() => "No")],
                ] as string[][]).map(([k, ...v]) => (
                  <tr key={k}><th scope="row" className="px-5 py-4 font-semibold">{k}</th>{v.map((x, i) => <td key={i} className="px-5 py-4 text-right tabular-nums">{x}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          {!d.trial.enabled && <p className="mt-4 text-[13.5px] text-cream-muted">Free trial currently unavailable.</p>}
        </div>
      </section>

      {/* Largest package */}
      {biggest && (
        <section aria-labelledby="business-title" className="bg-black py-20 text-cream md:py-28">
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center")}>
            <div>
              <Eyebrow dark>{biggest.name}</Eyebrow>
              <h2 id="business-title" className="display mt-5 max-w-[17ch] text-[38px] md:text-[54px]">More prospecting. Less worrying about <Mark dark>your credit balance.</Mark></h2>
              <p className="mt-5 max-w-[32rem] text-[17px] leading-8 text-cream/80">For teams with larger prospecting needs, {biggest.name} gives you the biggest credit balance in one purchase.</p>
              {d.checkoutOpen && <a href={`${buy}?pack=${biggest.id}`} className="pill pill-sage pill-lg mt-8">{LOOK[biggest.id]?.cta ?? `Get ${biggest.name}`}<ArrowRight size={17} aria-hidden /></a>}
            </div>
            <dl className="border-t border-white/20">
              {[["Credits", n(biggest.credits)], ["Price", aed(biggest.amountMinor)], ["Payment", "One-time purchase"], ["Validity", months ? `${months} months` : d.expiry.mode === "never" ? "No expiry" : expiryWords(d.expiry)], ["Add-on credits", d.addons.length ? "Available at checkout" : "Not available yet"]].map(([k, v], i) => (
                <div key={k} className="flex items-baseline justify-between gap-4 border-b border-white/20 py-4"><dt className="text-[14px] font-semibold text-sage">{k}</dt><dd className={cx("tabular-nums", i === 0 ? "display text-[44px] leading-none" : "text-[17px] font-semibold")}>{v}</dd></div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>Questions about <Mark>pricing</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[16px] leading-7 text-cream-muted">Something else? Email <a href={`mailto:${contactEmail}`} className="font-semibold text-olive underline underline-offset-4">{contactEmail}</a>.</p>
          </div>
          <FaqList items={faqs} />
        </div>
      </section>

      {/* Closing */}
      <section aria-labelledby="final-title" className="bg-olive py-24 text-cream md:py-28">
        <div className={cx(WRAP, "text-center")}>
          <h2 id="final-title" className="display mx-auto max-w-[17ch] text-balance text-[42px] md:text-[64px]">Find your next UAE customer. <Mark dark>Start on your terms.</Mark></h2>
          <p className="mx-auto mt-6 max-w-[34rem] text-[17px] leading-8 text-cream/85">{d.trial.enabled ? `Get ${d.trial.credits} free credits to explore UAEGTM, then choose a package and add more credits whenever your prospecting grows.` : "Choose a package, and add more credits whenever your prospecting grows."}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-sage pill-lg">{d.trial.enabled ? "Start Free Trial" : "Create an account"}<ArrowRight size={17} aria-hidden /></a>
            <a href="#packages" className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">View Credit Packages</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

/** The app's credit balance, the way Credits & usage shows it (fictional workspace). */
function BalanceShot({ d }: { d: PricingData }) {
  const [a, b] = [d.packs[0], d.packs[1] ?? d.packs[0]];
  if (!a) return null;
  const at1 = new Date(Date.UTC(2027, 2, 15));
  const at2 = new Date(Date.UTC(2027, 5, 2));
  const date = (x: Date) => x.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const exp = (x: Date) => (d.expiry.mode === "months" ? date(addMonths(x, d.expiry.months)) : d.expiry.mode === "never" ? "No expiry" : "Set at purchase");
  return (
    <div className="overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-[0_40px_90px_-45px_rgb(48_52_45/0.55)]">
      <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-4">
        <span className="text-[15px] font-bold">Credits &amp; usage</span>
        <span className="rounded-full border border-black/10 px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted">Demonstration data</span>
      </div>
      <div className="grid gap-0 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="border-b border-black/[0.08] p-5 sm:border-b-0 sm:border-r">
          <p className="text-[12.5px] font-semibold text-cream-muted">Available credits</p>
          <p className="display mt-1 text-[40px] leading-none tabular-nums">{n(a.credits + b.credits - 1240)}</p>
          <p className="mt-2 text-[12.5px] text-cream-muted">Purchased, across two purchases</p>
        </div>
        <ul className="divide-y divide-black/[0.06] text-[13px]">
          {[[a, at1, 1240], [b, at2, 0]].map(([p, at, used]) => {
            const pk = p as Priced;
            return (
              <li key={`${pk.id}-${(at as Date).toISOString()}`} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <span><span className="block font-semibold text-black">{pk.name} · {n(pk.credits)} credits</span><span className="block text-cream-muted">Bought {date(at as Date)}{(used as number) ? ` · ${n(used as number)} used` : ""}</span></span>
                <span className="text-right"><span className="block text-[11.5px] text-cream-muted">Expires</span><span className="block font-semibold tabular-nums">{exp(at as Date)}</span></span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Two example purchases on one line, each with its own expiry (fictional dates). */
function ExpiryTimeline({ months, packs }: { months: number; packs: Priced[] }) {
  const a = packs[0];
  const b = packs[1] ?? packs[0];
  if (!a) return null;
  const date = (x: Date) => x.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const rows = [[a, new Date(Date.UTC(2027, 2, 15))], [b, new Date(Date.UTC(2027, 8, 1))]] as const;
  return (
    <figure className="rounded-[26px] border border-black/10 bg-white p-7 lg:mt-14">
      <figcaption className="text-[13px] font-semibold text-cream-muted">Example: two purchases, two expiry dates</figcaption>
      <ol className="mt-6 space-y-6 border-l border-black/15 pl-6">
        {rows.map(([p, at]) => (
          <li key={at.toISOString()} className="relative">
            <span aria-hidden className="absolute -left-[31px] top-1 size-3 rounded-full bg-olive ring-4 ring-white" />
            <p className="text-[15px] font-semibold text-black">{p.name}, bought {date(at)}</p>
            <p className="mt-1 text-[14px] text-cream-muted">{n(p.credits)} credits, valid until <span className="font-semibold text-black">{date(addMonths(at, months))}</span></p>
          </li>
        ))}
      </ol>
      <p className="mt-6 flex items-start gap-2 text-[13.5px] text-cream-muted"><CircleHelp size={15} aria-hidden className="mt-0.5 shrink-0 text-olive" />The second purchase doesn&apos;t move the first one&apos;s date.</p>
    </figure>
  );
}

function pricingFaqs(d: PricingData, contactEmail: string) {
  const m = d.expiry.mode === "months" ? d.expiry.months : null;
  const life = m ? `Purchased credits are valid for ${m} months from their purchase date.` : d.expiry.mode === "never" ? "Purchased credits don't expire." : `Purchased credits ${expiryWords(d.expiry)}.`;
  return [
    { q: "Is UAEGTM free to try?", a: d.trial.enabled ? `Yes. Eligible new accounts get ${d.trial.credits} free credits for ${d.trial.days} days, at AED 0. No payment method is needed.` : `The free trial (${d.trial.credits} credits for ${d.trial.days} days, at AED 0) is currently unavailable. Searching and previewing results never cost credits.` },
    { q: "Do I need a subscription?", a: "No. Credits are bought with one-time payments. There is no monthly subscription and nothing renews on its own." },
    { q: "How long do purchased credits last?", a: life },
    { q: "Do all my credits expire on the same date?", a: m ? "No. Each purchase has its own expiry date, based on the date it was paid. Buying again never changes the date of credits you already hold." : "Each purchase keeps the expiry it was given when it was bought; a new purchase never changes an older one." },
    { q: "What happens when my trial ends?", a: "Unused trial credits expire at the end of the trial. Your account stays open and nothing is charged; you can buy a package whenever you choose." },
    { q: "Can I add more credits to my package?", a: d.addons.length ? "Yes. Choose add-on credits from the dropdown on a package. You pay for the package and the add-on in one payment, and the total is shown before you pay." : "Add-on credits aren't available right now. When they are, you'll choose them from a dropdown on each package and pay for both in one payment." },
    { q: "Can I buy more credits later?", a: d.addons.length ? "Yes. Buy another package at any time, or buy additional credits on their own from the Pricing page in the app." : "Yes. Buy another package at any time." },
    ...(d.email ? [{ q: "How much does an email reveal cost?", a: `${d.email} ${d.email === 1 ? "credit" : "credits"}. The cost is shown before you confirm, and a detail your workspace already revealed isn't charged again.` }] : []),
    ...(d.phone ? [{ q: "How much does a phone reveal cost?", a: `${d.phone} credits. As with emails, the cost is shown before you confirm.` }] : []),
    { q: "Can I use my credits across my workspace?", a: "Yes. Credits belong to the workspace, so everyone in it spends from the same balance. Owners can set monthly limits for members." },
    { q: "What happens if my credits expire?", a: "Expired credits leave your balance and can't be spent. Nothing is bought or renewed automatically." },
    { q: "Can I get a refund?", a: `We don't publish a standard refund policy yet. If something went wrong with a purchase, email ${contactEmail} and we'll look at it.` },
    { q: "Which payment methods are supported?", a: "Checkout runs on a hosted payment page. The payment methods shown there are the ones available to you." },
  ];
}
