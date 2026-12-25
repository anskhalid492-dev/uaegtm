// Public Help Center pages (founder brief, 2026-12-25): home, category, article and search results. Every
// list and count comes from published records; nothing here is hardcoded content.
import { ArrowRight, BookOpen, CalendarDays, ChevronRight, Clock, Coins, Database, LifeBuoy, ListChecks, Mail, Plug, Rocket, Search, Settings, ShieldCheck, Sparkles, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { authorName, authorSlug, isTeam } from "@/lib/help/authors";
import type { Block } from "@/lib/help/markdown";
import { dateText, minutes, SITE } from "@/lib/help/public";
import type { ArticleRow, Category, Hit, HelpSettings, Icon, Summary } from "@/lib/help/service";
import { Breadcrumbs, breadcrumbLd, JsonLd, Mark, WRAP } from "@/components/marketing/kit";
import { SiteShell } from "@/components/marketing/site-shell";
import { ArticleBody } from "./article-body";
import { CopyLink, Feedback, ViewBeacon } from "./article-tools";
import { HelpSearch } from "./help-search";

const ICON: Record<Icon, typeof Rocket> = { rocket: Rocket, database: Database, search: Search, sparkles: Sparkles, coins: Coins, users: Users, plug: Plug, list: ListChecks, shield: ShieldCheck, "life-buoy": LifeBuoy, book: BookOpen, settings: Settings };
export function CategoryIcon({ icon, className }: { icon: Icon; className?: string }) {
  const I = ICON[icon] ?? BookOpen;
  return <I aria-hidden size={20} className={className} />;
}

type Frame = { app: string; contactEmail: string; settings: HelpSettings };
const supportHref = (f: Frame) => (f.settings.supportHref.startsWith("/app") ? `${f.app}${f.settings.supportHref}` : f.settings.supportHref);
const orgLd = { "@context": "https://schema.org", "@type": "Organization", name: "UAEGTM", url: SITE, logo: `${SITE}/brand/og-image.png` };

/** The headline with its last word painted (the title is editable in the admin). */
function Headline({ text }: { text: string }) {
  const i = text.trimEnd().lastIndexOf(" ");
  return i < 0 ? <Mark>{text}</Mark> : <>{text.slice(0, i + 1)}<Mark>{text.slice(i + 1)}</Mark></>;
}

function Hero({ f, children, compact }: { f: Frame; children?: ReactNode; compact?: boolean }) {
  return (
    <section className="relative overflow-hidden border-b border-black/10 bg-cream">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(rgb(36_75_59/0.12)_1px,transparent_1px)] [background-size:22px_22px]" />
      <div className={cx(WRAP, "relative", compact ? "py-10 md:py-12" : "py-16 text-center md:py-24")}>{children ?? <DefaultHero f={f} />}</div>
    </section>
  );
}
function DefaultHero({ f }: { f: Frame }) {
  return (
    <>
      <p className="text-[17px] font-semibold text-olive">How can we help?</p>
      <h1 className="display mx-auto mt-4 max-w-[18ch] text-[44px] leading-[1.05] text-black md:text-[68px]"><Headline text={f.settings.title} /></h1>
      <p className="mx-auto mt-5 max-w-[36rem] text-[18px] leading-8 text-cream-muted">{f.settings.description}</p>
      <div className="mx-auto mt-9 max-w-[44rem]"><HelpSearch placeholder={f.settings.searchPlaceholder} /></div>
    </>
  );
}

function ArticleLink({ a, showCategory = true }: { a: Summary; showCategory?: boolean }) {
  return (
    <a href={`/help/articles/${a.slug}`} className="group flex items-start gap-3 rounded-2xl px-4 py-3.5 hover:bg-sage-faint">
      <BookOpen size={17} aria-hidden className="mt-1 shrink-0 text-olive" />
      <span className="min-w-0">
        <span className="block text-[15.5px] font-medium leading-6 text-black group-hover:underline group-hover:underline-offset-4">{a.title}</span>
        {showCategory && <span className="mt-0.5 block text-[13px] text-cream-muted">{a.category.title}</span>}
      </span>
    </a>
  );
}

