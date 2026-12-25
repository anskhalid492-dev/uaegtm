import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpArticle } from "@/components/help/help-pages";
import { fill, parse } from "@/lib/help/markdown";
import { helpContext, robotsFor } from "@/lib/help/public";
import { publicArticle } from "@/lib/help/service";

// A published Help article, rendered on the server. Drafts, unpublished and archived articles are 404.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

const load = async (slug: string) => {
  const c = await helpContext();
  return { c, r: c.open && c.core ? await publicArticle(c.core, slug) : null };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { c, r } = await load((await params).slug);
  if (!r) return { robots: { index: false } };
  const a = r.article;
  const title = a.seoTitle ?? `${a.title} | UAEGTM Help`.slice(0, 70);
  const description = a.metaDescription ?? a.description.slice(0, 170);
  const path = `/help/articles/${a.slug}`;
  return {
    title: { absolute: title }, description, alternates: { canonical: a.canonical ?? path }, robots: robotsFor(c.settings),
    openGraph: { type: "article", url: path, siteName: "UAEGTM", title, description, modifiedTime: a.updatedAt, ...(a.publishedAt ? { publishedTime: a.publishedAt } : {}), images: [{ url: a.featuredImage ? `/help/media/${a.featuredImage}` : "/brand/og-image.png" }] },
  };
}

export default async function Page({ params }: Props) {
  const { c, r } = await load((await params).slug);
  if (!r) notFound();
  const blocks = parse(fill(r.article.body, await c.values()));
  return <HelpArticle f={c} article={r.article} category={r.category} blocks={blocks} related={r.related} />;
}
