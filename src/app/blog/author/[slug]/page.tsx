import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArchive } from "@/components/blog/blog-pages";
import { blogContext, robotsFor } from "@/lib/blog/public";
import { AUTHOR_PAGE_MIN, coversOf, pageParam } from "@/lib/blog/route-data";
import { listing, publicAuthor } from "@/lib/blog/service";

// An author's articles (C-141). The page exists only once the author has enough published work to be worth one.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string | string[] }> };

const load = async (slug: string, page: number) => {
  const c = await blogContext();
  if (!c.open || !c.core) return { c, a: null, list: null };
  const a = await publicAuthor(c.core, slug);
  const list = a ? await listing(c.core, { authorId: a.id, page }) : null;
  return { c, a: list && list.total >= AUTHOR_PAGE_MIN ? a : null, list };
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const page = pageParam((await searchParams).page);
  const { c, a } = await load((await params).slug, page);
  if (!a) return { robots: { index: false } };
  const title = `${a.name}, author${page > 1 ? `, page ${page}` : ""} | UAEGTM Blog`.slice(0, 70);
  const description = a.bio || `Articles by ${a.name} on the UAEGTM Blog.`;
  return { title: { absolute: title }, description, alternates: { canonical: `/blog/author/${a.slug}${page > 1 ? `?page=${page}` : ""}` }, robots: robotsFor(c.settings) };
}

export default async function Page({ params, searchParams }: Props) {
  const page = pageParam((await searchParams).page);
  const { c, a, list } = await load((await params).slug, page);
  if (!a || !list || !c.core || page > list.pages) notFound();
  const media = await coversOf(c.core, list.cards);
  return <BlogArchive f={c} kind="author" title={a.name} intro={[a.role, a.bio].filter(Boolean).join(". ")} crumbs={[{ label: "Blog", href: "/blog" }, { label: a.name }]} listing={list} media={media} categories={[]} base={`/blog/author/${a.slug}`} />;
}
