// Shared route helpers for the marketing landing pages (C-105): metadata from the content inventory, the
// page from its template. Product routes are two lines each; industries and professionals use one dynamic
// route per group, limited to the pages in the site map (anything else is a 404).
import { IntegrationsPage, McpPage } from "@/components/marketing/integrations-page";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { LocationPage } from "@/components/marketing/audience-pages";
import { ProfessionalPage } from "@/components/marketing/professional-page";
import { IndustryPage } from "@/components/marketing/industry-page";
import { OpportunityPage } from "@/components/marketing/opportunity-page";
import { FunnelPage } from "@/components/marketing/funnel-page";
import { IndustriesIndex, LocationsIndex, ProfessionalsIndex } from "@/components/marketing/index-pages";
import { ProductPage } from "@/components/marketing/product-page";
import { UseCasePage, UseCasesIndex } from "@/components/marketing/use-case-page";
import { PricingPage, type PricingData } from "@/components/marketing/pricing-page";
import { listPacks } from "@/lib/billing/packs";
import { billingGate, getBilling } from "@/lib/billing/settings";
import { currentPrice } from "@/lib/credits/prices";
import { DEFAULT_POLICIES, DEFAULT_TRIAL, getPolicies, getTrialSettings } from "@/lib/credits/settings";
import type { Db } from "@/lib/db/types";
import { appBase } from "@/lib/hosts";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { industryFor, INDUSTRY_CONTENT } from "./industries";
import { funnelFor } from "./funnel";
import { copyFor } from "./inventory";
import { locationFor, LOCATION_CONTENT } from "./locations";
import { productFor, type ProductContent } from "./products";
import { professionalFor, PROFESSIONAL_CONTENT } from "./professionals";
import { findUseCase, USE_CASES } from "./use-cases";

export function pageMetadata(key: string): Metadata {
  const c = copyFor(key);
  const og = { type: "website" as const, url: c.path, siteName: "UAEGTM", title: c.seoTitle, description: c.meta, images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: `UAEGTM: ${c.h1}` }] };
  return { title: { absolute: c.seoTitle }, description: c.meta, alternates: { canonical: c.path }, openGraph: og, twitter: { card: "summary_large_image", title: c.seoTitle, description: c.meta, images: ["/brand/og-image.png"] } };
}
export const productMetadata = (key: ProductContent["key"]) => pageMetadata(key);

async function site() {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB?: Db }).DB;
  return { app: appBase(env), contactEmail: core ? await getContactEmail(core) : DEFAULT_CONTACT_EMAIL };
}

export async function renderProduct(key: ProductContent["key"]) {
  // Pages upgraded to the full funnel (C-106) use it; the rest keep the ten-section template until rolled out.
  const funnel = funnelFor(key);
  if (funnel) return <FunnelPage funnel={funnel} product={productFor(key)} {...await site()} />;
  return <ProductPage content={productFor(key)} {...await site()} />;
}

const slug = (key: string) => copyFor(key).path.split("/").pop()!;
export const industrySlugs = () => INDUSTRY_CONTENT.map((i) => ({ industry: slug(i.key) }));
export const professionalSlugs = () => PROFESSIONAL_CONTENT.map((p) => ({ role: slug(p.key) }));
export const industryKey = (s: string) => INDUSTRY_CONTENT.find((i) => slug(i.key) === s)?.key;
export const professionalKey = (s: string) => PROFESSIONAL_CONTENT.find((p) => slug(p.key) === s)?.key;

export async function renderIndustry(key: string) {
  return <IndustryPage content={industryFor(key)} {...await site()} />;
}
export async function renderProfessional(key: string) {
  return <ProfessionalPage content={professionalFor(key)} {...await site()} />;
}

export const locationSlugs = () => LOCATION_CONTENT.map((l) => ({ emirate: slug(l.key) }));
export const locationKey = (s: string) => LOCATION_CONTENT.find((l) => slug(l.key) === s)?.key;
export async function renderLocation(key: string) {
  return <LocationPage content={locationFor(key)} {...await site()} />;
}

/** Index pages behind the menu's "View all" links (C-114). */
export async function renderIndex(key: "industries" | "professionals" | "locations") {
  const Page = { industries: IndustriesIndex, professionals: ProfessionalsIndex, locations: LocationsIndex }[key];
  return <Page {...await site()} />;
}

/** The Opportunity Finder marketing page (C-120). */
export async function renderOpportunity() {
  return <OpportunityPage {...await site()} />;
}

// Use case pages (C-126): one dynamic route, limited to the use cases in the site map.
export const caseSlugs = () => USE_CASES.map((u) => ({ useCase: u.key }));
export const caseKey = (s: string) => findUseCase(s)?.key;
export async function renderUseCase(key: string) {
  return <UseCasePage u={findUseCase(key)!} {...await site()} />;
}
export async function renderIntegrations() {
  return <IntegrationsPage {...await site()} />;
}
export async function renderMcp() {
  return <McpPage {...await site()} />;
}

export async function renderUseCases() {
  return <UseCasesIndex {...await site()} />;
}

// Public pricing (C-127): everything from the database at request time, never hardcoded.
export async function renderPricing() {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB?: Db }).DB;
  const appEnv = (env as unknown as { APP_ENV?: string }).APP_ENV;
  let d: PricingData = { trial: { enabled: false, credits: DEFAULT_TRIAL.credits, days: DEFAULT_TRIAL.expiryDays }, packs: [], addons: [], expiry: DEFAULT_POLICIES.sources.purchase.expiry, email: null, phone: null, checkoutOpen: false };
  if (core) {
    const [packs, trial, policies, billing, email, phone] = await Promise.all([listPacks(core, { activeOnly: true }), getTrialSettings(core), getPolicies(core), getBilling(core), currentPrice(core, "b2b.email_reveal"), currentPrice(core, "b2b.phone_reveal")]);
    const priced = (catalog: "main" | "topup") => packs.filter((p) => p.catalog === catalog && p.price).map((p) => ({ id: p.id, name: p.name, credits: p.credits, amountMinor: p.price!.amountMinor }));
    d = {
      trial: { enabled: trial.enabled, credits: trial.credits, days: trial.expiryDays },
      packs: priced("main"),
      addons: priced("topup"),
      expiry: policies.sources.purchase.expiry,
      email: email?.price.enabled ? email.price.credits : null,
      phone: phone?.price.enabled ? phone.price.credits : null,
      checkoutOpen: billingGate(billing, appEnv, billing.defaultProvider).ok,
    };
  }
  return <PricingPage d={d} {...await site()} />;
}
