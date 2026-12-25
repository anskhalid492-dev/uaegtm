// Route helpers for the legal pages (C-138): metadata from the inventory (noindex until legal review closes the
// launch checklist's blockers), bodies filled with live values (contact address, prices, expiry, reveal costs).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { ContactPage } from "@/components/legal/contact-page";
import { LegalArticle } from "@/components/legal/legal-page";
import { loadPricing } from "@/lib/billing/public-pricing";
import type { Db } from "@/lib/db/types";
import { fill, parse } from "@/lib/help/markdown";
import { valuesFrom } from "@/lib/help/service";
import { appBase } from "@/lib/hosts";
import { pageMetadata } from "@/lib/marketing/product-route";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { LEGAL_REVIEWED } from "./details";
import { legalPage, type LegalKey } from "./pages";

export function legalMetadata(key: LegalKey): Metadata {
  const m = pageMetadata(key);
  return LEGAL_REVIEWED ? m : { ...m, robots: { index: false, follow: true } };
}

async function context() {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; APP_ENV?: string; TURNSTILE_SITE_KEY?: string };
  const contactEmail = e.DB ? await getContactEmail(e.DB) : DEFAULT_CONTACT_EMAIL;
  return { env: e, app: appBase(env), contactEmail, siteKey: e.TURNSTILE_SITE_KEY ?? "" };
}

export async function renderLegal(key: Exclude<LegalKey, "contact">) {
  const c = await context();
  const pricing = await loadPricing(c.env.DB, c.env.APP_ENV);
  const page = legalPage(key);
  const blocks = parse(fill(page.body!, valuesFrom(pricing, c.contactEmail)));
  return <LegalArticle page={page} blocks={blocks} app={c.app} contactEmail={c.contactEmail} siteKey={c.siteKey} />;
}

export async function renderContact(topic?: string) {
  const c = await context();
  return <ContactPage app={c.app} contactEmail={c.contactEmail} siteKey={c.siteKey} topic={topic} />;
}
