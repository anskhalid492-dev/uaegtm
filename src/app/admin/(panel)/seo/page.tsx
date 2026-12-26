import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { RunAudit } from "@/components/admin/seo/actions";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { Notice, PageHeader, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { adminArticles } from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import * as gsc from "@/lib/seo/gsc";
import { overview, runs } from "@/lib/seo/insights";
import { listOverrides } from "@/lib/seo/overrides";

// Admin → Marketing → SEO: what needs attention across the whole public website. Every number is from the
// latest audit of the rendered pages, or from Google when Search Console is connected; nothing is estimated.
export const dynamic = "force-dynamic";

export default async function SeoOverview() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const [o, recent, g, overrides, blogUpdated] = await Promise.all([overview(core), runs(core, 1), gsc.status(core, env as unknown as gsc.GscEnv), listOverrides(core), adminArticles(core, { status: "live", sort: "updated" })]);
  const active = recent[0] && (recent[0].status === "queued" || recent[0].status === "running") ? { done: recent[0].pagesDone, total: recent[0].pagesTotal } : null;
  const metric = (label: string, value: number | string, href?: string, note?: string) => (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 text-sm last:border-b-0">
      <dt className="text-muted">{label}{note && <span className="block text-xs">{note}</span>}</dt>
      <dd className="font-semibold tabular-nums text-ink">{href && typeof value === "number" && value > 0 ? <Link href={href} className="hover:underline">{value}</Link> : value}</dd>
    </div>
  );
  const recentPages = [...overrides.map((x) => ({ path: x.path, at: x.updatedAt, what: "SEO settings" })), ...blogUpdated.rows.map((r) => ({ path: `/blog/${r.slug}`, at: r.updatedAt, what: "Blog article" }))].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const sev = o.bySeverity;
  return (
    <>
      <PageHeader title="SEO" description="The whole public website: metadata, technical health, links and search performance." actions={<RunAudit running={active} />} />
      <SeoTabs current="" />
      {!o.facts ? (
        <Notice tone="info" title="No audit yet" className="mb-5">Run the first audit to render every public page and see what search engines get. It runs in the background and takes a few minutes. After that it runs every week.</Notice>
      ) : (
        <p className="mb-4 text-sm text-muted">Latest audit finished {formatUaeTime(o.facts.run.finishedAt)} ({o.facts.run.trigger === "schedule" ? "weekly run" : `started by ${o.facts.run.startedBy}`}), {o.audited} pages rendered.</p>
      )}
      <section aria-label="Open issues by severity" className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-4">
        {(["critical", "high", "medium", "low"] as const).map((s) => (
          <Link key={s} href={`/admin/seo/issues?status=active&severity=${s}`} className="bg-white px-4 py-4 hover:bg-surface">
            <span className="block text-xs font-medium capitalize text-muted">{s}</span>
            <span className={`mt-1 block text-2xl font-semibold tabular-nums ${s === "critical" && sev[s] ? "text-danger" : "text-ink"}`}>{o.facts ? sev[s] : "—"}</span>
            <span className="text-xs text-muted">open {sev[s] === 1 ? "issue" : "issues"}</span>
          </Link>
        ))}
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="pages-h" className="rounded border border-line bg-white px-4 py-3">
          <h2 id="pages-h" className="mb-1 text-sm font-semibold">Pages</h2>
          <dl>
            {metric("Indexable pages", o.facts ? o.indexable : "—", "/admin/seo/pages", "Answer 200 without noindex")}
            {metric("Set to noindex", o.facts ? o.noindex : "—", "/admin/seo/pages?filter=noindex")}
            {metric("Indexed by Google", g.connected ? "Not measured" : "Needs Search Console", undefined, g.connected ? "Index coverage per URL isn't read yet; the sitemap alone doesn't prove indexing" : "Being in the sitemap doesn't mean a page is indexed")}
            {metric("Missing SEO title", o.facts ? o.counts.title_missing : "—", "/admin/seo/issues?code=title_missing&status=active")}
            {metric("Missing meta description", o.facts ? o.counts.desc_missing : "—", "/admin/seo/issues?code=desc_missing&status=active")}
            {metric("Duplicate titles", o.facts ? o.counts.title_duplicate : "—", "/admin/seo/issues?code=title_duplicate&status=active")}
            {metric("Duplicate descriptions", o.facts ? o.counts.desc_duplicate : "—", "/admin/seo/issues?code=desc_duplicate&status=active")}
            {metric("Missing H1", o.facts ? o.counts.h1_missing : "—", "/admin/seo/issues?code=h1_missing&status=active")}
            {metric("More than one H1", o.facts ? o.counts.h1_multiple : "—", "/admin/seo/issues?code=h1_multiple&status=active")}
          </dl>
        </section>
        <section aria-labelledby="tech-h" className="rounded border border-line bg-white px-4 py-3">
          <h2 id="tech-h" className="mb-1 text-sm font-semibold">Technical</h2>
          <dl>
            {metric("Pages with broken internal links", o.facts ? o.counts.link_broken : "—", "/admin/seo/issues?code=link_broken&status=active")}
            {metric("Missing canonical", o.facts ? o.counts.canonical_missing : "—", "/admin/seo/issues?code=canonical_missing&status=active")}
            {metric("Images without alt text", o.facts ? o.counts.img_alt : "—", "/admin/seo/issues?code=img_alt&status=active", "Pages affected")}
            {metric("Redirect issues", o.facts ? o.counts.redirects : "—", "/admin/seo/redirects")}
            {metric("Other technical errors", o.facts ? o.counts.technical : "—", "/admin/seo/issues?status=active", "Status, viewport, language, structured data, sitemap")}
            {metric("Sitemap addresses", o.facts?.sitemap ? o.facts.sitemap.length : "—", "/admin/seo/sitemap")}
          </dl>
        </section>
        <section aria-labelledby="gsc-h" className="rounded border border-line bg-white px-4 py-3">
          <h2 id="gsc-h" className="mb-2 text-sm font-semibold">Search performance</h2>
          {g.connected && g.property ? <p className="text-sm">Connected to <span className="font-medium">{g.property}</span>. <Link href="/admin/seo/search" className="text-brand-green underline">See clicks, impressions and queries</Link>.</p> : <p className="text-sm text-muted">Search Console isn&apos;t connected, so there are no clicks, impressions or positions here. <Link href="/admin/seo/search" className="text-brand-green underline">How to connect it</Link>.</p>}
          <p className="mt-2 text-xs text-muted">Google Analytics 4 isn&apos;t installed on the website. Adding it needs your approval (a tracking script and a cookie consent decision).</p>
        </section>
        <section aria-labelledby="recent-h" className="rounded border border-line bg-white px-4 py-3">
          <h2 id="recent-h" className="mb-2 text-sm font-semibold">Recently updated</h2>
          {recentPages.length === 0 ? <p className="text-sm text-muted">No SEO changes or Blog updates yet.</p> : (
            <ul className="divide-y divide-line text-sm">{recentPages.map((r) => <li key={`${r.path}${r.at}`} className="flex items-center justify-between gap-2 py-2"><Link href={`/admin/seo/pages/edit?path=${encodeURIComponent(r.path)}`} className="truncate font-medium hover:underline">{r.path}</Link><span className="shrink-0 text-xs text-muted"><StatusBadge tone="neutral">{r.what}</StatusBadge> {formatUaeTime(r.at)}</span></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
