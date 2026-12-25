import { getCloudflareContext } from "@opennextjs/cloudflare";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ArticleEditor } from "@/components/admin/help/article-editor";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { editorContext } from "@/lib/help/admin-page";
import { adminArticle, revisions } from "@/lib/help/service";

export const dynamic = "force-dynamic";

export default async function EditHelpArticle({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const id = (await params).id;
  const a = await adminArticle(core, id);
  if (!a) notFound();
  const { env } = await getCloudflareContext({ async: true });
  const [ctx, revs] = await Promise.all([editorContext(core, (env as unknown as { APP_ENV?: string }).APP_ENV), revisions(core, id)]);
  const initial = { id: a.id, title: a.title, slug: a.slug, categoryId: a.categoryId, description: a.description, body: a.body, author: a.author, featuredImage: a.featuredImage, featured: a.featured, gettingStarted: a.gettingStarted, tags: a.tags, related: a.related, seoTitle: a.seoTitle, metaDescription: a.metaDescription, canonical: a.canonical, status: a.status, createdAt: a.createdAt, updatedAt: a.updatedAt, publishedAt: a.publishedAt, scheduledAt: a.scheduledAt };
  return (
    <>
      <PageHeader title={a.title} description={`/help/articles/${a.slug} · ${a.views} views · ${a.helpful} helpful, ${a.unhelpful} not helpful`} />
      <ArticleEditor key={a.updatedAt} initial={initial} slugs={ctx.slugs.filter((s) => s !== a.slug)} categories={ctx.categories} media={ctx.media} values={ctx.values} revisions={revs.map((r) => ({ id: r.id, title: r.title, description: r.description, body: r.body, changedBy: r.changedBy, note: r.note, createdAt: r.createdAt }))} />
    </>
  );
}
