import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { ArticleRowActions } from "@/components/admin/help/managers";
import { HelpTabs } from "@/components/admin/help/tabs";
import { Button, buttonClass, Input, PageHeader, Select, StatCard, StatusBadge, type StatusTone } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { adminArticles, adminCategories, adminStats, getSettings, isOpen, STATUSES, type AdminFilter, type Status } from "@/lib/help/service";

// Admin → Content → Help Center: real counts, then every article with search, filters and display order.
export const dynamic = "force-dynamic";
const TONE: Record<Status, StatusTone> = { published: "ok", scheduled: "info", draft: "neutral", unpublished: "warn", archived: "neutral" };
const SORTS = { position: "Display order", updated: "Recently updated", views: "Most viewed", title: "Title" } as const;

export default async function HelpAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const core = await getCoreDb();
  const f: AdminFilter = {
    q: sp.q?.trim().slice(0, 100) || undefined,
    status: sp.status === "live" || (STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as AdminFilter["status"]) : undefined,
    category: sp.category || undefined,
    sort: sp.sort && sp.sort in SORTS ? (sp.sort as AdminFilter["sort"]) : "position",
    page: Math.max(1, Number(sp.page) || 1),
  };
  const [stats, cats, list, settings] = await Promise.all([adminStats(core), adminCategories(core), adminArticles(core, f), getSettings(core)]);
  const votes = stats.helpful + stats.unhelpful;
  const ordering = f.category && f.sort === "position" && !f.q && !f.status ? list.rows.map((r) => r.id) : null;
  const label = "mb-1 block text-xs font-medium text-muted";
  return (
    <>
      <PageHeader title="Help Center" description={`Articles at /help. The public Help Center is ${isOpen(settings) ? "open" : !settings.enabled ? "switched off" : "private"}.`} actions={<Link href="/admin/help/articles/new" className={buttonClass()}>New article</Link>} />
      <HelpTabs current="" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <StatCard label="Articles" value={stats.total} />
        <StatCard label="Published" value={stats.published} />
        <StatCard label="Drafts" value={stats.drafts} />
        <StatCard label="Scheduled" value={stats.scheduled} />
        <StatCard label="Categories" value={stats.categories} />
        <StatCard label="Views" value={stats.views.toLocaleString("en-US")} />
        <StatCard label="Helpful" value={stats.helpful} hint={votes ? `${Math.round((stats.helpful / votes) * 100)}% of votes` : "No votes yet"} />
        <StatCard label="Not helpful" value={stats.unhelpful} />
      </div>
      <form method="get" role="search" aria-label="Filter articles" className="ui-filters mb-4 grid gap-3 rounded border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(9rem,1fr))_auto]">
        <div><label htmlFor="q" className={label}>Search</label><Input id="q" name="q" defaultValue={f.q} placeholder="Title, slug or text" /></div>
        <div><label htmlFor="status" className={label}>Status</label><Select id="status" name="status" defaultValue={sp.status ?? ""}><option value="">Any</option><option value="live">Live now</option>{STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</Select></div>
        <div><label htmlFor="category" className={label}>Category</label><Select id="category" name="category" defaultValue={f.category ?? ""}><option value="">Any</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></div>
        <div><label htmlFor="sort" className={label}>Sort</label><Select id="sort" name="sort" defaultValue={f.sort}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        <div className="flex items-end"><Button type="submit" variant="secondary">Apply</Button></div>
      </form>
      {!ordering && <p className="mb-2 text-xs text-muted">To change the display order, filter by one category, sorted by display order.</p>}
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Articles">
        <table className="w-full min-w-[60rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Article</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Words</th><th className="px-3 py-2 text-right">Views</th><th className="px-3 py-2 text-right">Helpful</th><th className="px-3 py-2">Updated</th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {list.rows.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted">No articles match these filters.</td></tr>}
            {list.rows.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="px-3 py-2"><Link href={`/admin/help/articles/${r.id}`} className="font-medium text-ink hover:underline">{r.title}</Link>{r.featured && <span className="ml-2 text-xs text-brand-green">Featured</span>}<p className="text-xs text-muted">{r.slug}</p></td>
                <td className="px-3 py-2">{r.categoryTitle}</td>
                <td className="px-3 py-2"><StatusBadge tone={TONE[r.status]}>{r.status}</StatusBadge>{r.status === "scheduled" && <p className="mt-1 text-xs text-muted">{formatUaeTime(r.scheduledAt)}</p>}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.words}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.views}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.helpful + r.unhelpful ? `${r.helpful}/${r.helpful + r.unhelpful}` : "—"}</td>
                <td className="px-3 py-2 text-xs text-muted">{formatUaeTime(r.updatedAt)}</td>
                <td className="px-3 py-2 text-right"><ArticleRowActions id={r.id} ids={ordering} featured={r.featured} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-muted">
        <span>{list.total} {list.total === 1 ? "article" : "articles"}</span>
        <span className="flex gap-2">
          {list.page > 1 && <Link className="hover:underline" href={`/admin/help?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v) as [string, string][]), page: String(list.page - 1) })}`}>Previous</Link>}
          {list.page * 50 < list.total && <Link className="hover:underline" href={`/admin/help?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v) as [string, string][]), page: String(list.page + 1) })}`}>Next</Link>}
        </span>
      </div>
    </>
  );
}
