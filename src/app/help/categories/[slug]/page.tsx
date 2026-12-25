import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpCategory } from "@/components/help/help-pages";
import { helpContext, robotsFor } from "@/lib/help/public";
import { PAGE_SIZE, publicCategory } from "@/lib/help/service";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };
const pageOf = (p?: string) => Math.max(1, Math.min(100, Number.parseInt(p ?? "1", 10) || 1));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const c = await helpContext();
  const { slug } = await params;
  const page = pageOf((await searchParams).page);
  const r = c.open && c.core ? await publicCategory(c.core, slug, page) : null;
  if (!r) return { robots: { index: false } };
  const title = `${r.category.title}: Help Articles | UAEGTM`.slice(0, 70);
  const path = `/help/categories/${slug}${page > 1 ? `?page=${page}` : ""}`;
  return { title: { absolute: title }, description: r.category.description, alternates: { canonical: path }, robots: robotsFor(c.settings), openGraph: { type: "website", url: path, siteName: "UAEGTM", title, description: r.category.description } };
}

export default async function Page({ params, searchParams }: Props) {
  const c = await helpContext();
  if (!c.open || !c.core) notFound();
  const page = pageOf((await searchParams).page);
  const r = await publicCategory(c.core, (await params).slug, page);
  if (!r || (page > 1 && !r.articles.length)) notFound();
  return <HelpCategory f={c} category={r.category} articles={r.articles} page={page} pages={Math.max(1, Math.ceil(r.total / PAGE_SIZE))} />;
}
