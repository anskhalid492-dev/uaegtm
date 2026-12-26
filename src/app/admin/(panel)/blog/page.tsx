import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { NewArticleButton } from "@/components/admin/blog/actions";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { buttonClass, Notice, PageHeader, StatCard, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/blog/admin-page";
import { adminArticles, adminStats, getSettings, type Article } from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { siteHome, type HostEnv } from "@/lib/hosts";

// Admin → Content → Blog: real counts from the database, what changed lately, what's waiting, and shortcuts.
export const dynamic = "force-dynamic";

function List({ title, rows, empty, when }: { title: string; rows: Article[]; empty: string; when: (a: Article) => string | null }) {
  return (
    <section aria-labelledby={`l-${title}`} className="rounded border border-line bg-white">
      <h2 id={`l-${title}`} className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">{title}</h2>
      {rows.length === 0 ? <p className="px-4 py-6 text-sm text-muted">{empty}</p> : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
              <span className="min-w-0"><Link href={`/admin/blog/articles/${r.id}`} className="font-medium text-ink hover:underline">{r.title || "Untitled article"}</Link><span className="block text-xs text-muted">{formatUaeTime(when(r))}</span></span>
              <StatusBadge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function BlogAdmin() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const [stats, settings, updated, published, review] = await Promise.all([
    adminStats(core), getSettings(core),
    adminArticles(core, { sort: "updated" }), adminArticles(core, { status: "live", sort: "published" }), adminArticles(core, { status: "review", sort: "updated" }),
  ]);
  const site = siteHome(env as unknown as HostEnv).replace(/\/$/, "");
  return (
    <>
      <PageHeader title="Blog" description={`The publication at /blog. The public Blog is ${settings.open ? "open" : "switched off"}${settings.open && !settings.indexing ? " and hidden from search engines" : ""}.`} actions={<NewArticleButton />} />
      <BlogTabs current="" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <StatCard label="Articles" value={stats.total} />
        <StatCard label="Published" value={stats.published} hint={stats.pending ? `${stats.pending} with unpublished changes` : undefined} />
        <StatCard label="Drafts" value={stats.drafts} />
        <StatCard label="In review" value={stats.review} />
        <StatCard label="Scheduled" value={stats.scheduled} />
        <StatCard label="Unpublished" value={stats.unpublished} />
        <StatCard label="Archived" value={stats.archived} />
        <StatCard label="Article views" value={stats.views.toLocaleString("en-US")} hint="Counted on article pages" />
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        <a href={`${site}/blog`} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary", size: "sm" })}>View the Blog</a>
        <Link href="/admin/blog/categories" className={buttonClass({ variant: "secondary", size: "sm" })}>Manage topics</Link>
        <Link href="/admin/blog/authors" className={buttonClass({ variant: "secondary", size: "sm" })}>Manage authors</Link>
        <Link href="/admin/blog/media" className={buttonClass({ variant: "secondary", size: "sm" })}>Media library</Link>
        <Link href="/admin/blog/seo" className={buttonClass({ variant: "secondary", size: "sm" })}>SEO overview</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <List title="Waiting for review" rows={review.rows.slice(0, 6)} empty="Nothing is waiting for review." when={(a) => a.updatedAt} />
        <List title="Recently updated" rows={updated.rows.slice(0, 6)} empty="No articles yet. Start one with New article." when={(a) => a.updatedAt} />
        <List title="Recently published" rows={published.rows.slice(0, 6)} empty="Nothing has been published yet." when={(a) => a.publishedAt ?? a.scheduledAt} />
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <Notice tone="info" title="Newsletter: not set up">UAEGTM has no newsletter provider, consent record or unsubscribe flow yet, so the Blog shows no signup form and collects no addresses. Choosing a provider is a founder decision.</Notice>
        <Notice tone="info" title="Analytics: article views only">Each article counts page views (one per browser session, nothing personal stored). Visitors, traffic sources and conversions need an analytics tool, which isn&apos;t connected.</Notice>
      </div>
    </>
  );
}
