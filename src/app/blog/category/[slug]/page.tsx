import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArchive } from "@/components/blog/blog-pages";
import { blogContext, robotsFor } from "@/lib/blog/public";
import { coversOf, pageParam } from "@/lib/blog/route-data";
import { listing, navCategories, publicCategory } from "@/lib/blog/service";

// A Blog topic (C-141): visible categories with at least one published article; hidden or empty ones are 404.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string | string[] }> };

const load = async (slug: string, page: number) => {
  const c = await blogContext();
  if (!c.open || !c.core) return { c, cat: null, list: null };
  const cat = await publicCategory(c.core, slug);
  const list = cat ? await listing(c.core, { categoryId: cat.id, page }) : null;
  return { c, cat: list?.total ? cat : null, list };
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const page = pageParam((await searchParams).page);
  const { c, cat } = await load((await params).slug, page);
  if (!cat) return { robots: { index: false } };
  const title = cat.seoTitle || `${cat.title}${page > 1 ? `, page ${page}` : ""} | UAEGTM Blog`.slice(0, 70);
  const description = cat.metaDescription || cat.description || `Articles about ${cat.title.toLowerCase()} from the UAEGTM Blog.`;
  const path = `/blog/category/${cat.slug}${page > 1 ? `?page=${page}` : ""}`;
  return { title: { absolute: title }, description, alternates: { canonical: path }, robots: robotsFor(c.settings), openGraph: { type: "website", url: path, siteName: "UAEGTM", title, description, images: [{ url: "/brand/og-image.png", width: 1200, height: 630 }] } };
}

export default async function Page({ params, searchParams }: Props) {
  const page = pageParam((await searchParams).page);
  const { c, cat, list } = await load((await params).slug, page);
  if (!cat || !list || !c.core || page > list.pages) notFound();
  const [categories, media] = await Promise.all([navCategories(c.core), coversOf(c.core, list.cards)]);
  return <BlogArchive f={c} kind="category" title={cat.title} intro={cat.description} crumbs={[{ label: "Blog", href: "/blog" }, { label: cat.title }]} listing={list} media={media} categories={categories} current={cat.slug} base={`/blog/category/${cat.slug}`} />;
}
