import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { Redirects } from "@/components/admin/blog/managers";
import { StatusBadge } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/blog/admin-page";
import { SITE_PATHS } from "@/lib/blog/public";
import { seoChecks } from "@/lib/blog/seo";
import { adminArticles, liveArticles, mediaByIds, redirects, working } from "@/lib/blog/service";

// Admin → Blog → SEO: which checks fail on which articles (published first), and the redirects left by renamed
// articles. Built from the articles' own data; no scores and no ranking claims.
export const dynamic = "force-dynamic";

export default async function BlogSeo() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [published, others, live, redirs] = await Promise.all([adminArticles(core, { status: "live", sort: "published" }), adminArticles(core, { sort: "updated" }), liveArticles(core), redirects(core)]);
  const rows = [...published.rows, ...others.rows.filter((r) => !published.rows.some((p) => p.id === r.id) && r.status !== "archived")];
  const media = await mediaByIds(core, rows.map((r) => working(r).cover).filter((x): x is string => !!x));
  const report = rows.map((r) => ({ r, fails: seoChecks(working(r), { liveSlugs: new Set(live.filter((x) => x.id !== r.id).map((x) => x.slug)), sitePaths: SITE_PATHS, media, dated: !!(r.publishedAt || r.scheduledAt) }).filter((x) => x.level === "fix" && !x.ok) }));
  return (
    <>
      <PageHeader title="SEO overview" description="Checks that fail for each article's current content. Fix them in the article's SEO panel." />
      <BlogTabs current="seo" />
      <div className="relative mb-8 overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="SEO checks by article">
        <table className="w-full min-w-[48rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Article</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">To fix</th></tr></thead>
          <tbody>
            {report.length === 0 && <tr><td colSpan={3} className="px-3 py-8 text-center text-muted">No articles yet.</td></tr>}
            {report.map(({ r, fails }) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="px-3 py-2"><Link href={`/admin/blog/articles/${r.id}`} className="font-medium hover:underline">{working(r).title || "Untitled article"}</Link><p className="text-xs text-muted">/blog/{r.slug}</p></td>
                <td className="px-3 py-2">{STATUS_LABEL[r.status]}</td>
                <td className="px-3 py-2">{fails.length === 0 ? <StatusBadge tone="ok">Checks pass</StatusBadge> : <ul className="space-y-0.5 text-xs">{fails.map((f) => <li key={f.key}><span className="font-medium">{f.label}:</span> {f.detail}</li>)}</ul>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Redirects rows={redirs} />
    </>
  );
}
