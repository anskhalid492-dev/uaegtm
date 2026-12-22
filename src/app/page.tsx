import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { HomePage } from "@/components/marketing/home-page";
import type { Db } from "@/lib/db/types";
import { appBase } from "@/lib/hosts";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";

// Public homepage (C-97). Reads where the app lives (C-96) and the official contact address.
const title = "UAEGTM | UAE Business Intelligence & B2B Data Platform";
const description = "Discover UAE companies, local businesses and decision-makers with UAEGTM. Explore business intelligence by industry, job title and emirate.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "UAEGTM", title, description, images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "UAEGTM: UAE business intelligence" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/brand/og-image.png"] },
};

export default async function Home() {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB?: Db }).DB;
  const contactEmail = core ? await getContactEmail(core) : DEFAULT_CONTACT_EMAIL;
  return <HomePage app={appBase(env)} contactEmail={contactEmail} />;
}
