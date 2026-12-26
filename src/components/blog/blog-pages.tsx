// Public Blog pages (founder brief, 2026-12-25; C-141): home, topic, search, author, tag and article. Every list,
// count and date comes from published records; nothing here is hardcoded content.
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { Breadcrumbs, breadcrumbLd, HomeClosing, JsonLd, Mark, WRAP, type Crumb } from "@/components/marketing/kit";
import { SiteShell } from "@/components/marketing/site-shell";
import { readingMinutes, type Content } from "@/lib/blog/content";
import { ctaFor } from "@/lib/blog/ctas";
import { dateText, mediaSrc } from "@/lib/blog/format";
import { SITE } from "@/lib/blog/public";
import type { ArticlePage, Author, Card, Category, Hit, Listing, Media } from "@/lib/blog/service";
import { copyFor } from "@/lib/marketing/inventory";
import type { Block } from "@/lib/help/markdown";
import { BlogBody } from "./blog-body";
import { Share, Toc, ViewBeacon, type TocItem } from "./blog-tools";

type Frame = { app: string; contactEmail: string };
const HOME = copyFor("blog");
const orgLd = { "@type": "Organization", name: "UAEGTM", url: SITE, logo: { "@type": "ImageObject", url: `${SITE}/brand/og-image.png` } };

function Frame({ f, children }: { f: Frame; children: ReactNode }) {
  return <SiteShell app={f.app} contactEmail={f.contactEmail}>{children}</SiteShell>;
}

// ------------------------------------------------------------------ small parts

/** A card's cover: the uploaded image at its real proportions, or a typographic panel when there is none. */
function Cover({ card, media, ratio = "aspect-[16/10]", sizes, eager }: { card: Pick<Card, "cover" | "category" | "title">; media: Map<string, Media>; ratio?: string; sizes: string; eager?: boolean }) {
  const m = card.cover ? media.get(card.cover) : undefined;
  if (m)
    return (
      <div className={cx("overflow-hidden rounded-[14px] bg-sage-faint", ratio)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mediaSrc(m)} alt={m.alt} width={m.width} height={m.height} sizes={sizes} loading={eager ? "eager" : "lazy"} decoding="async" {...(eager ? { fetchPriority: "high" as const } : {})} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
      </div>
    );
  return (
    <div aria-hidden className={cx("relative flex items-end overflow-hidden rounded-[14px] bg-olive p-5", ratio)}>
      <LogoSymbol size={120} tone="mono" className="absolute -right-4 -top-4 text-cream opacity-[0.12]" />
      <span className="relative text-[15px] font-semibold text-cream/90">{card.category?.title ?? "UAEGTM Blog"}</span>
    </div>
  );
}

function Meta({ card, className, dark }: { card: Pick<Card, "date" | "words" | "authors">; className?: string; dark?: boolean }) {
  return (
    <p className={cx("flex flex-wrap gap-x-4 gap-y-1 text-[13.5px]", dark ? "text-cream/70" : "text-cream-muted", className)}>
      {card.authors.length > 0 && <span>{card.authors.map((a) => a.name).join(" and ")}</span>}
      <time dateTime={card.date}>{dateText(card.date)}</time>
      <span>{readingMinutes(card.words)} min read</span>
    </p>
  );
}

function Topic({ card, dark }: { card: Pick<Card, "category">; dark?: boolean }) {
  return card.category ? <span className={cx("text-[13.5px] font-semibold", dark ? "text-sage" : "text-olive")}>{card.category.title}</span> : null;
}

