import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { BlogArticle } from "@/components/blog/blog-pages";
import { getAdminAccess } from "@/lib/admin/guard";
import { blocksOf } from "@/lib/blog/content";
import { blogContext } from "@/lib/blog/public";
import { pageSets } from "@/lib/blog/route-data";
import { adminArticle, pageFor, working } from "@/lib/blog/service";

// Draft preview (C-141): the public article page drawn from the article's working content (unpublished changes
// included), for signed-in admins only. It lives under /admin, so it's never cached or indexed (security headers)
// and needs the admin session; next.config.ts lets the editor frame it (same origin only).
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Article preview | UAEGTM Admin", robots: { index: false, follow: false } };

export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const c = await blogContext();
  if (!c.core) notFound();
  const a = await adminArticle(c.core, (await params).id);
  if (!a) notFound();
  const content = working(a);
  const p = await pageFor(c.core, { ...a, content });
  return (
    <>
      <p role="status" className="sticky top-0 z-50 bg-black px-4 py-2 text-center text-[13px] font-medium text-cream">Preview of the {a.draft ? "unpublished changes" : a.status} version. Readers {a.status === "published" ? "see the published version" : "can't see this yet"}.</p>
      <BlogArticle f={c} p={p} blocks={blocksOf(content)} preview mediaBase="/api/admin/blog/media" {...(await pageSets(c.core))} />
    </>
  );
}
