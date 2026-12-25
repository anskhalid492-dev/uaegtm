import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpSearchResults } from "@/components/help/help-pages";
import { helpContext } from "@/lib/help/public";
import { publicCategories, search } from "@/lib/help/service";

// Help Center search results. Never indexed (brief: no indexable search-result URLs); also disallowed in robots.txt.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Search the Help Center | UAEGTM" }, robots: { index: false, follow: true } };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const c = await helpContext();
  if (!c.open || !c.core) notFound();
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const [{ terms, hits }, categories] = await Promise.all([search(c.core, q), publicCategories(c.core, c.settings)]);
  return <HelpSearchResults f={c} q={q} terms={terms} hits={hits} categories={categories} />;
}