/** A standard story: image, topic, title (the focus), excerpt and byline. */
function Story({ card, media, big }: { card: Card; media: Map<string, Media>; big?: boolean }) {
  return (
    <article className="group relative flex flex-col">
      <Cover card={card} media={media} sizes={big ? "(min-width: 768px) 560px, 100vw" : "(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"} />
      <div className="mt-5"><Topic card={card} /></div>
      <h3 className={cx("mt-2 font-semibold leading-[1.2] tracking-[-0.015em] text-black", big ? "text-[27px] md:text-[30px]" : "text-[21px]")}>
        <a href={`/blog/${card.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{card.title}</a>
      </h3>
      <p className={cx("mt-3 text-cream-muted", big ? "text-[16.5px] leading-7" : "line-clamp-3 text-[15.5px] leading-[1.65]")}>{card.excerpt}</p>
      <Meta card={card} className="mt-4" />
    </article>
  );
}

function TopicNav({ categories, current }: { categories: Category[]; current?: string }) {
  if (!categories.length) return null;
  return (
    <nav aria-label="Topics" className="relative -mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1 border-b border-black/10">
        <li><Link href="/blog" aria-current={!current ? "page" : undefined} className={cx("-mb-px block border-b-2 px-3 py-3 text-[14.5px] font-medium", !current ? "border-olive text-black" : "border-transparent text-cream-muted hover:text-black")}>All articles</Link></li>
        {categories.map((c) => (
          <li key={c.id}><a href={`/blog/category/${c.slug}`} aria-current={current === c.slug ? "page" : undefined} className={cx("-mb-px block border-b-2 px-3 py-3 text-[14.5px] font-medium", current === c.slug ? "border-olive text-black" : "border-transparent text-cream-muted hover:text-black")}>{c.title}</a></li>
        ))}
      </ul>
    </nav>
  );
}

function SearchForm({ q, compact }: { q?: string; compact?: boolean }) {
  return (
    <form action="/blog/search" method="get" role="search" className={cx("flex items-center rounded-full border border-black/15 bg-white pl-4 focus-within:border-olive focus-within:ring-2 focus-within:ring-olive/20", compact ? "h-11" : "h-12")}>
      <Search size={17} aria-hidden className="shrink-0 text-cream-muted" />
      <label htmlFor="blog-q" className="sr-only">Search the Blog</label>
      <input id="blog-q" name="q" type="search" defaultValue={q} placeholder="Search articles" maxLength={120} className="h-full min-w-0 flex-1 bg-transparent px-3 text-[15px] text-black outline-none placeholder:text-cream-muted" />
      <button type="submit" className="mr-1 h-[calc(100%-8px)] rounded-full bg-olive px-4 text-[14px] font-semibold text-cream hover:bg-olive-dark">Search</button>
    </form>
  );
}

function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-16 flex items-center justify-between border-t border-black/10 pt-6">
      {page > 1 ? <a href={href(page - 1)} rel="prev" className="inline-flex items-center gap-2 text-[15px] font-semibold text-black hover:underline"><ArrowLeft size={16} aria-hidden />Newer articles</a> : <span />}
      <p className="text-[14px] text-cream-muted">Page {page} of {pages}</p>
      {page < pages ? <a href={href(page + 1)} rel="next" className="inline-flex items-center gap-2 text-[15px] font-semibold text-black hover:underline">Older articles<ArrowRight size={16} aria-hidden /></a> : <span />}
    </nav>
  );
}

/** Newest-first grid that changes rhythm: two wide stories, then rows of three. */
function StoryGrid({ cards, media, lead = true }: { cards: Card[]; media: Map<string, Media>; lead?: boolean }) {
  const top = lead ? cards.slice(0, 2) : [];
  const rest = lead ? cards.slice(2) : cards;
  return (
    <>
      {top.length > 0 && <div className="grid gap-x-10 gap-y-14 md:grid-cols-2">{top.map((c) => <Story key={c.id} card={c} media={media} big />)}</div>}
      {rest.length > 0 && <div className={cx("grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3", top.length > 0 && "mt-16 border-t border-black/10 pt-14")}>{rest.map((c) => <Story key={c.id} card={c} media={media} />)}</div>}
    </>
  );
}

function Masthead({ crumbs, title, intro, children, aside }: { crumbs?: Crumb[]; title: ReactNode; intro?: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="bg-cream">
      <div className={cx(WRAP, "pb-10 pt-10 md:pb-12 md:pt-14")}>
        {crumbs && <Breadcrumbs items={crumbs} />}
        <div className="mt-6 grid gap-8 md:grid-cols-[1fr_minmax(260px,340px)] md:items-end">
          <div>
            <h1 className="display max-w-[20ch] text-[42px] leading-[1.04] text-black md:text-[64px]">{title}</h1>
            {intro && <p className="mt-5 max-w-[38rem] text-[18px] leading-8 text-cream-muted">{intro}</p>}
          </div>
          {aside}
        </div>
        {children && <div className="mt-10">{children}</div>}
      </div>
    </header>
  );
}

// ------------------------------------------------------------------ home

export type HomeData = { lead: Card | null; picks: Card[]; popular: Card[]; latest: Listing; categories: Category[]; media: Map<string, Media> };

export function BlogHome({ f, d }: { f: Frame; d: HomeData }) {
  const first = d.latest.page === 1;
  const empty = !d.lead && d.latest.total === 0;
  return (
    <Frame f={f}>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Blog", name: "UAEGTM Blog", url: `${SITE}/blog`, description: HOME.meta, publisher: orgLd }} />
      <Masthead
        title={<>Ideas for finding your next <Mark>opportunity</Mark> in the UAE</>}
        intro={HOME.tagline}
        aside={<SearchForm />}
      >
        <TopicNav categories={d.categories} />
      </Masthead>

      {empty ? (
        <section className={cx(WRAP, "py-20 md:py-28")} aria-labelledby="empty-title">
          <div className="max-w-[40rem]">
            <h2 id="empty-title" className="text-[28px] font-semibold leading-tight text-black">The first articles are on their way</h2>
            <p className="mt-4 text-[17px] leading-8 text-cream-muted">Nothing has been published yet. Until then, the Help Center explains how UAEGTM&apos;s searches, credits and exports work, and the product pages show what you can search.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="/help" className="pill pill-dark">Visit the Help Center<ArrowRight size={16} aria-hidden /></a>
              <a href={copyFor("b2b").path} className="pill pill-light">See the B2B Database</a>
            </div>
          </div>
        </section>
      ) : (
        <>
          {first && d.lead && (
            <section aria-label="Featured article" className="bg-cream pb-16 md:pb-20">
              <div className={WRAP}>
                <article className="group relative grid gap-8 md:grid-cols-12 md:items-center md:gap-12">
                  <div className="md:col-span-7"><Cover card={d.lead} media={d.media} ratio="aspect-[4/3] md:aspect-[16/11]" sizes="(min-width: 768px) 680px, 100vw" eager /></div>
                  <div className="md:col-span-5">
                    <Topic card={d.lead} />
                    <h2 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-black md:text-[42px]">
                      <a href={`/blog/${d.lead.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-2 group-hover:underline-offset-[6px]">{d.lead.title}</a>
                    </h2>
                    <p className="mt-5 text-[17.5px] leading-8 text-cream-muted">{d.lead.excerpt}</p>
                    <Meta card={d.lead} className="mt-6" />
                    <span className="mt-7 inline-flex items-center gap-2 border-b-2 border-olive pb-0.5 text-[15px] font-semibold text-black">Read article<ArrowRight size={16} aria-hidden /></span>
                  </div>
                </article>
              </div>
            </section>
          )}

          {d.latest.cards.length > 0 && <section aria-labelledby="latest-title" className={cx(WRAP, "py-16 md:py-20")}>
            <h2 id="latest-title" className="mb-10 text-[28px] font-semibold tracking-[-0.01em] text-black md:text-[32px]">{first ? "Latest articles" : `Latest articles, page ${d.latest.page}`}</h2>
            <StoryGrid cards={d.latest.cards} media={d.media} lead={first} />
            <Pager page={d.latest.page} pages={d.latest.pages} href={(n) => (n === 1 ? "/blog" : `/blog?page=${n}`)} />
          </section>}

          {first && d.picks.length > 0 && (
            <section aria-labelledby="picks-title" className="bg-olive py-16 text-cream md:py-20">
              <div className={WRAP}>
                <h2 id="picks-title" className="display text-[34px] leading-tight md:text-[44px]">Chosen by the editors</h2>
                <ul className="mt-10 grid gap-10 md:grid-cols-3">
                  {d.picks.map((c) => (
                    <li key={c.id} className="group relative border-t border-cream/25 pt-6">
                      <Topic card={c} dark />
                      <h3 className="mt-2 text-[22px] font-semibold leading-snug"><a href={`/blog/${c.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">{c.title}</a></h3>
                      <p className="mt-3 line-clamp-3 text-[15.5px] leading-7 text-cream/75">{c.excerpt}</p>
                      <Meta card={c} dark className="mt-4" />
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {first && d.popular.length > 0 && (
            <section aria-labelledby="popular-title" className={cx(WRAP, "py-16 md:py-20")}>
              <h2 id="popular-title" className="text-[28px] font-semibold text-black md:text-[32px]">Most read</h2>
              <ol className="mt-8 grid gap-x-10 md:grid-cols-2">
                {d.popular.map((c, i) => (
                  <li key={c.id} className="group relative grid grid-cols-[3rem_1fr] border-t border-black/10 py-6">
                    <span aria-hidden className="text-[34px] font-semibold leading-none text-olive/40">{i + 1}</span>
                    <div>
                      <Topic card={c} />
                      <h3 className="mt-1 text-[19px] font-semibold leading-snug text-black"><a href={`/blog/${c.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">{c.title}</a></h3>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
      <HomeClosing signUp={`${f.app}/sign-up`} mail={f.contactEmail} />
    </Frame>
  );
}

// ------------------------------------------------------------------ topic, tag, author and search pages

export function BlogArchive({ f, kind, title, intro, crumbs, listing, media, categories, current, base }: { f: Frame; kind: "category" | "tag" | "author"; title: string; intro: string; crumbs: Crumb[]; listing: Listing; media: Map<string, Media>; categories: Category[]; current?: string; base: string }) {
  return (
    <Frame f={f}>
      <JsonLd data={breadcrumbLd(crumbs.map((c) => ({ name: c.label, url: `${SITE}${c.href ?? base}` })))} />
      <Masthead crumbs={crumbs} title={title} intro={intro} aside={<SearchForm compact />}>
        {kind === "category" && <TopicNav categories={categories} current={current} />}
      </Masthead>
      <section aria-label="Articles" className={cx(WRAP, "py-16 md:py-20")}>
        <p className="mb-10 text-[15px] text-cream-muted">{listing.total} {listing.total === 1 ? "article" : "articles"}</p>
        <StoryGrid cards={listing.cards} media={media} lead={listing.page === 1 && listing.cards.length >= 4} />
        <Pager page={listing.page} pages={listing.pages} href={(n) => (n === 1 ? base : `${base}?page=${n}`)} />
      </section>
      <HomeClosing signUp={`${f.app}/sign-up`} mail={f.contactEmail} />
    </Frame>
  );
}

function highlight(text: string, terms: string[]) {
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-sage px-0.5 text-black">{part}</mark> : part));
}

export function BlogSearch({ f, q, result, media, categories }: { f: Frame; q: string; result: { terms: string[]; hits: Hit[]; total: number; page: number; pages: number }; media: Map<string, Media>; categories: Category[] }) {
  const crumbs: Crumb[] = [{ label: "Blog", href: "/blog" }, { label: "Search" }];
  return (
    <Frame f={f}>
      <Masthead crumbs={crumbs} title={q ? `Results for “${q}”` : "Search the Blog"} intro={q ? `${result.total} ${result.total === 1 ? "article matches" : "articles match"} your search.` : "Search titles, excerpts, article text, topics and tags."} aside={<SearchForm q={q} compact />} />
      <section aria-label="Search results" className={cx(WRAP, "py-14 md:py-16")}>
        {q && !result.hits.length ? (
          <div className="max-w-[38rem]">
            <h2 className="text-[24px] font-semibold text-black">No articles match that search</h2>
            <p className="mt-3 text-[16.5px] leading-7 text-cream-muted">Try fewer or different words, or browse by topic.</p>
            {categories.length > 0 && <ul className="mt-6 flex flex-wrap gap-2">{categories.map((c) => <li key={c.id}><a href={`/blog/category/${c.slug}`} className="inline-flex rounded-full border border-black/15 px-4 py-2 text-[14px] font-medium text-black hover:border-olive">{c.title}</a></li>)}</ul>}
          </div>
        ) : (
          <ul className="divide-y divide-black/10 border-y border-black/10">
            {result.hits.map((h) => (
              <li key={h.id} className="group relative grid gap-5 py-7 sm:grid-cols-[200px_1fr] sm:gap-8">
                <Cover card={h} media={media} sizes="200px" />
                <div>
                  <Topic card={h} />
                  <h2 className="mt-1 text-[22px] font-semibold leading-snug text-black"><a href={`/blog/${h.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">{highlight(h.title, result.terms)}</a></h2>
                  <p className="mt-2 text-[15.5px] leading-7 text-cream-muted">{highlight(h.snippet, result.terms)}</p>
                  <Meta card={h} className="mt-3" />
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pager page={result.page} pages={result.pages} href={(n) => `/blog/search?q=${encodeURIComponent(q)}${n > 1 ? `&page=${n}` : ""}`} />
      </section>
    </Frame>
  );
}

// ------------------------------------------------------------------ article

const CATEGORY_CTA: Record<string, string> = {
  "uae-business-intelligence": "b2b", "lead-generation": "b2b", "market-research": "companies", "sales-prospecting": "people", "local-business-discovery": "local",
  "business-data": "b2b", "marketing-growth": "pricing", "industry-insights": "companies", guides: "b2b", "market-opportunities": "opportunity",
};

function Avatar({ a, media, size = 44 }: { a: Author; media: Map<string, Media>; size?: number }) {
  const p = a.photo ? media.get(a.photo) : undefined;
  if (p)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mediaSrc(p)} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-sage" style={{ width: size, height: size }}>
      {a.slug === "uaegtm-team" ? <LogoSymbol size={Math.round(size * 0.52)} /> : <span className="text-[14px] font-semibold text-olive">{a.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>}
    </span>
  );
}

export function articleLd(p: ArticlePage, c: Content, url: string, image: string | null, authorPages: Set<string>) {
  const a = p.article;
  return [
    {
      "@context": "https://schema.org", "@type": "BlogPosting", headline: c.title, description: c.seo.description || c.excerpt, url, mainEntityOfPage: url,
      ...(image ? { image } : {}), ...(a.publishedAt || a.scheduledAt ? { datePublished: a.publishedAt ?? a.scheduledAt } : {}), dateModified: a.modifiedAt ?? a.publishedAt ?? a.scheduledAt ?? a.updatedAt,
      author: p.authors.map((x) => (x.slug === "uaegtm-team" ? { "@type": "Organization", name: "UAEGTM", url: SITE } : { "@type": "Person", name: x.name, ...(x.role ? { jobTitle: x.role } : {}), ...(authorPages.has(x.slug) ? { url: `${SITE}/blog/author/${x.slug}` } : {}), ...(x.links.length ? { sameAs: x.links.map((l) => l.url) } : {}) })),
      publisher: orgLd, wordCount: a.words, inLanguage: "en",
      ...(p.category ? { articleSection: p.category.title } : {}),
      ...(p.tags.length || c.seo.secondary.length ? { keywords: [c.seo.focus, ...c.seo.secondary, ...p.tags.map((t) => t.name)].filter(Boolean).join(", ") } : {}),
      ...(c.geo.entities.length ? { about: c.geo.entities.map((name) => ({ "@type": "Thing", name })) } : {}),
      ...(c.geo.sources.length ? { citation: c.geo.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url })) } : {}),
    },
    breadcrumbLd([{ name: "Blog", url: `${SITE}/blog` }, ...(p.category ? [{ name: p.category.title, url: `${SITE}/blog/category/${p.category.slug}` }] : []), { name: c.title, url }]),
  ];
}

export function tocOf(blocks: Block[]): TocItem[] {
  return blocks.flatMap((b): TocItem[] => (b.t === "h2" ? [{ id: b.id, text: b.text, level: 2 }] : b.t === "h3" ? [{ id: b.id, text: b.text, level: 3 }] : []));
}

export function BlogArticle({ f, p, blocks, preview, mediaBase, tagPages, authorPages }: { f: Frame; p: ArticlePage; blocks: Block[]; preview?: boolean; mediaBase?: string; tagPages: Set<string>; authorPages: Set<string> }) {
  const a = p.article;
  const c = a.content;
  const url = `${SITE}/blog/${c.slug}`;
  const cover = c.cover ? p.media.get(c.cover) : undefined;
  const ogImage = c.seo.ogImage ? p.media.get(c.seo.ogImage) : cover;
  const toc = tocOf(blocks);
  const date = a.publishedAt ?? a.scheduledAt;
  const updated = a.modifiedAt && date && a.modifiedAt.slice(0, 10) !== date.slice(0, 10) ? a.modifiedAt : null;
  const hasCta = blocks.some((b) => b.t === "cta");
  const cta = !hasCta && p.category ? ctaFor(CATEGORY_CTA[p.category.slug] ?? "b2b") : null;
  const crumbs: Crumb[] = [{ label: "Blog", href: "/blog" }, ...(p.category ? [{ label: p.category.title, href: `/blog/category/${p.category.slug}` }] : []), { label: c.title }];
  const m = { media: p.media, base: mediaBase };
  const src = (x: Media) => mediaSrc(x, mediaBase);
  return (
    <Frame f={f}>
      {!preview && <ViewBeacon slug={c.slug} />}
      <JsonLd data={articleLd(p, c, url, ogImage ? `${SITE}${mediaSrc(ogImage)}` : null, authorPages)} />
      <article>
        <header className="bg-cream">
          <div className={cx(WRAP, "pt-10 md:pt-14")}>
            <Breadcrumbs items={crumbs} />
            <div className="mx-auto mt-10 max-w-[52rem] pb-12 text-center md:mt-14 md:pb-14">
              {p.category && <a href={`/blog/category/${p.category.slug}`} className="text-[14.5px] font-semibold text-olive hover:underline hover:underline-offset-4">{p.category.title}</a>}
              <h1 className="display mt-4 text-[38px] leading-[1.08] text-black md:text-[56px]">{c.title}</h1>
              {c.excerpt && <p className="mx-auto mt-6 max-w-[40rem] text-[19px] leading-8 text-cream-muted md:text-[20px]">{c.excerpt}</p>}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[14.5px] text-cream-muted">
                {p.authors.length > 0 && (
                  <span className="flex items-center gap-3 text-black">
                    <span className="flex -space-x-2">{p.authors.map((x) => <Avatar key={x.id} a={x} media={p.media} size={36} />)}</span>
                    <span className="font-medium">{p.authors.map((x, i) => <span key={x.id}>{i > 0 && " and "}{authorPages.has(x.slug) ? <a href={`/blog/author/${x.slug}`} className="hover:underline">{x.name}</a> : x.name}</span>)}</span>
                  </span>
                )}
                {date ? <span>Published <time dateTime={date}>{dateText(date)}</time></span> : <span>Not published yet</span>}
                {updated && <span>Updated <time dateTime={updated}>{dateText(updated)}</time></span>}
                <span>{readingMinutes(a.words)} min read</span>
              </div>
            </div>
          </div>
          {cover && (
            <div className={cx(WRAP, "pb-0")}>
              <figure className="mx-auto max-w-[1080px] translate-y-10 md:translate-y-14">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(cover)} alt={cover.alt} width={cover.width} height={cover.height} sizes="(min-width: 1120px) 1080px, 100vw" fetchPriority="high" decoding="async" className="h-auto max-h-[620px] w-full rounded-[18px] bg-sage-faint object-cover shadow-[0_30px_60px_-40px_rgb(48_52_45/0.6)]" />
                {cover.caption && <figcaption className="mt-3 text-center text-[14px] text-cream-muted">{cover.caption}</figcaption>}
              </figure>
            </div>
          )}
        </header>

        <div className={cx(WRAP, cover ? "pt-24 md:pt-32" : "pt-14")}>
          <div className="mx-auto grid max-w-[1080px] gap-10 lg:grid-cols-[220px_minmax(0,680px)] lg:justify-between">
            <aside className="lg:order-none">
              {toc.length >= 2 && <div className="lg:sticky lg:top-28"><Toc items={toc} /></div>}
            </aside>
            <div className="min-w-0 pb-6">
              {(c.geo.summary || c.geo.takeaways.length > 0) && (
                <section aria-labelledby="summary-title" className="mb-12 border-l-[3px] border-olive bg-sage-faint px-6 py-6">
                  <h2 id="summary-title" className="text-[15px] font-semibold text-black">{c.geo.summary ? "In short" : "Key takeaways"}</h2>
                  {c.geo.summary && <p className="mt-2 text-[17px] leading-8 text-black/90">{c.geo.summary}</p>}
                  {c.geo.summary && c.geo.takeaways.length > 0 && <h3 className="mt-5 text-[15px] font-semibold text-black">Key takeaways</h3>}
                  {c.geo.takeaways.length > 0 && <ul className="mt-3 space-y-2 text-[16.5px] leading-7">{c.geo.takeaways.map((t, i) => <li key={i} className="relative pl-6 before:absolute before:left-0 before:top-[0.8em] before:h-[2px] before:w-3 before:bg-olive">{t}</li>)}</ul>}
                </section>
              )}
              {c.geo.questions.length > 0 && (
                <section aria-labelledby="questions-title" className="mb-12">
                  <h2 id="questions-title" className="text-[15px] font-semibold text-black">Questions this article answers</h2>
                  <ul className="mt-3 space-y-2 text-[16.5px] leading-7 text-black/90">{c.geo.questions.map((q, i) => <li key={i} className="relative pl-6 before:absolute before:left-0 before:top-[0.5em] before:size-2 before:rounded-full before:border-2 before:border-olive">{q}</li>)}</ul>
                </section>
              )}

              <BlogBody blocks={blocks} m={m} />

              {c.geo.sources.length > 0 && (
                <section aria-labelledby="sources-title" className="mt-16 border-t border-black/10 pt-8">
                  <h2 id="sources-title" className="text-[18px] font-semibold text-black">Sources</h2>
                  <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-7 marker:text-cream-muted">{c.geo.sources.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-olive underline decoration-olive/40 underline-offset-4 hover:decoration-olive">{s.title}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ol>
                  {c.geo.verifiedAt && <p className="mt-4 text-[14px] text-cream-muted">Facts checked on {dateText(c.geo.verifiedAt)}.</p>}
                </section>
              )}
              {!c.geo.sources.length && c.geo.verifiedAt && <p className="mt-12 text-[14px] text-cream-muted">Facts checked on {dateText(c.geo.verifiedAt)}.</p>}

              <div className="mt-14 flex flex-col gap-6 border-t border-black/10 pt-8 sm:flex-row sm:items-start sm:justify-between">
                {p.tags.length > 0 ? (
                  <ul aria-label="Tags" className="flex flex-wrap gap-2">
                    {p.tags.map((t) => <li key={t.id}>{tagPages.has(t.slug) ? <a href={`/blog/tag/${t.slug}`} className="inline-flex rounded-full bg-sage-faint px-3 py-1.5 text-[13.5px] font-medium text-black hover:bg-sage">{t.name}</a> : <span className="inline-flex rounded-full bg-sage-faint px-3 py-1.5 text-[13.5px] font-medium text-black">{t.name}</span>}</li>)}
                  </ul>
                ) : <span />}
                <Share url={url} title={c.title} />
              </div>

              {p.authors.length > 0 && (
                <section aria-label="About the author" className="mt-12 space-y-6">
                  {p.authors.map((x) => (
                    <div key={x.id} className="flex gap-5 rounded-[18px] border border-black/10 bg-white p-6">
                      <Avatar a={x} media={p.media} size={56} />
                      <div>
                        <p className="text-[17px] font-semibold text-black">{authorPages.has(x.slug) ? <a href={`/blog/author/${x.slug}`} className="hover:underline">{x.name}</a> : x.name}</p>
                        {x.role && <p className="text-[14px] text-cream-muted">{x.role}</p>}
                        {x.bio && <p className="mt-2 text-[15.5px] leading-7 text-black/85">{x.bio}</p>}
                        {x.links.length > 0 && <p className="mt-3 flex flex-wrap gap-4 text-[14px]">{x.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer me" className="font-medium text-olive underline underline-offset-4">{l.label}</a>)}</p>}
                      </div>
                    </div>
                  ))}
                </section>
              )}
            </div>
          </div>
        </div>
      </article>

      {(p.previous || p.next) && (
        <nav aria-label="More articles" className={cx(WRAP, "mt-16")}>
          <div className="mx-auto grid max-w-[1080px] gap-4 border-y border-black/10 py-8 md:grid-cols-2">
            {p.previous ? (
              <a href={`/blog/${p.previous.slug}`} rel="prev" className="group block">
                <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-olive"><ArrowLeft size={15} aria-hidden />Previous article</span>
                <span className="mt-2 block text-[19px] font-semibold leading-snug text-black group-hover:underline group-hover:underline-offset-4">{p.previous.title}</span>
              </a>
            ) : <span />}
            {p.next && (
              <a href={`/blog/${p.next.slug}`} rel="next" className="group block md:text-right">
                <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-olive">Next article<ArrowRight size={15} aria-hidden /></span>
                <span className="mt-2 block text-[19px] font-semibold leading-snug text-black group-hover:underline group-hover:underline-offset-4">{p.next.title}</span>
              </a>
            )}
          </div>
        </nav>
      )}

      {p.related.length > 0 && (
        <section aria-labelledby="related-title" className={cx(WRAP, "py-16 md:py-20")}>
          <h2 id="related-title" className="mb-10 text-[28px] font-semibold text-black">Related articles</h2>
          <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{p.related.map((r) => <Story key={r.id} card={r} media={p.media} />)}</div>
        </section>
      )}

      <div className={cx(WRAP, "pb-16", !p.related.length && "pt-16")}>
        {cta && (
          <aside aria-label="From UAEGTM" className="grid gap-6 rounded-[22px] bg-olive px-7 py-9 text-cream md:grid-cols-[1fr_auto] md:items-center md:px-12">
            <div>
              <p className="display text-[28px] leading-tight md:text-[34px]">{cta.title}</p>
              <p className="mt-3 max-w-[36rem] text-[16px] leading-7 text-cream/80">{cta.line}</p>
            </div>
            <a href={cta.href} className="pill pill-sage justify-self-start whitespace-nowrap">{cta.label}<ArrowRight size={16} aria-hidden /></a>
          </aside>
        )}
        <p className="mt-10"><Link href="/blog" className="inline-flex items-center gap-2 text-[15px] font-semibold text-black hover:underline"><ArrowLeft size={16} aria-hidden />Back to the Blog</Link></p>
      </div>
    </Frame>
  );
}
