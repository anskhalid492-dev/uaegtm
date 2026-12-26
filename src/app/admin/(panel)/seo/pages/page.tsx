import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { cx, PageHeader, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { adminArticles } from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { toPath } from "@/lib/seo/checks";
import { issues, latestFacts } from "@/lib/seo/insights";
import { listOverrides } from "@/lib/seo/overrides";
import { allPages, KIND_LABEL, type Kind } from "@/lib/seo/pages";

// Admin → SEO → Pages: every public page with what the latest audit saw (title, description, robots,
// canonical) and its open issues. Open a page to change its SEO settings.
export const dynamic = "force-dynamic";
const FILTERS: [string, string][] = [["", "All pages"], ["home", "Homepage"], ["product", "Product"], ["industry", "Industry"], ["professional", "Professional"], ["location", "Location"], ["use-case", "Use case"], ["comparison", "Comparison"], ["blog", "Blog"], ["legal", "Legal"], ["missing", "Missing metadata"], ["duplicate", "Duplicate metadata"], ["noindex", "Noindex"], ["technical", "Technical issues"]];
const TECH = new Set(["http_error", "redirects", "viewport_missing", "lang_missing", "jsonld_invalid", "canonical_multiple", "canonical_broken", "sitemap_noindex", "sitemap_blocked", "sitemap_broken", "link_broken"]);

export default async function SeoPages({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const filter = (await searchParams).filter ?? "";
  const core = await getCoreDb();
  const [pages, facts, open, overrides, articles] = await Promise.all([allPages(core), latestFacts(core), issues(core, { status: "active" }), listOverrides(core), adminArticles(core, { status: "live" })]);
  const ov = new Map(overrides.map((o) => [o.path, o]));
  const art = new Map(articles.rows.map((r) => [`/blog/${r.slug}`, r]));
  const rows = pages.map((p) => {
    const f = facts?.pages.get(p.path);
    const iss = open.filter((i) => i.path === p.path);
    return { p, f, iss, updated: art.get(p.path)?.updatedAt ?? ov.get(p.path)?.updatedAt ?? null, override: ov.has(p.path) };
  });
  const shown = rows.filter(({ p, f, iss }) => {
    if (!filter) return true;
    if (filter === "blog") return p.kind.startsWith("blog");
    if (filter === "missing") return iss.some((i) => ["title_missing", "desc_missing", "h1_missing", "canonical_missing", "og_missing"].includes(i.code));
    if (filter === "duplicate") return iss.some((i) => i.code === "title_duplicate" || i.code === "desc_duplicate");
    if (filter === "noindex") return !!f && /noindex/.test(f.robots);
    if (filter === "technical") return iss.some((i) => TECH.has(i.code));
    return p.kind === (filter as Kind);
  });
  return (
    <>
      <PageHeader title="Pages" description={`${pages.length} public pages. Titles and descriptions are what the latest audit saw on the rendered page.`} />
      <SeoTabs current="pages" />
      <nav aria-label="Filter pages" className="mb-3 flex flex-wrap gap-1">
        {FILTERS.map(([k, l]) => <Link key={k} href={k ? `/admin/seo/pages?filter=${k}` : "/admin/seo/pages"} aria-current={filter === k ? "page" : undefined} className={cx("rounded-full px-3 py-1 text-sm", filter === k ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>{l}</Link>)}
      </nav>
      {!facts && <p className="mb-3 text-sm text-muted">No audit yet: run one from the SEO overview to fill in titles, descriptions, robots and checks.</p>}
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Pages">
        <table className="w-full min-w-[72rem] text-sm">
          <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Page</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">SEO title</th><th className="px-3 py-2">Meta description</th><th className="px-3 py-2">Indexing</th><th className="px-3 py-2">Canonical</th><th className="px-3 py-2">Last updated</th><th className="px-3 py-2">Checks</th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">No pages match this filter.</td></tr>}
            {shown.map(({ p, f, iss, updated, override }) => {
              const canon = !f ? "—" : !f.canonical.length ? "Missing" : toPath(f.canonical[0]) === p.path ? "Self" : `To ${toPath(f.canonical[0])}`;
              return (
                <tr key={p.path} className="border-t border-line align-top">
                  <td className="max-w-[16rem] px-3 py-2"><p className="truncate font-medium">{p.label}</p><p className="truncate text-xs text-muted">{p.path}</p>{override && <p className="text-xs text-brand-green">Override set</p>}</td>
                  <td className="px-3 py-2 text-xs">{KIND_LABEL[p.kind]}</td>
                  <td className="max-w-[16rem] px-3 py-2 text-xs">{f ? (f.titles[0] ?? <span className="text-danger">None</span>) : "—"}</td>
                  <td className="max-w-[18rem] px-3 py-2 text-xs text-muted"><span className="line-clamp-2">{f ? (f.description ?? <span className="text-danger">None</span>) : "—"}</span></td>
                  <td className="px-3 py-2">{!f ? <StatusBadge tone="neutral">Unknown</StatusBadge> : f.status !== 200 ? <StatusBadge tone="error">HTTP {f.status}</StatusBadge> : /noindex/.test(f.robots) ? <StatusBadge tone="warn">Noindex</StatusBadge> : <StatusBadge tone="ok">Index</StatusBadge>}</td>
                  <td className="px-3 py-2 text-xs">{canon}</td>
                  <td className="px-3 py-2 text-xs text-muted">{updated ? formatUaeTime(updated) : "In code"}</td>
                  <td className="px-3 py-2">{!f ? "—" : iss.length ? <Link href={`/admin/seo/issues?status=active&path=${encodeURIComponent(p.path)}`}><StatusBadge tone={iss.some((i) => i.severity === "critical" || i.severity === "high") ? "error" : "warn"}>{iss.length} open</StatusBadge></Link> : <StatusBadge tone="ok">None open</StatusBadge>}</td>
                  <td className="px-3 py-2 text-right"><Link href={`/admin/seo/pages/edit?path=${encodeURIComponent(p.path)}`} className="text-sm font-medium text-brand-green underline">Edit SEO</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