function Column({ title, items, id }: { title: string; items: Summary[]; id: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id} className="rounded-3xl border border-black/10 bg-white p-3">
      <h2 id={id} className="px-4 pb-1 pt-3 text-[18px] font-semibold text-black">{title}</h2>
      <ul>{items.map((a) => <li key={a.id}><ArticleLink a={a} /></li>)}</ul>
    </section>
  );
}

function SupportBand({ f }: { f: Frame }) {
  return (
    <section aria-labelledby="support-title" className="rounded-[28px] bg-olive px-7 py-9 text-cream md:flex md:items-center md:justify-between md:gap-10 md:px-10">
      <div className="max-w-[36rem]">
        <h2 id="support-title" className="display text-[30px] leading-tight md:text-[36px]">Still need a hand?</h2>
        <p className="mt-3 text-[16px] leading-7 text-cream/85">Signed-in customers can open a support request from the app. You can also email the team; the same address handles privacy and data removal requests.</p>
      </div>
      <div className="mt-6 flex flex-wrap gap-3 md:mt-0 md:shrink-0">
        <a href={supportHref(f)} className="pill pill-sage">Contact support<ArrowRight size={16} aria-hidden /></a>
        <a href={`mailto:${f.contactEmail}`} className="pill border border-white/25 text-cream hover:bg-white/10"><Mail size={16} aria-hidden />{f.contactEmail}</a>
      </div>
    </section>
  );
}

