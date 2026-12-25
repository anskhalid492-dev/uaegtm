import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpHome } from "@/components/help/help-pages";
import { helpContext, robotsFor } from "@/lib/help/public";
import { publicCategories, publicLists } from "@/lib/help/service";

// Public Help Center home (founder brief, 2026-12-25). Read fresh: articles, counts and settings change in the admin.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await helpContext();
  const s = c.settings;
  return { title: { absolute: s.seoTitle }, description: s.seoDescription, alternates: { canonical: "/help" }, robots: robotsFor(s, c.open), openGraph: { type: "website", url: "/help", siteName: "UAEGTM", title: s.seoTitle, description: s.seoDescription, images: [{ url: "/brand/og-image.png", width: 1200, height: 630 }] } };
}

export default async function Page() {
  const c = await helpContext();
  if (!c.open || !c.core) notFound();
  const [categories, lists] = await Promise.all([publicCategories(c.core, c.settings), publicLists(c.core, c.settings)]);
  return <HelpHome f={c} categories={categories} lists={lists} />;
}
