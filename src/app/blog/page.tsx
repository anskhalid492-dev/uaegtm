import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogHome } from "@/components/blog/blog-pages";
import { blogContext, robotsFor } from "@/lib/blog/public";
import { coversOf, pageParam } from "@/lib/blog/route-data";
import { homeSections, listing, navCategories } from "@/lib/blog/service";
import { copyFor } from "@/lib/marketing/inventory";

// Public Blog home (C-141). Read fresh: articles change in the admin. Not indexed until something is published.
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ page?: string | string[] }> };
const COPY = copyFor("blog");

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const c = await blogContext();
  const page = pageParam((await searchParams).page);
  const any = c.core ? (await listing(c.core)).total > 0 : false;
  const path = page > 1 ? `/blog?page=${page}` : "/blog";
  const title = page > 1 ? `${COPY.seoTitle.replace(/ \| UAEGTM$/, "")}, page ${page} | UAEGTM` : COPY.seoTitle;
  return {
    title: { absolute: title }, description: COPY.meta, alternates: { canonical: path, types: { "application/rss+xml": "/blog/feed.xml" } }, robots: robotsFor(c.settings, any),
    openGraph: { type: "website", url: path, siteName: "UAEGTM", title, description: COPY.meta, images: [{ url: "/brand/og-image.png", width: 1200, height: 630 }] },
  };
}

export default async function Page({ searchParams }: Props) {
  const c = await blogContext();
  if (!c.open || !c.core) notFound();
  const page = pageParam((await searchParams).page);
  const sections = await homeSections(c.core);
  const [latest, categories] = await Promise.all([listing(c.core, { page, exclude: sections.lead ? [sections.lead.id] : [] }), navCategories(c.core)]);
  if (page > latest.pages) notFound();
  const media = await coversOf(c.core, [...(sections.lead ? [sections.lead] : []), ...latest.cards]);
  return <BlogHome f={c} d={{ ...sections, latest, categories, media }} />;
}
