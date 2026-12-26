import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ArticleEditor } from "@/components/admin/blog/editor";
import { getAdminAccess } from "@/lib/admin/guard";
import { editorContext, LINKABLE_PAGES } from "@/lib/blog/admin-page";
import { SITE_PATHS } from "@/lib/blog/public";
import { adminArticle, mediaByIds, revisions, working } from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { siteHome, type HostEnv } from "@/lib/hosts";

// Admin → Blog → edit an article (C-141). The editor gets the working content (pending changes of a published
// article, or the article itself), the version it's based on, and what its pickers and checks need.
export const dynamic = "force-dynamic";

export default async function EditBlogArticle({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const id = (await params).id;
  const a = await adminArticle(core, id);
  if (!a) notFound();
  const c = working(a);
  const ids = [c.cover, c.seo.ogImage, ...[...c.body.matchAll(/\/blog\/media\/([A-Za-z0-9-]{8,64})/g)].map((m) => m[1])].filter((x): x is string => !!x);
  const [ctx, revs, media] = await Promise.all([editorContext(core), revisions(core, id), mediaByIds(core, ids)]);
  const { env } = await getCloudflareContext({ async: true });
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/blog/articles" className="text-muted hover:text-ink hover:underline">← All articles</Link></p>
      <h1 className="sr-only">Edit article: {c.title || "Untitled article"}</h1>
      <ArticleEditor
        key={`${a.id}-${a.version}`}
        meta={{ id: a.id, status: a.status, version: a.version, liveSlug: a.slug, publishedAt: a.publishedAt, scheduledAt: a.scheduledAt, modifiedAt: a.modifiedAt, updatedAt: a.updatedAt, updatedBy: a.updatedBy, hasDraft: !!a.draft, views: a.views }}
        content={c} categories={ctx.categories} tags={ctx.tags} authors={ctx.authors} live={ctx.live} sitePaths={[...SITE_PATHS]} pages={LINKABLE_PAGES}
        media={[...media.values()]} revisions={revs.map((r) => ({ id: r.id, version: r.version, status: r.status, note: r.note, changedBy: r.changedBy, createdAt: r.createdAt, title: r.content.title }))}
        site={siteHome(env as unknown as HostEnv).replace(/\/$/, "") || "https://uaegtm.com"}
      />
    </>
  );
}
