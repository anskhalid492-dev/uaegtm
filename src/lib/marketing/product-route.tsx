// Shared route helpers for the core product pages (C-105): metadata from the content inventory, the page from
// the product template. Each route file is two lines, so every page stays a real, static address.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { ProductPage } from "@/components/marketing/product-page";
import type { Db } from "@/lib/db/types";
import { appBase } from "@/lib/hosts";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { copyFor } from "./inventory";
import { productFor, type ProductContent } from "./products";

export function productMetadata(key: ProductContent["key"]): Metadata {
  const c = copyFor(key);
  const og = { type: "website" as const, url: c.path, siteName: "UAEGTM", title: c.seoTitle, description: c.meta, images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: `UAEGTM: ${c.h1}` }] };
  return { title: { absolute: c.seoTitle }, description: c.meta, alternates: { canonical: c.path }, openGraph: og, twitter: { card: "summary_large_image", title: c.seoTitle, description: c.meta, images: ["/brand/og-image.png"] } };
}

export async function renderProduct(key: ProductContent["key"]) {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB?: Db }).DB;
  const contactEmail = core ? await getContactEmail(core) : DEFAULT_CONTACT_EMAIL;
  return <ProductPage content={productFor(key)} app={appBase(env)} contactEmail={contactEmail} />;
}
