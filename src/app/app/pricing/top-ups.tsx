"use client";

// Top-up picker: choose one pack, then the same one-time checkout as the main packages.
import { useState } from "react";
import { cx } from "@/components/ui";
import { BuyPack } from "@/app/app/settings/billing/buy";

const aed = (minor: number) => `AED ${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function TopUps({ workspaceId, canBuy, packs }: { workspaceId: string; canBuy: boolean; packs: { id: string; name: string; credits: number; amountMinor: number }[] }) {
  const [pick, setPick] = useState(packs[0]?.id ?? "");
  const chosen = packs.find((p) => p.id === pick);
  return (
    <div className="mt-4">
      <fieldset>
        <legend className="sr-only">Choose a top-up</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {packs.map((p) => (
            <label key={p.id} className={cx("relative cursor-pointer rounded-xl border p-3 text-center transition-colors motion-reduce:transition-none", pick === p.id ? "border-forest bg-[#ecf6f0] ring-1 ring-forest" : "border-line hover:border-mint-line hover:bg-mint")}>
              <input type="radio" name="topup" value={p.id} checked={pick === p.id} onChange={() => setPick(p.id)} className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-xl opacity-0" />
              <span className="block text-[17px] font-bold tabular-nums">{p.credits.toLocaleString("en-US")}</span>
              <span className="block text-xs text-muted">credits</span>
              <span className="mt-1 block text-sm font-semibold tabular-nums">{aed(p.amountMinor)}</span>
              <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-green" />
            </label>
          ))}
        </div>
      </fieldset>
      {chosen && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f6faf7] px-4 py-3">
          <p className="text-sm">
            <strong className="tabular-nums">{chosen.credits.toLocaleString("en-US")} credits</strong> for <strong className="tabular-nums">{aed(chosen.amountMinor)}</strong>, one-time payment
          </p>
          {canBuy && <BuyPack key={chosen.id} workspaceId={workspaceId} packId={chosen.id} name={chosen.name} label={`Buy ${chosen.credits.toLocaleString("en-US")} credits`} />}
        </div>
      )}
    </div>
  );
}
