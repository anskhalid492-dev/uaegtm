"use client";

// The add-on picker inside each pricing card (C-128, founder 2026-12-24: add-ons are part of the package cards,
// not a separate window). Every figure is the database's, passed in by the server; the button carries only the
// two ids into the app, where checkout prices them again and the provider must confirm that exact total before
// any credits are added.
import { ArrowRight, ChevronDown, Plus } from "lucide-react";
import { useId, useState } from "react";
import { cx } from "@/components/ui";
import { aed, totalFor, type Priced } from "@/lib/billing/quote";

const n = (x: number) => x.toLocaleString("en-US");

export function PackChoice({ pack, addons, buyHref, checkoutOpen, cta, primary }: { pack: Priced; addons: Priced[]; buyHref: string; checkoutOpen: boolean; cta: string; primary: boolean }) {
  const [addonId, setAddonId] = useState("");
  const id = useId();
  const addon = addons.find((a) => a.id === addonId) ?? null;
  const t = totalFor(pack, addon);
  const href = `${buyHref}?${new URLSearchParams({ pack: pack.id, ...(addon ? { addon: addon.id } : {}) })}`;
  return (
    <div className="border-t border-black/10 bg-[#FBF8F2] px-7 pb-7 pt-5">
      {addons.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={`${id}-addon`} className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-black"><Plus size={13} aria-hidden className="text-olive" />Add extra credits</label>
            <div className="relative min-w-0 flex-1 sm:max-w-[13.5rem]">
              <select id={`${id}-addon`} value={addonId} onChange={(e) => setAddonId(e.target.value)} className="h-9 w-full appearance-none truncate rounded-full border border-black/15 bg-white pl-3.5 pr-8 text-[13.5px] font-medium text-black focus-visible:outline-2 focus-visible:outline-olive">
                <option value="">No add-on</option>
                {addons.map((a) => <option key={a.id} value={a.id}>+{n(a.credits)} · {aed(a.amountMinor)}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cream-muted" />
            </div>
          </div>
          {/* The total only when an add-on changes it: the package price is already on the card (founder, 2026-12-25). */}
          <p className="mt-3 min-h-[1.75rem]" aria-live="polite">
            {addon && <span className="flex items-baseline justify-between gap-3"><span className="text-[13px] text-cream-muted">Total, {n(t.credits)} credits</span><span className="text-[18px] font-bold tabular-nums text-black">{aed(t.amountMinor)}</span></span>}
          </p>
        </>
      )}
      <div className={addons.length > 0 ? "mt-2" : ""}>
        {checkoutOpen
          ? <a href={href} className={cx("pill w-full justify-center", primary ? "pill-olive" : "pill-light border border-black/15 bg-white")}>{cta}<ArrowRight size={15} aria-hidden /></a>
          : <p className="rounded-full border border-black/15 bg-white px-4 py-2.5 text-center text-[13.5px] font-semibold text-black/80">Checkout isn&apos;t open yet</p>}
      </div>
    </div>
  );
}
