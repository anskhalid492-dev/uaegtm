import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpAuthor } from "@/components/help/help-pages";
import { authorName } from "@/lib/help/authors";
import { helpContext, robotsFor } from "@/lib/help/public";
import { publicByAuthor } from "@/lib/help/service";

// A Help Center author and their published articles (founder, 2026-12-25).
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const load = async (slug: string) => {
  const c = await helpContext();
  return { c, r: c.open && c.core && /^[a-z0-9-]{1,60}$/.test(slug) ? await publicByAuthor(c.core, slug) : null };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const { c, r } = await load(slug);
  if (!r) return { robots: { index: false } };
  const name = authorName(r.name);
  const title = `${name}: Help Center Articles | UAEGTM`;
  const description = `Every UAEGTM Help Center guide written by ${name}: searches, databases, credits, workspaces, integrations and privacy.`;
  return { title: { absolute: title }, description, alternates: { canonical: `/help/authors/${slug}` }, robots: robotsFor(c.settings) };
}

export default async function Page({ params }: Props) {
  const { c, r } = await load((await params).slug);
  if (!r) notFound();
  return <HelpAuthor f={c} name={r.name} articles={r.articles} />;
}
