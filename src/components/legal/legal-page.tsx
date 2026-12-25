// Legal and trust pages (C-138): one layout for the seven policy pages. A clean header (breadcrumb, H1, intro,
// last updated), a compact sticky contents list on desktop (a collapsible one on phones), a readable column
// rendered from Markdown, related policies and a contact band. Contact has its own layout (contact-page.tsx).
import { ArrowRight, ChevronDown, Mail } from "lucide-react";
import { cx } from "@/components/ui";
import { ArticleBody } from "@/components/help/article-body";
import { Breadcrumbs, breadcrumbLd, JsonLd, WRAP } from "@/components/marketing/kit";
import { SiteShell } from "@/components/marketing/site-shell";
import type { Block } from "@/lib/help/markdown";
import { LEGAL_UPDATED } from "@/lib/legal/details";
import { legalPage, type LegalPage } from "@/lib/legal/pages";
import { copyFor } from "@/lib/marketing/inventory";
import { RemovalForm } from "./request-forms";

const SITE = "https://uaegtm.com";
export const updatedText = () => new Date(`${LEGAL_UPDATED}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });

export function LegalArticle({ page, blocks, app, contactEmail, siteKey }: { page: LegalPage; blocks: Block[]; app: string; contactEmail: string; siteKey: string }) {
  const copy = copyFor(page.key);
  const toc = blocks.filter((b): b is Extract<Block, { t: "h2" }> => b.t === "h2");
  const second = blocks.findIndex((b, i) => i > 0 && b.t === "h2");
  const [first, rest] = page.form && second > 0 ? [blocks.slice(0, second), blocks.slice(second)] : [blocks, []];
  const mail = `mailto:${contactEmail}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: copy.seoTitle,
    description: copy.meta,
    url: `${SITE}${page.path}`,
    dateModified: LEGAL_UPDATED,
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "UAEGTM", url: SITE },
    publisher: { "@type": "Organization", name: "UAEGTM", url: SITE, email: contactEmail },
  };
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={ld} />
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "Legal", url: `${SITE}/privacy-policy` }, { name: page.label, url: `${SITE}${page.path}` }])} />

      <header className="border-b border-black/10 bg-cream pb-12 pt-10 md:pb-16 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Legal" }, { label: page.label }]} />
          <h1 className="display mt-8 max-w-[20ch] text-[40px] leading-[1.05] text-black md:text-[56px]">{copy.h1}</h1>
          <p className="mt-5 max-w-[44rem] text-[18px] leading-8 text-black/75">{copy.tagline} {copy.body}</p>
          <p className="mt-6 text-[14px] text-cream-muted">Last updated <time dateTime={LEGAL_UPDATED} className="font-semibold text-black">{updatedText()}</time></p>
        </div>
      </header>

      <div className="bg-white">
        <div className={cx(WRAP, "grid gap-10 py-14 md:py-20 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16")}>
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <details className="group rounded-2xl border border-black/10 bg-[#FBF8F2] lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[14px] font-semibold text-black [&::-webkit-details-marker]:hidden">On this page<ChevronDown size={16} aria-hidden className="transition-transform group-open:rotate-180" /></summary>
              <Toc items={toc} className="px-5 pb-4" />
            </details>
            <nav aria-label="On this page" className="hidden lg:block">
              <p className="text-[13px] font-semibold text-cream-muted">On this page</p>
              <Toc items={toc} className="mt-3 max-h-[calc(100vh-9rem)] overflow-y-auto pr-2" />
            </nav>
          </aside>
          <article className="min-w-0 max-w-[46rem]">
            <ArticleBody blocks={first} />
            {page.form === "removal" && <div className="mt-8"><RemovalForm siteKey={siteKey} contact={contactEmail} /></div>}
            {rest.length > 0 && <div className="mt-12"><ArticleBody blocks={rest} /></div>}

            <section aria-labelledby="related-title" className="mt-16 border-t border-black/10 pt-10">
              <h2 id="related-title" className="text-[15px] font-semibold text-black">Related policies</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {page.related.map((k) => {
                  const r = legalPage(k);
                  return (
                    <li key={k}>
                      <a href={r.path} className="group flex h-full flex-col rounded-2xl border border-black/10 p-5 transition-colors hover:border-olive/40 hover:bg-sage-light/40">
                        <span className="flex items-center justify-between text-[15px] font-semibold text-black">{r.label}<ArrowRight size={15} aria-hidden className="text-olive transition-transform group-hover:translate-x-0.5" /></span>
                        <span className="mt-1.5 text-[13.5px] leading-6 text-cream-muted">{copyFor(k).tagline}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          </article>
        </div>
      </div>

      <section aria-labelledby="legal-contact-title" className="bg-olive text-cream">
        <div className={cx(WRAP, "flex flex-col gap-6 py-14 md:flex-row md:items-center md:justify-between")}>
          <div>
            <h2 id="legal-contact-title" className="display text-[28px] md:text-[34px]">Questions about this page?</h2>
            <p className="mt-2 max-w-[34rem] text-[16px] leading-7 text-cream/80">Write to our team and we&apos;ll answer you directly.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href="/contact" className="pill pill-sage pill-lg">Contact us<ArrowRight size={17} aria-hidden /></a>
            <a href={mail} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10"><Mail size={17} aria-hidden />{contactEmail}</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

function Toc({ items, className }: { items: { id: string; text: string }[]; className?: string }) {
  return (
    <ol className={cx("space-y-0.5 text-[13.5px]", className)}>
      {items.map((h) => (
        <li key={h.id}><a href={`#${h.id}`} className="block rounded-lg px-2 py-1.5 leading-5 text-black/70 hover:bg-sage-light hover:text-black">{h.text}</a></li>
      ))}
    </ol>
  );
}
