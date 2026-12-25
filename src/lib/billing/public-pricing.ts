// The public pricing figures (C-127), read fresh from the database: packs, add-ons, reveal prices, trial and
// expiry. One loader for every page that shows them (/pricing, Help Center articles), so they always agree
// with what checkout charges.
import { listPacks } from "@/lib/billing/packs";
import type { Priced } from "@/lib/billing/quote";
import { billingGate, getBilling } from "@/lib/billing/settings";
import { currentPrice } from "@/lib/credits/prices";
import { DEFAULT_POLICIES, DEFAULT_TRIAL, getPolicies, getTrialSettings, type ExpiryRule } from "@/lib/credits/settings";
import type { Db } from "@/lib/db/types";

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

export const EMPTY_PRICING: PricingData = { trial: { enabled: false, credits: DEFAULT_TRIAL.credits, days: DEFAULT_TRIAL.expiryDays }, packs: [], addons: [], expiry: DEFAULT_POLICIES.sources.purchase.expiry, email: null, phone: null, checkoutOpen: false };

export async function loadPricing(core: Db | undefined, appEnv: string | undefined): Promise<PricingData> {
  if (!core) return EMPTY_PRICING;
  const [packs, trial, policies, billing, email, phone] = await Promise.all([listPacks(core, { activeOnly: true }), getTrialSettings(core), getPolicies(core), getBilling(core), currentPrice(core, "b2b.email_reveal"), currentPrice(core, "b2b.phone_reveal")]);
  const priced = (catalog: "main" | "topup") => packs.filter((p) => p.catalog === catalog && p.price).map((p) => ({ id: p.id, name: p.name, credits: p.credits, amountMinor: p.price!.amountMinor }));
  return {
    trial: { enabled: trial.enabled, credits: trial.credits, days: trial.expiryDays },
    packs: priced("main"),
    addons: priced("topup"),
    expiry: policies.sources.purchase.expiry,
    email: email?.price.enabled ? email.price.credits : null,
    phone: phone?.price.enabled ? phone.price.credits : null,
    checkoutOpen: billingGate(billing, appEnv, billing.defaultProvider).ok,
  };
}
