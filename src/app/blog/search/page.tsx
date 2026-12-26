import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogSearch } from "@/components/blog/blog-pages";
import { blogContext } from "@/lib/blog/public";
import { coversOf, pageParam } from "@/lib/blog/route-data";
import { navCategories, search } from "@/lib/blog/service";

// Blog search results (C-141). Never indexed; also disallowed in robots.txt.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Search the Blog | UAEGTM" }, robots: { index: false, follow: true } };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  const c = await blogContext();
  if (!c.open || !c.core) notFound();
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const [result, categories] = await Promise.all([search(c.core, q, pageParam(sp.page)), navCategories(c.core)]);
  const media = await coversOf(c.core, result.hits);
  return <BlogSearch f={c} q={q} result={result} media={media} categories={categories} />;
}
