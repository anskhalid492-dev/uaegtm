import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { breadcrumbLd, JsonLd } from "@/components/marketing/kit";
import { PressPage } from "@/components/marketing/press-page";
import { SiteShell } from "@/components/marketing/site-shell";
import type { Db } from "@/lib/db/types";
import { appBase } from "@/lib/hosts";
import { copyFor } from "@/lib/marketing/inventory";
import { liveFacts, SITE } from "@/lib/press/runtime";
import { publicKit } from "@/lib/press/service";

// Press & Media Kit (C-144). Read fresh: everything on it is published from the admin.
export const dynamic = "force-dynamic";
const COPY = copyFor("press");

export const metadata: Metadata = {
  title: { absolute: COPY.seoTitle },
  description: COPY.meta,
  alternates: { canonical: "/press" },
  openGraph: { type: "website", url: "/press", siteName: "UAEGTM", title: COPY.seoTitle, description: COPY.meta, images: [{ url: "/brand/og-image.png", width: 1200, height: 630 }] },
};

export default async function Page() {
  const { env } = await getCloudflareContext({ async: true });
  const core = (env as unknown as { DB: Db }).DB;
  const [kit, live] = await Promise.all([publicKit(core), liveFacts(core, env as unknown as { APP_ENV?: string })]);
  const app = appBase(env);
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "UAEGTM",
    url: SITE,
    logo: `${SITE}/brand/lockup-1200.png`,
    ...(kit.texts.one_line ? { description: kit.texts.one_line } : {}),
    contactPoint: { "@type": "ContactPoint", contactType: "press", email: live.contactEmail },
  };
  const page = { "@context": "https://schema.org", "@type": "WebPage", name: COPY.seoTitle, url: `${SITE}/press`, description: COPY.meta, about: { "@type": "Organization", name: "UAEGTM", url: SITE } };
  return (
    <SiteShell app={app} contactEmail={live.contactEmail}>
      <JsonLd data={org} />
      <JsonLd data={page} />
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Press & media kit", url: `${SITE}/press` }])} />
      <PressPage kit={kit} availability={live.availability} contactEmail={live.contactEmail} signUp={`${app}/sign-up`} />
    </SiteShell>
  );
}
