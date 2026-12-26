import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArchive } from "@/components/blog/blog-pages";
import { blogContext, robotsFor } from "@/lib/blog/public";
import { coversOf, pageParam } from "@/lib/blog/route-data";
import { listing, publicTag } from "@/lib/blog/service";

// A tag's archive (C-141): only for tags switched on in the admin with enough published articles. Others are 404,
// so the Blog never grows thin tag pages on its own.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string | string[] }> };

const load = async (slug: string, page: number) => {
  const c = await blogContext();
  if (!c.open || !c.core) return { c, t: null, list: null };
  const t = await publicTag(c.core, slug);
  return { c, t, list: t ? await listing(c.core, { tagId: t.id, page }) : null };
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const page = pageParam((await searchParams).page);
  const { c, t } = await load((await params).slug, page);
  if (!t) return { robots: { index: false } };
  const title = `${t.name}${page > 1 ? `, page ${page}` : ""} | UAEGTM Blog`.slice(0, 70);
  return { title: { absolute: title }, description: t.description || `UAEGTM Blog articles tagged ${t.name}.`, alternates: { canonical: `/blog/tag/${t.slug}${page > 1 ? `?page=${page}` : ""}` }, robots: robotsFor(c.settings) };
}

export default async function Page({ params, searchParams }: Props) {
  const page = pageParam((await searchParams).page);
  const { c, t, list } = await load((await params).slug, page);
  if (!t || !list || !c.core || page > list.pages) notFound();
  const media = await coversOf(c.core, list.cards);
  return <BlogArchive f={c} kind="tag" title={t.name} intro={t.description} crumbs={[{ label: "Blog", href: "/blog" }, { label: t.name }]} listing={list} media={media} categories={[]} base={`/blog/tag/${t.slug}`} />;
}
