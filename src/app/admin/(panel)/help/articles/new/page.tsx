import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AccessDenied } from "@/components/admin/access-denied";
import { ArticleEditor } from "@/components/admin/help/article-editor";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { editorContext } from "@/lib/help/admin-page";

export const dynamic = "force-dynamic";

export default async function NewHelpArticle() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { env } = await getCloudflareContext({ async: true });
  const ctx = await editorContext(await getCoreDb(), (env as unknown as { APP_ENV?: string }).APP_ENV);
  const blank = { id: null, title: "", slug: "", categoryId: "", description: "", body: "", author: "UAEGTM team", featuredImage: null, featured: false, gettingStarted: false, tags: [], related: [], seoTitle: null, metaDescription: null, canonical: null, status: "draft", createdAt: null, updatedAt: null, publishedAt: null, scheduledAt: null };
  return (
    <>
      <PageHeader title="New article" description="Saved as a draft. Publish or schedule it once it's ready." />
      <ArticleEditor initial={blank} revisions={[]} {...ctx} />
    </>
  );
}
