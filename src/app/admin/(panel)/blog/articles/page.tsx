import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { ArticleRowMenu, NewArticleButton } from "@/components/admin/blog/actions";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { Button, cx, Input, PageHeader, Select, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/blog/admin-page";
import { SITE_PATHS } from "@/lib/blog/public";
import { seoChecks, seoIssues } from "@/lib/blog/seo";
import { adminArticles, authors, categories, liveArticles, mediaByIds, STATUSES, working, type AdminFilter } from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { siteHome, type HostEnv } from "@/lib/hosts";

// Admin → Blog → Articles: every article with status tabs, filters and search; the SEO column counts the
// checks that fail for the article's current content (see lib/blog/seo.ts), not a score.
export const dynamic = "force-dynamic";
const SORTS = { updated: "Recently updated", published: "Publication date", title: "Title", views: "Most viewed" } as const;

export default async function BlogArticles({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const core = await getCoreDb();
  const f: AdminFilter = {
    q: sp.q?.trim().slice(0, 100) || undefined,
    status: (STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as AdminFilter["status"]) : undefined,
    category: sp.category || undefined, author: sp.author || undefined, from: sp.from || undefined, to: sp.to || undefined,
    sort: sp.sort && sp.sort in SORTS ? (sp.sort as AdminFilter["sort"]) : "updated",
    page: Math.max(1, Number(sp.page) || 1),
  };
  const [list, cats, auths, live] = await Promise.all([adminArticles(core, f), categories(core), authors(core), liveArticles(core)]);
  const media = await mediaByIds(core, list.rows.map((r) => working(r).cover).filter((x): x is string => !!x));
  const { env } = await getCloudflareContext({ async: true });
  const site = siteHome(env as unknown as HostEnv).replace(/\/$/, "");
  const catName = new Map(cats.map((c) => [c.id, c.title]));
  const authName = new Map(auths.map((a) => [a.id, a.name]));
  const keep = (over: Record<string, string>) => `/admin/blog/articles?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]), ...over })}`;
  const label = "mb-1 block text-xs font-medium text-muted";
  return (
    <>
      <PageHeader title="Articles" description="Write, review, schedule and publish Blog articles." actions={<NewArticleButton />} />
      <BlogTabs current="articles" />
      <nav aria-label="Article status" className="mb-3 flex flex-wrap gap-1">
        {[["", "All"], ...STATUSES.map((s) => [s, STATUS_LABEL[s]])].map(([k, v]) => {
          const on = (sp.status ?? "") === k;
          const href = `/admin/blog/articles?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([kk, vv]) => vv && kk !== "page" && kk !== "status") as [string, string][]), ...(k ? { status: k } : {}) })}`;
          return <Link key={k} href={href} aria-current={on ? "page" : undefined} className={cx("rounded-full px-3 py-1 text-sm", on ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>{v}</Link>;
        })}
      </nav>
      <form method="get" role="search" aria-label="Filter articles" className="ui-filters mb-4 grid gap-3 rounded border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,2fr)_repeat(5,minmax(8rem,1fr))_auto]">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <div><label htmlFor="q" className={label}>Search</label><Input id="q" name="q" defaultValue={f.q} placeholder="Title or slug" /></div>
        <div><label htmlFor="category" className={label}>Topic</label><Select id="category" name="category" defaultValue={f.category ?? ""}><option value="">Any</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></div>
        <div><label htmlFor="author" className={label}>Author</label><Select id="author" name="author" defaultValue={f.author ?? ""}><option value="">Any</option>{auths.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
        <div><label htmlFor="from" className={label}>Published from</label><Input id="from" name="from" type="date" defaultValue={f.from} /></div>
        <div><label htmlFor="to" className={label}>Published to</label><Input id="to" name="to" type="date" defaultValue={f.to} /></div>
        <div><label htmlFor="sort" className={label}>Sort</label><Select id="sort" name="sort" defaultValue={f.sort}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        <div className="flex items-end"><Button type="submit" variant="secondary">Apply</Button></div>
      </form>
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Articles">
        <table className="w-full min-w-[64rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Article</th><th className="px-3 py-2">Topic</th><th className="px-3 py-2">Author</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Published</th><th className="px-3 py-2">Updated</th><th className="px-3 py-2">SEO</th><th className="px-3 py-2 text-right">Views</th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {list.rows.length === 0 && <tr><td colSpan={9} className="px-3 py-10 text-center text-muted">{f.q || f.status || f.category || f.author || f.from || f.to ? "No articles match these filters." : "No articles yet. Start one with New article."}</td></tr>}
            {list.rows.map((r) => {
              const w = working(r);
              const issues = seoIssues(seoChecks(w, { liveSlugs: new Set(live.filter((x) => x.id !== r.id).map((x) => x.slug)), sitePaths: SITE_PATHS, media, dated: !!(r.publishedAt || r.scheduledAt) }));
              const isLive = r.status === "published" || (r.status === "scheduled" && !!r.scheduledAt && r.scheduledAt <= new Date().toISOString());
              return (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="px-3 py-2">
                    <Link href={`/admin/blog/articles/${r.id}`} className="font-medium text-ink hover:underline">{w.title || "Untitled article"}</Link>
                    {r.featured && <span className="ml-2 text-xs text-brand-green">Featured</span>}
                    <p className="text-xs text-muted">/blog/{r.slug}</p>
                    {r.draft && <p className="mt-1 text-xs text-warn">Unpublished changes</p>}
                  </td>
                  <td className="px-3 py-2">{(w.categoryId && catName.get(w.categoryId)) ?? <span className="text-muted">None</span>}</td>
                  <td className="px-3 py-2">{w.authorIds.map((x) => authName.get(x)).filter(Boolean).join(", ") || <span className="text-muted">None</span>}</td>
                  <td className="px-3 py-2"><StatusBadge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</StatusBadge>{r.status === "scheduled" && <p className="mt-1 text-xs text-muted">{formatUaeTime(r.scheduledAt)}</p>}</td>
                  <td className="px-3 py-2 text-xs text-muted">{formatUaeTime(r.publishedAt)}</td>
                  <td className="px-3 py-2 text-xs text-muted">{formatUaeTime(r.updatedAt)}<span className="block">{r.updatedBy}</span></td>
                  <td className="px-3 py-2">{issues ? <StatusBadge tone="warn">{issues} to fix</StatusBadge> : <StatusBadge tone="ok">Checks pass</StatusBadge>}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.views}</td>
                  <td className="px-3 py-2 text-right"><ArticleRowMenu row={{ id: r.id, slug: r.slug, title: w.title, status: r.status, version: r.version, publicUrl: isLive ? `${site}/blog/${r.slug}` : null }} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-muted">
        <span>{list.total} {list.total === 1 ? "article" : "articles"}</span>
        <span className="flex gap-3">
          {list.page > 1 && <Link className="hover:underline" href={keep({ page: String(list.page - 1) })}>Previous</Link>}
          {list.page * 50 < list.total && <Link className="hover:underline" href={keep({ page: String(list.page + 1) })}>Next</Link>}
        </span>
      </div>
    </>
  );
}
