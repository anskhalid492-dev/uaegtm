import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-pages";
import { blocksOf } from "@/lib/blog/content";
import { blogContext, mediaSrc, robotsFor } from "@/lib/blog/public";
import { pageSets } from "@/lib/blog/route-data";
import { metaOf, seoTitleOf } from "@/lib/blog/seo";
import { publicArticle, redirectFor } from "@/lib/blog/service";

// A published blog article, rendered on the server (C-141). Drafts, articles in review, unpublished and
// archived articles are 404. An old address of a renamed article redirects permanently to the current one.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

const load = async (slug: string) => {
  const c = await blogContext();
  if (!c.open || !c.core || !/^[a-z0-9-]{2,100}$/.test(slug)) return { c, p: null };
  return { c, p: await publicArticle(c.core, slug) };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { c, p } = await load((await params).slug);
  if (!p) return { robots: { index: false } };
  const a = p.article;
  const k = a.content;
  const title = seoTitleOf(k);
  const description = metaOf(k);
  const path = `/blog/${k.slug}`;
  const og = k.seo.ogImage ? p.media.get(k.seo.ogImage) : k.cover ? p.media.get(k.cover) : undefined;
  const ogTitle = k.seo.ogTitle || k.title;
  const ogDescription = k.seo.ogDescription || description;
  return {
    title: { absolute: title }, description, alternates: { canonical: k.seo.canonical || path }, robots: robotsFor(c.settings, k.seo.index),
    authors: p.authors.map((x) => ({ name: x.name })),
    openGraph: {
      type: "article", url: path, siteName: "UAEGTM", title: ogTitle, description: ogDescription,
      ...(a.publishedAt ? { publishedTime: a.publishedAt } : {}), ...(a.modifiedAt ? { modifiedTime: a.modifiedAt } : {}),
      ...(p.category ? { section: p.category.title } : {}), tags: p.tags.map((t) => t.name),
      images: [og ? { url: mediaSrc(og), width: og.width, height: og.height, alt: og.alt } : { url: "/brand/og-image.png", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription },
  };
}

export default async function Page({ params }: Props) {
  const slug = (await params).slug;
  const { c, p } = await load(slug);
  if (!p) {
    const to = c.open && c.core && /^[a-z0-9-]{2,100}$/.test(slug) ? await redirectFor(c.core, slug) : null;
    if (to) permanentRedirect(`/blog/${to}`);
    notFound();
  }
  const sets = await pageSets(c.core!);
  return <BlogArticle f={c} p={p} blocks={blocksOf(p.article.content)} {...sets} />;
}
