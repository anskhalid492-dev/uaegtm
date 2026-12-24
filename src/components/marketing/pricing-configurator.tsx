"use client";

// The pricing hero's app window (C-128): the app's own "Buy credits" screen, working. Choose a package, add
// extra credits, see the order. Every figure is the database's, passed in by the server; the button carries
// only the two ids into the app, where checkout prices them again and the provider must confirm that exact
// total before any credits are added.
import { ArrowRight, Coins, Plus } from "lucide-react";
import { useId, useState } from "react";
import { cx } from "@/components/ui";
import { aed, perThousandText, totalFor, type Priced } from "@/lib/billing/quote";

const n = (x: number) => x.toLocaleString("en-US");

export function BuyWindow({ packs, addons, buyHref, checkoutOpen, validity }: { packs: Priced[]; addons: Priced[]; buyHref: string; checkoutOpen: boolean; validity: string }) {
  const [packId, setPackId] = useState(packs[1]?.id ?? packs[0]?.id);
  const [addonId, setAddonId] = useState("");
  const id = useId();
  const pack = packs.find((p) => p.id === packId) ?? packs[0];
  if (!pack) return null;
  const addon = addons.find((a) => a.id === addonId) ?? null;
  const t = totalFor(pack, addon);
  const href = `${buyHref}?${new URLSearchParams({ pack: pack.id, ...(addon ? { addon: addon.id } : {}) })}`;
  return (
    <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white text-black shadow-[0_40px_90px_-45px_rgb(48_52_45/0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] px-5 py-4">
        <span className="flex items-center gap-3">
          <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-sage text-olive"><Coins size={17} /></span>
          <span className="text-[15px] font-bold">Buy credits</span>
        </span>
        <span className="text-[12.5px] font-medium text-cream-muted">One-time payment · {validity}</span>
      </div>
      <div className="grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <div className="p-5 sm:p-6">
          <fieldset>
            <legend className="text-[12.5px] font-semibold text-cream-muted">Package</legend>
            <div className="mt-2 divide-y divide-black/[0.07] rounded-xl border border-black/10">
              {packs.map((p, i) => {
                const on = p.id === pack.id;
                return (
                  <label key={p.id} className={cx("relative flex cursor-pointer items-center gap-4 px-4 py-3.5 transition-colors", on ? "bg-sage-faint" : "hover:bg-[#FBF8F2]")}>
                    <input type="radio" name={`${id}-pack`} value={p.id} checked={on} onChange={() => setPackId(p.id)} className="peer sr-only" />
                    <span aria-hidden className={cx("flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-olive", on ? "border-olive" : "border-black/25")}>{on && <span className="size-2 rounded-full bg-olive" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[14.5px] font-semibold">{p.name}{i === 1 && <span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-olive-dark">Recommended</span>}</span>
                      <span className="block text-[12.5px] text-cream-muted">{perThousandText(p.amountMinor, p.credits)} per 1,000 credits</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-[15px] font-bold tabular-nums">{n(p.credits)}</span>
                      <span className="block text-[12.5px] tabular-nums text-cream-muted">credits</span>
                    </span>
                    <span className="w-20 text-right text-[15px] font-semibold tabular-nums">{aed(p.amountMinor)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <fieldset className="mt-5">
            <legend className="flex items-center gap-1.5 text-[12.5px] font-semibold text-cream-muted"><Plus size={12} aria-hidden />Add-on credits</legend>
            {addons.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[null, ...addons].map((a) => {
                  const on = (a?.id ?? "") === addonId;
                  return (
                    <label key={a?.id ?? "none"} className={cx("relative cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-semibold tabular-nums transition-colors", on ? "border-olive bg-olive text-cream" : "border-black/15 hover:border-olive/50")}>
                      <input type="radio" name={`${id}-addon`} value={a?.id ?? ""} checked={on} onChange={() => setAddonId(a?.id ?? "")} className="peer sr-only" />
                      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-olive" />
                      {a ? `+${n(a.credits)} · ${aed(a.amountMinor)}` : "None"}
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-cream-muted">Add-on credits aren&apos;t available right now.</p>
            )}
          </fieldset>
        </div>
        <div className="flex flex-col border-t border-black/[0.08] bg-[#FBF8F2] p-5 sm:p-6 md:border-l md:border-t-0">
          <p className="text-[12.5px] font-semibold text-cream-muted">Your order</p>
          <dl className="mt-3 space-y-2 text-[13.5px]" aria-live="polite">
            <div className="flex justify-between gap-3"><dt className="text-cream-muted">{pack.name}</dt><dd className="tabular-nums">{n(pack.credits)} · {aed(pack.amountMinor)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-cream-muted">Add-on</dt><dd className="tabular-nums">{addon ? `${n(addon.credits)} · ${aed(addon.amountMinor)}` : "None"}</dd></div>
            <div className="flex justify-between gap-3 border-t border-black/10 pt-2"><dt className="text-cream-muted">Total credits</dt><dd className="font-semibold tabular-nums">{n(t.credits)}</dd></div>
          </dl>
          <p className="mt-5 text-[12.5px] font-semibold text-cream-muted">Total payable</p>
          <p className="mt-0.5 text-[30px] font-bold leading-none tabular-nums" aria-live="polite">{aed(t.amountMinor)}</p>
          <div className="mt-auto pt-6">
            {checkoutOpen ? (
              <a href={href} className="pill pill-olive w-full justify-center text-sm">Continue to checkout<ArrowRight size={15} aria-hidden /></a>
            ) : (
              <p className="rounded-full border border-black/15 px-4 py-2.5 text-center text-[13px] font-semibold text-black/80">Checkout isn&apos;t open yet</p>
            )}
            <p className="mt-2 text-center text-[11.5px] text-cream-muted">Checked again at checkout</p>
          </div>
        </div>
      </div>
    </div>
  );
}
