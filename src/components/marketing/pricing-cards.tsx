"use client";

// Pricing page package cards (C-127): base package, the Add-on Credits dropdown and the total, updated as the
// choice changes. Every figure comes from the server (the billing tables); the buttons only carry the pack and
// add-on ids into the app, where checkout prices them again and the provider must confirm that exact total.
import { ArrowRight, Check } from "lucide-react";
import { useId, useState } from "react";
import { cx } from "@/components/ui";
import { aed, perThousandText, totalFor, type Priced } from "@/lib/billing/quote";

export type CardPack = Priced & { blurb: string; cta: string; popular?: boolean; tone: "white" | "olive" | "dark" };

export function PricingCards({ packs, addons, validity, buyHref, checkoutOpen }: { packs: CardPack[]; addons: Priced[]; validity: string; buyHref: string; checkoutOpen: boolean }) {
  return (
    <ul className="grid gap-5 lg:grid-cols-3">
      {packs.map((p) => <Card key={p.id} p={p} addons={addons} validity={validity} buyHref={buyHref} checkoutOpen={checkoutOpen} />)}
    </ul>
  );
}

function Card({ p, addons, validity, buyHref, checkoutOpen }: { p: CardPack; addons: Priced[]; validity: string; buyHref: string; checkoutOpen: boolean }) {
  const [pick, setPick] = useState("");
  const id = useId();
  const addon = addons.find((a) => a.id === pick) ?? null;
  const t = totalFor(p, addon);
  const dark = p.tone === "dark";
  const href = `${buyHref}?${new URLSearchParams({ pack: p.id, ...(addon ? { addon: addon.id } : {}) })}`;
  const sub = dark ? "text-cream/75" : "text-cream-muted";
  const line = dark ? "border-white/15" : "border-black/10";
  return (
    <li className={cx("relative flex flex-col rounded-[28px] p-7", p.tone === "dark" ? "bg-black text-cream" : p.tone === "olive" ? "border-2 border-olive bg-white" : "border border-black/10 bg-white")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className={cx("text-[15px] font-semibold", dark ? "text-sage" : "text-olive")}>{p.name}</h3>
        {p.popular && <span className="rounded-full bg-sage px-2.5 py-0.5 text-[11.5px] font-semibold text-olive-dark">Popular</span>}
      </div>
      <p className="display mt-4 text-[46px] leading-none tabular-nums">{aed(p.amountMinor)}</p>
      <p className={cx("mt-3 tabular-nums", dark ? "display text-[30px] leading-tight text-cream" : "text-[19px] font-semibold text-black")}>{p.credits.toLocaleString("en-US")} credits</p>
      <p className={cx("mt-4 text-[15px] leading-7", sub)}>{p.blurb}</p>
      <ul className={cx("mt-5 space-y-2 border-t pt-5 text-[14px]", line)}>
        {["One-time payment", validity, `${perThousandText(p.amountMinor, p.credits)} per 1,000 credits`].map((x) => (
          <li key={x} className="flex items-center gap-2"><Check size={14} strokeWidth={3} aria-hidden className={dark ? "text-sage" : "text-olive"} />{x}</li>
        ))}
      </ul>

      <div className={cx("mt-6 rounded-2xl p-4", dark ? "bg-white/[0.07] ring-1 ring-white/15" : "bg-cream")}>
        <label htmlFor={id} className="text-[14px] font-semibold">Need more credits?</label>
        <p className={cx("text-[13px]", sub)}>Add extra credits to your package.</p>
        {addons.length ? (
          <select id={id} value={pick} onChange={(e) => setPick(e.target.value)} className={cx("mt-3 h-11 w-full rounded-xl border px-3 text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2", dark ? "border-white/25 bg-black text-cream focus-visible:outline-sage" : "border-black/15 bg-white text-black focus-visible:outline-olive")}>
            <option value="">No additional credits</option>
            {addons.map((a) => <option key={a.id} value={a.id}>+{a.credits.toLocaleString("en-US")} credits, {aed(a.amountMinor)}</option>)}
          </select>
        ) : (
          <p className={cx("mt-3 text-[13px] font-semibold", sub)}>Add-on credits aren&apos;t available right now.</p>
        )}
      </div>

      <dl className="mt-5 space-y-1.5 text-[14px]" aria-live="polite">
        <div className="flex justify-between gap-3"><dt className={sub}>Base package</dt><dd className="tabular-nums">{p.credits.toLocaleString("en-US")} · {aed(p.amountMinor)}</dd></div>
        <div className="flex justify-between gap-3"><dt className={sub}>Add-on credits</dt><dd className="tabular-nums">{addon ? `${addon.credits.toLocaleString("en-US")} · ${aed(addon.amountMinor)}` : "None"}</dd></div>
        <div className={cx("flex justify-between gap-3 border-t pt-2 text-[16px] font-semibold", line)}><dt>Total</dt><dd className="tabular-nums">{t.credits.toLocaleString("en-US")} credits · {aed(t.amountMinor)}</dd></div>
        {addon && <div className={cx("flex justify-between gap-3 text-[12.5px]", sub)}><dt>Per 1,000 credits</dt><dd className="tabular-nums">{perThousandText(t.amountMinor, t.credits)}</dd></div>}
      </dl>

      <div className="mt-auto pt-6">
        {checkoutOpen ? (
          <a href={href} className={cx("pill pill-lg w-full justify-center", dark ? "pill-sage" : p.tone === "olive" ? "pill-olive" : "pill-light border border-black/15")}>{p.cta}<ArrowRight size={17} aria-hidden /></a>
        ) : (
          <p className={cx("rounded-full border px-4 py-3 text-center text-[14px] font-semibold", dark ? "border-white/20 text-cream/80" : "border-black/15 text-cream-muted")}>Checkout isn&apos;t open yet</p>
        )}
      </div>
    </li>
  );
}
