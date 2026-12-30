// Contact page (C-138): a welcoming header, the six reasons people get in touch (each preselects the form's topic),
// the form, and the one verified contact address. No invented phone numbers, offices or social profiles.
import { ArrowRight, BadgeHelp, Briefcase, CreditCard, Handshake, LifeBuoy, Mail, ShieldCheck, type LucideIcon } from "lucide-react";
import { cx } from "@/components/ui";
import { Breadcrumbs, breadcrumbLd, Eyebrow, JsonLd, Painted, WRAP } from "@/components/marketing/kit";
import { SiteShell } from "@/components/marketing/site-shell";
import { ENQUIRIES } from "@/lib/legal/pages";
import { copyFor } from "@/lib/marketing/inventory";
import { ContactForm } from "./request-forms";

const SITE = "https://uaegtm.com";
const ICON: Record<(typeof ENQUIRIES)[number]["id"], LucideIcon> = { general: BadgeHelp, sales: Briefcase, support: LifeBuoy, billing: CreditCard, privacy: ShieldCheck, partnerships: Handshake };
/** Where each topic can go instead of the form, when there's a better place. */
const ALSO: Partial<Record<(typeof ENQUIRIES)[number]["id"], [string, string]>> = { support: ["Help Center", "/help"], billing: ["Refund Policy", "/refunds"], privacy: ["Data Removal", "/data-removal"], sales: ["Pricing", "/pricing"] };

export function ContactPage({ app, contactEmail, siteKey, topic }: { app: string; contactEmail: string; siteKey: string; topic?: string }) {
  const copy = copyFor("contact");
  const ld = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: copy.seoTitle,
    description: copy.meta,
    url: `${SITE}/contact`,
    mainEntity: { "@type": "Organization", name: "UAEGTM", url: SITE, email: contactEmail, contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: contactEmail, availableLanguage: ["English"] }] },
  };
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={ld} />
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Contact", url: `${SITE}/contact` }])} />

      <section className="bg-cream pb-16 pt-10 md:pb-24 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
          <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
            <div>
              <Eyebrow>Contact UAEGTM</Eyebrow>
              <h1 className="display mt-5 max-w-[14ch] text-[42px] leading-[1.04] text-black md:text-[60px]"><Painted text={copy.h1} mark="UAE market." /></h1>
              <p className="mt-6 max-w-[32rem] text-[18px] leading-8 text-black/75">{copy.tagline}</p>
              <a href={`mailto:${contactEmail}`} className="mt-8 inline-flex items-center gap-3 rounded-2xl border border-black/10 bg-white px-5 py-4 shadow-[0_12px_30px_-24px_rgb(48_52_45/0.6)] hover:border-olive/40">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-xl bg-olive text-cream"><Mail size={18} /></span>
                <span>
                  <span className="block text-[13px] text-cream-muted">Prefer email?</span>
                  <span className="block text-[16px] font-semibold text-black">{contactEmail}</span>
                </span>
              </a>
              <ul className="mt-10 grid gap-2 sm:grid-cols-2">
                {ENQUIRIES.map((e) => {
                  const Icon = ICON[e.id];
                  const also = ALSO[e.id];
                  return (
                    <li key={e.id} className={cx("rounded-2xl p-4", topic === e.id ? "bg-white ring-2 ring-olive" : "bg-white/60 ring-1 ring-black/[0.06]")}>
                      <a href={`/contact?topic=${e.id}#form`} className="flex items-start gap-3">
                        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-olive"><Icon size={17} /></span>
                        <span>
                          <span className="block text-[14.5px] font-semibold text-black">{e.label}</span>
                          <span className="mt-0.5 block text-[13px] leading-5 text-cream-muted">{e.line}</span>
                        </span>
                      </a>
                      {also && <a href={also[1]} className="ml-12 mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-olive">Or see {also[0]}<ArrowRight size={12} aria-hidden /></a>}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div id="form" className="scroll-mt-24 self-start rounded-[28px] border border-black/10 bg-white p-4 shadow-[0_40px_80px_-50px_rgb(48_52_45/0.5)] sm:p-6 md:p-9">
              <h2 className="text-[22px] font-semibold text-black">Send us a message</h2>
              <p className="mt-1.5 text-[14.5px] leading-6 text-cream-muted">{copy.body}</p>
              <div className="mt-7"><ContactForm siteKey={siteKey} contact={contactEmail} initialEnquiry={topic} /></div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="more-title" className="bg-white py-16 md:py-20">
        <div className={WRAP}>
          <h2 id="more-title" className="text-[15px] font-semibold text-black">Policies and your data</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {[["Data Removal", "/data-removal"], ["Privacy Policy", "/privacy-policy"], ["Terms of Service", "/terms"], ["Refund Policy", "/refunds"], ["GDPR", "/legal/gdpr"], ["CCPA", "/legal/ccpa"], ["CAN-SPAM", "/legal/can-spam"], ["Help Center", "/help"]].map(([l, h]) => (
              <li key={h}><a href={h} className="pill pill-light text-sm">{l}</a></li>
            ))}
          </ul>
        </div>
      </section>
    </SiteShell>
  );
}
