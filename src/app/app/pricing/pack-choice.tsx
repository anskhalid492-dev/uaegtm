"use client";

// A main package with its add-on dropdown (C-127): base, add-on and total shown separately, updated as the
// choice changes. The buy button sends only the pack and add-on ids; the server prices both and the payment
// provider must confirm that total before any credits are added.
import { useId, useState } from "react";
import { BuyPack } from "@/app/app/settings/billing/buy";
import { aed, credits, perThousandText, totalFor, type Priced } from "@/lib/billing/quote";

export function PackChoice({ workspaceId, pack, addons, canBuy, initialAddon }: { workspaceId: string; pack: Priced; addons: Priced[]; canBuy: boolean; initialAddon?: string | null }) {
  const [addonId, setAddonId] = useState(addons.some((a) => a.id === initialAddon) ? initialAddon! : "");
  const id = useId();
  const addon = addons.find((a) => a.id === addonId) ?? null;
  const t = totalFor(pack, addon);
  return (
    <div className="mt-5 space-y-3">
      <div className="rounded-xl border border-line bg-[#f8fbf9] p-3">
        <label htmlFor={id} className="text-[13px] font-semibold">Need more credits?</label>
        <p className="text-xs text-muted">Add extra credits to your package.</p>
        {addons.length ? (
          <select id={id} value={addonId} onChange={(e) => setAddonId(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-line bg-white px-2.5 text-sm focus:border-brand-green focus:outline-none">
            <option value="">No additional credits</option>
            {addons.map((a) => <option key={a.id} value={a.id}>+{a.credits.toLocaleString("en-US")} credits ({aed(a.amountMinor)})</option>)}
          </select>
        ) : (
          <p className="mt-2 text-xs font-medium text-muted">Add-on credits aren&rsquo;t available right now.</p>
        )}
      </div>
      <dl className="space-y-1 text-sm" aria-live="polite">
        <div className="flex justify-between"><dt className="text-muted">Base package</dt><dd className="tabular-nums">{credits(pack.credits)} · {aed(pack.amountMinor)}</dd></div>
        {addon && <div className="flex justify-between"><dt className="text-muted">Add-on credits</dt><dd className="tabular-nums">{credits(addon.credits)} · {aed(addon.amountMinor)}</dd></div>}
        <div className="flex justify-between border-t border-line pt-1.5 font-semibold"><dt>Total</dt><dd className="tabular-nums">{credits(t.credits)} · {aed(t.amountMinor)}</dd></div>
        <div className="flex justify-between text-xs text-muted"><dt>Per 1,000 credits</dt><dd className="tabular-nums">{perThousandText(t.amountMinor, t.credits)}</dd></div>
      </dl>
      {canBuy && <BuyPack key={`${pack.id}:${addonId}`} workspaceId={workspaceId} packId={pack.id} addonPackId={addon?.id ?? null} name={pack.name} label={addon ? `Buy ${pack.name} + ${addon.credits.toLocaleString("en-US")} credits` : `Buy ${pack.name}`} full />}
    </div>
  );
}