/** The article's author. UAEGTM's own guides carry the logo; any other name gets its initials. */
export function AuthorAvatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full border border-black/10 bg-white shadow-[0_4px_12px_-6px_rgb(36_75_59/0.5)]" style={{ width: size, height: size }}>
      {isTeam(name) ? <LogoSymbol size={Math.round(size * 0.55)} /> : <span className="text-[13px] font-bold text-olive">{name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>}
    </span>
  );
}
function AuthorLine({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  return <span className={cx("inline-flex items-center gap-2 text-[13px] font-medium text-black/80", className)}><AuthorAvatar name={name} size={size} />{authorName(name)}</span>;
}

// ------------------------------------------------------------------ home

export function HelpHome({ f, categories, lists }: { f: Frame; categories: Category[]; lists: { featured: Summary[]; popular: Summary[]; recent: Summary[]; starting: Summary[] } }) {
  const total = categories.reduce((n, c) => n + c.articles, 0);
  return (
    <SiteShell app={f.app} contactEmail={f.contactEmail}>
      <JsonLd data={orgLd} />
      <Hero f={f} />
      <div className={cx(WRAP, "space-y-16 py-16 md:py-20")}>
        {lists.featured.length > 0 && (
          <section aria-labelledby="featured-title">
            <h2 id="featured-title" className="display text-[30px] text-black md:text-[38px]">Featured guides</h2>
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {lists.featured.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <a href={`/help/articles/${a.slug}`} className="group flex h-full flex-col rounded-3xl border border-black/10 bg-white p-6 shadow-[0_10px_30px_-24px_rgb(48_52_45/0.6)] hover:border-olive/40">
                    <span className="text-[13px] font-semibold text-olive">{a.category.title}</span>
                    <span className="mt-2 text-[18px] font-semibold leading-snug text-black">{a.title}</span>
                    <span className="mt-2 line-clamp-3 text-[15px] leading-6 text-cream-muted">{a.description}</span>
                    <span className="mt-auto flex items-center justify-between gap-3 pt-5"><AuthorLine name={a.author} /><span className="inline-flex items-center gap-1.5 text-sm font-semibold text-black">Read<ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span></span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="browse-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="browse-title" className="display text-[30px] text-black md:text-[38px]">Browse by category</h2>
            <p className="text-sm text-cream-muted">{total} {total === 1 ? "article" : "articles"} in {categories.length} {categories.length === 1 ? "category" : "categories"}</p>
          </div>
          {categories.length ? (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <li key={c.id}>
                  <a href={`/help/categories/${c.slug}`} className="group flex h-full gap-4 rounded-3xl border border-black/10 bg-white p-6 hover:border-olive/40">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sage text-olive"><CategoryIcon icon={c.icon} /></span>
                    <span className="min-w-0">
                      <span className="block text-[17px] font-semibold text-black group-hover:underline group-hover:underline-offset-4">{c.title}</span>
                      <span className="mt-1.5 block text-[14.5px] leading-6 text-cream-muted">{c.description}</span>
                      <span className="mt-3 block text-[13px] font-semibold text-olive">{c.articles} {c.articles === 1 ? "article" : "articles"}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 rounded-3xl border border-dashed border-black/15 bg-white p-8 text-center text-cream-muted">No articles are published yet.</p>
          )}
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          <Column id="start-title" title="Getting started" items={lists.starting} />
          <Column id="popular-title" title="Popular articles" items={lists.popular} />
          <Column id="recent-title" title="Recently updated" items={lists.recent} />
        </div>

        <SupportBand f={f} />
      </div>
    </SiteShell>
  );
}

// ------------------------------------------------------------------ category

export function HelpCategory({ f, category, articles, page, pages }: { f: Frame; category: Category; articles: Summary[]; page: number; pages: number }) {
  const crumbs = [{ name: "Help Center", url: `${SITE}/help` }, { name: category.title, url: `${SITE}/help/categories/${category.slug}` }];
  return (
    <SiteShell app={f.app} contactEmail={f.contactEmail}>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <Hero f={f} compact>
        <Breadcrumbs items={[{ label: "Help Center", href: "/help" }, { label: category.title }]} />
        <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="flex gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white text-olive shadow-sm"><CategoryIcon icon={category.icon} className="size-6" /></span>
            <div>
              <h1 className="display text-[36px] leading-tight text-black md:text-[48px]">{category.title}</h1>
              <p className="mt-2 max-w-[40rem] text-[17px] leading-7 text-cream-muted">{category.description}</p>
              <p className="mt-2 text-sm font-semibold text-olive">{category.articles} {category.articles === 1 ? "article" : "articles"}</p>
            </div>
          </div>
          <div className="w-full md:max-w-[24rem]"><HelpSearch placeholder="Search all articles" size="md" /></div>
        </div>
      </Hero>
      <div className={cx(WRAP, "py-12 md:py-16")}>
        <ol className="divide-y divide-black/10 overflow-hidden rounded-3xl border border-black/10 bg-white">
          {articles.map((a) => (
            <li key={a.id}>
              <a href={`/help/articles/${a.slug}`} className="group flex items-center gap-4 px-6 py-5 hover:bg-sage-faint">
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold text-black group-hover:underline group-hover:underline-offset-4">{a.title}</span>
                  <span className="mt-1 block text-[15px] leading-6 text-cream-muted">{a.description}</span>
                </span>
                <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex"><AuthorLine name={a.author} size={20} /><span className="text-[12.5px] text-cream-muted">{minutes(a.words)} min read</span></span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-olive" />
              </a>
            </li>
          ))}
        </ol>
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-3 text-sm">
            {page > 1 && <a className="pill pill-light !h-9 !px-4" href={`/help/categories/${category.slug}${page === 2 ? "" : `?page=${page - 1}`}`}>Previous</a>}
            <span className="text-cream-muted">Page {page} of {pages}</span>
            {page < pages && <a className="pill pill-light !h-9 !px-4" href={`/help/categories/${category.slug}?page=${page + 1}`}>Next</a>}
          </nav>
        )}
        <div className="mt-14"><SupportBand f={f} /></div>
      </div>
    </SiteShell>
  );
}

// ------------------------------------------------------------------ article

export function HelpArticle({ f, article, category, blocks, related, preview }: { f: Frame; article: ArticleRow; category: { slug: string; title: string; icon?: Icon }; blocks: Block[]; related: Summary[]; preview?: boolean }) {
  const toc = blocks.flatMap((b) => (b.t === "h2" ? [{ id: b.id, text: b.text }] : []));
  const url = `${SITE}/help/articles/${article.slug}`;
  const crumbs = [{ name: "Help Center", url: `${SITE}/help` }, { name: category.title, url: `${SITE}/help/categories/${category.slug}` }, { name: article.title, url }];
  const updated = article.updatedAt;
  const author = authorName(article.author);
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.description, dateModified: updated, ...(article.publishedAt ? { datePublished: article.publishedAt } : {}), author: isTeam(article.author) ? { "@type": "Organization", name: "UAEGTM", url: SITE } : { "@type": "Person", name: author }, publisher: { "@type": "Organization", name: "UAEGTM", url: SITE }, mainEntityOfPage: article.canonical ?? url };
  const facts: [typeof Clock, string, string][] = [[Clock, "Reading time", `${minutes(article.words)} min`], [ListChecks, "Sections", String(toc.length)], [CalendarDays, "Updated", dateText(updated)]];
  const body = (
    <>
      {!preview && <><JsonLd data={ld} /><JsonLd data={breadcrumbLd(crumbs)} /><JsonLd data={orgLd} /><ViewBeacon slug={article.slug} /></>}
      {/* Article hero (C-133, 2026-12-25): the question on the left, the guide at a glance on the right. */}
      <section className="border-b border-black/10 bg-cream">
        <div className={cx(WRAP, "grid gap-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end")}>
          <div className="min-w-0">
            <Breadcrumbs items={[{ label: "Help Center", href: "/help" }, { label: category.title, href: `/help/categories/${category.slug}` }, { label: article.title }]} />
            <a href={`/help/categories/${category.slug}`} className="mt-7 inline-flex items-center gap-2 rounded-full bg-olive py-1.5 pl-1.5 pr-3.5 text-[13px] font-semibold text-cream hover:bg-olive-dark">
              <span className="flex size-6 items-center justify-center rounded-full bg-cream/15"><CategoryIcon icon={category.icon ?? "book"} className="size-3.5" /></span>{category.title}
            </a>
            <h1 className="display mt-5 max-w-[22ch] text-[38px] leading-[1.06] text-black md:text-[56px]">{article.title}</h1>
            <p className="mt-5 max-w-[42rem] text-[18px] leading-8 text-cream-muted">{article.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href={`/help/authors/${authorSlug(article.author)}`} className="group flex items-center gap-3 rounded-full border border-black/10 bg-white py-1.5 pl-1.5 pr-5 hover:border-olive/40">
                <AuthorAvatar name={article.author} size={38} />
                <span className="leading-tight"><span className="block text-[14.5px] font-semibold text-black group-hover:underline group-hover:underline-offset-4">{author}</span><span className="block text-[12.5px] text-cream-muted">{isTeam(article.author) ? "Official guide" : "Author"}</span></span>
              </a>
              <CopyLink />
            </div>
          </div>
          <ul aria-label="About this guide" className="grid grid-cols-3 gap-px overflow-hidden rounded-3xl border border-black/10 bg-black/10 lg:grid-cols-1">
            {facts.map(([I, k, v]) => (
              <li key={k} className="flex flex-col gap-1 bg-white px-5 py-4 lg:flex-row lg:items-center lg:gap-4">
                <span aria-hidden className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-sage text-olive lg:flex"><I size={17} /></span>
                <span><span className="block text-[12px] font-medium text-cream-muted">{k}</span><span className="block text-[15px] font-semibold text-black">{k === "Updated" ? <time dateTime={updated}>{v}</time> : v}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className={cx(WRAP, "grid gap-12 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_16rem]")}>
        <article className="min-w-0 max-w-[44rem]">
          {toc.length >= 3 && (
            <nav aria-labelledby="toc-title" className="mb-10 rounded-3xl border border-black/10 bg-white p-6 lg:hidden">
              <h2 id="toc-title" className="text-sm font-semibold text-black">In this article</h2>
              <ol className="mt-3 space-y-2 text-[15px]">{toc.map((h) => <li key={h.id}><a href={`#${h.id}`} className="text-olive hover:underline hover:underline-offset-4">{h.text}</a></li>)}</ol>
            </nav>
          )}
          <ArticleBody blocks={blocks} />
          <div className="mt-14 space-y-10">
            <AuthorCard name={article.author} />
            {!preview && <Feedback slug={article.slug} />}
            {related.length > 0 && (
              <section aria-labelledby="related-title">
                <h2 id="related-title" className="display text-[28px] text-black">Keep reading</h2>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                  {related.map((r) => (
                    <li key={r.id}>
                      <a href={`/help/articles/${r.slug}`} className="group flex h-full flex-col rounded-3xl border border-black/10 bg-white p-5 shadow-[0_10px_30px_-26px_rgb(48_52_45/0.7)] transition-colors hover:border-olive/40">
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark"><CategoryIcon icon={r.category.icon} className="size-3.5" />{r.category.title}</span>
                        <span className="mt-3 text-[17px] font-semibold leading-snug text-black group-hover:underline group-hover:underline-offset-4">{r.title}</span>
                        <span className="mt-1.5 line-clamp-2 text-[14.5px] leading-6 text-cream-muted">{r.description}</span>
                        <span className="mt-auto flex items-center justify-between gap-3 pt-4 text-[12.5px] text-cream-muted"><span>{minutes(r.words)} min read</span><span className="flex size-8 items-center justify-center rounded-full bg-olive text-cream transition-transform group-hover:translate-x-0.5"><ArrowRight size={15} aria-hidden /></span></span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <SupportBand f={f} />
          </div>
        </article>
        {toc.length >= 3 && (
          <aside className="hidden lg:block">
            <nav aria-labelledby="toc-side" className="sticky top-24 rounded-3xl border border-black/10 bg-white p-5">
              <h2 id="toc-side" className="text-sm font-semibold text-black">In this article</h2>
              <ol className="mt-3 space-y-2.5 border-l border-black/10 text-[14px] leading-5">{toc.map((h) => <li key={h.id}><a href={`#${h.id}`} className="-ml-px block border-l-2 border-transparent pl-3 text-cream-muted hover:border-olive hover:text-black">{h.text}</a></li>)}</ol>
              <a href={`/help/categories/${category.slug}`} className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-olive hover:underline">More in {category.title}<ArrowRight size={14} aria-hidden /></a>
            </nav>
          </aside>
        )}
      </div>
    </>
  );
  return preview ? <div className="site">{body}</div> : <SiteShell app={f.app} contactEmail={f.contactEmail}>{body}</SiteShell>;
}

function AuthorCard({ name }: { name: string }) {
  const team = isTeam(name);
  return (
    <section aria-label="About the author" className="flex flex-wrap items-center gap-4 rounded-3xl border border-black/10 bg-white p-5">
      <AuthorAvatar name={name} size={52} />
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-medium text-cream-muted">Written by</p>
        <p className="text-[17px] font-semibold text-black">{authorName(name)}</p>
        <p className="text-[14px] leading-6 text-cream-muted">{team ? "Guides from the UAEGTM team, written from how the product works today and updated when it changes." : "Help article author."}</p>
      </div>
      <a href={`/help/authors/${authorSlug(name)}`} className="pill pill-light !h-9 !px-4 text-sm">All articles<ArrowRight size={14} aria-hidden /></a>
    </section>
  );
}

// ------------------------------------------------------------------ author

export function HelpAuthor({ f, name, articles }: { f: Frame; name: string; articles: Summary[] }) {
  return (
    <SiteShell app={f.app} contactEmail={f.contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Help Center", url: `${SITE}/help` }, { name: authorName(name), url: `${SITE}/help/authors/${authorSlug(name)}` }])} />
      <Hero f={f} compact>
        <Breadcrumbs items={[{ label: "Help Center", href: "/help" }, { label: authorName(name) }]} />
        <div className="mt-6 flex items-center gap-5">
          <AuthorAvatar name={name} size={72} />
          <div>
            <h1 className="display text-[36px] leading-tight text-black md:text-[48px]">{authorName(name)}</h1>
            <p className="mt-1 max-w-[40rem] text-[17px] leading-7 text-cream-muted">{isTeam(name) ? "The UAEGTM team writes every guide in the Help Center from how the product works today." : "Help Center author."} {articles.length} {articles.length === 1 ? "article" : "articles"}.</p>
          </div>
        </div>
      </Hero>
      <div className={cx(WRAP, "py-12 md:py-16")}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => (
            <li key={a.id}>
              <a href={`/help/articles/${a.slug}`} className="group flex h-full flex-col rounded-3xl border border-black/10 bg-white p-5 hover:border-olive/40">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sage px-2.5 py-1 text-[12px] font-semibold text-olive-dark"><CategoryIcon icon={a.category.icon} className="size-3.5" />{a.category.title}</span>
                <span className="mt-3 text-[16.5px] font-semibold leading-snug text-black group-hover:underline group-hover:underline-offset-4">{a.title}</span>
                <span className="mt-1.5 line-clamp-2 text-[14px] leading-6 text-cream-muted">{a.description}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-14"><SupportBand f={f} /></div>
      </div>
    </SiteShell>
  );
}

// ------------------------------------------------------------------ search

/** Highlights the search terms in a piece of text (terms are plain words; matching is case-insensitive). */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-sage px-0.5 text-black">{part}</mark> : part))}</>;
}

export function HelpSearchResults({ f, q, terms, hits, categories }: { f: Frame; q: string; terms: string[]; hits: Hit[]; categories: Category[] }) {
  return (
    <SiteShell app={f.app} contactEmail={f.contactEmail}>
      <Hero f={f} compact>
        <Breadcrumbs items={[{ label: "Help Center", href: "/help" }, { label: "Search" }]} />
        <h1 className="display mt-6 text-[34px] leading-tight text-black md:text-[46px]">{q ? <>Results for &ldquo;{q}&rdquo;</> : "Search the Help Center"}</h1>
        <div className="mt-6 max-w-[44rem]"><HelpSearch placeholder={f.settings.searchPlaceholder} initial={q} /></div>
      </Hero>
      <div className={cx(WRAP, "py-12 md:py-16")}>
        {q && <p className="text-sm text-cream-muted" role="status">{hits.length} {hits.length === 1 ? "article" : "articles"} found</p>}
        {hits.length > 0 ? (
          <ol className="mt-4 space-y-3">
            {hits.map((h) => (
              <li key={h.id}>
                <a href={`/help/articles/${h.slug}`} className="group block rounded-3xl border border-black/10 bg-white px-6 py-5 hover:border-olive/40">
                  <span className="text-[13px] font-semibold text-olive">{h.category.title}</span>
                  <span className="mt-1 block text-[18px] font-semibold text-black group-hover:underline group-hover:underline-offset-4"><Highlight text={h.title} terms={terms} /></span>
                  <span className="mt-1.5 block text-[15px] leading-6 text-cream-muted"><Highlight text={h.description} terms={terms} /></span>
                  <span className="mt-2 block text-[14px] leading-6 text-cream-muted"><Highlight text={h.snippet} terms={terms} /></span>
                </a>
              </li>
            ))}
          </ol>
        ) : (
          q && (
            <div className="mt-4 rounded-3xl border border-dashed border-black/15 bg-white p-8">
              <h2 className="text-[20px] font-semibold text-black">No articles match that search</h2>
              <p className="mt-2 text-[15px] leading-7 text-cream-muted">Try fewer or different words, such as &ldquo;credits&rdquo;, &ldquo;export&rdquo; or &ldquo;Opportunity Finder&rdquo;, or browse a category below.</p>
              <ul className="mt-5 flex flex-wrap gap-2">{categories.map((c) => <li key={c.id}><a href={`/help/categories/${c.slug}`} className="pill pill-light !h-9 !px-4 text-sm"><CategoryIcon icon={c.icon} className="size-4 text-olive" />{c.title}</a></li>)}</ul>
            </div>
          )
        )}
        <div className="mt-14"><SupportBand f={f} /></div>
      </div>
    </SiteShell>
  );
}
