// Price arithmetic for display (C-127): pack + optional add-on, totals and price per 1,000 credits. Pages use
// it to show what checkout will charge; checkout itself recomputes from the database (orders.ts) and the
// provider must confirm that exact amount, so a figure here can never change what is charged.

export type Priced = { id: string; name: string; credits: number; amountMinor: number };

/** AED from fils: "AED 99", "AED 24.90". */
export const aed = (minor: number) =>
  `AED ${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Price per 1,000 credits, in fils, rounded to the nearest fils. */
export const perThousandMinor = (amountMinor: number, credits: number) => Math.round((amountMinor * 1000) / credits);

/** "AED 28.29" per 1,000 credits, always with two decimals. */
export const perThousandText = (amountMinor: number, credits: number) => `AED ${(perThousandMinor(amountMinor, credits) / 100).toFixed(2)}`;

export type Total = { credits: number; amountMinor: number; addon: Priced | null };

/** A pack with an optional add-on: total credits and total amount. */
export function totalFor(base: Priced, addon: Priced | null): Total {
  return { credits: base.credits + (addon?.credits ?? 0), amountMinor: base.amountMinor + (addon?.amountMinor ?? 0), addon };
}

export const credits = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "credit" : "credits"}`;
