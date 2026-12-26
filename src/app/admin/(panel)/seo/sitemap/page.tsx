import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { RobotsForm } from "@/components/admin/seo/managers";
import { Notice, PageHeader } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import { toPath } from "@/lib/seo/checks";
import { latestFacts } from "@/lib/seo/insights";
import { allPages } from "@/lib/seo/pages";
import { FIXED_DISALLOW, getSeoSettings } from "@/lib/seo/settings";

// Admin → SEO → Sitemap & robots. The sitemap is generated on every request from what is public right now
// (published content, minus noindex, other-canonical and redirected pages), so publishing or unpublishing
// updates it at once. UAEGTM doesn't submit anything to Google; Search Console reads /sitemap.xml itself.
export const dynamic = "force-dynamic";

export default async function SeoSitemap() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [facts, pages, s] = await Promise.all([latestFacts(core), allPages(core), getSeoSettings(core)]);
  const listed = new Set((facts?.sitemap ?? []).map(toPath));
  const excluded = pages.filter((p) => !listed.has(p.path));
  const why = (path: string) => { const f = facts?.pages.get(path); if (!f) return "Not audited"; if (f.status !== 200) return `HTTP ${f.status}`; if (/noindex/.test(f.robots)) return "Noindex"; if (f.canonical[0] && toPath(f.canonical[0]) !== path) return "Canonical points elsewhere"; return "Missing (check the issues list)"; };
  const errors = [...listed].filter((p) => { const f = facts?.pages.get(p) ?? facts?.extras.get(p); return f && f.status !== 200; });
  return (
    <>
      <PageHeader title="Sitemap & robots" description="One sitemap, generated live; robots.txt with fixed rules plus yours." actions={<span className="flex gap-3 text-sm"><a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-green underline">Open sitemap.xml</a><a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-green underline">Open robots.txt</a></span>} />
      <SeoTabs current="sitemap" />
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded border border-line bg-white px-4 py-3 text-sm">
          <h2 className="mb-2 font-semibold">Sitemap status</h2>
          {!facts ? <p className="text-muted">Run an audit to check the sitemap.</p> : facts.sitemap === null ? <Notice tone="error">The sitemap didn&apos;t load during the last audit.</Notice> : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Generated</dt><dd>On every request (checked {formatUaeTime(facts.run.finishedAt)})</dd>
              <dt className="text-muted">Addresses listed</dt><dd>{facts.sitemap.length}</dd>
              <dt className="text-muted">Public pages not listed</dt><dd>{excluded.length}</dd>
              <dt className="text-muted">Listed but not loading</dt><dd className={errors.length ? "font-medium text-danger" : ""}>{errors.length}</dd>
              <dt className="text-muted">Sitemap index</dt><dd>Not needed below 50,000 addresses</dd>
            </dl>
          )}
          <p className="mt-3 text-xs text-muted">Drafts, previews, the app, admin, noindex pages, pages with another canonical and redirected addresses are never listed. Being listed doesn&apos;t mean Google has indexed a page.</p>
        </section>
        <RobotsForm rules={s.disallow} blockAll={s.blockAll} weeklyAudit={s.weeklyAudit} fixed={FIXED_DISALLOW} />
      </div>
      {facts && excluded.length > 0 && (
        <section aria-labelledby="ex">
          <h2 id="ex" className="mb-2 text-base font-semibold">Public pages not in the sitemap</h2>
          <ul className="divide-y divide-line rounded border border-line bg-white text-sm">{excluded.map((p) => <li key={p.path} className="flex justify-between gap-3 px-3 py-2"><span className="font-mono text-xs">{p.path}</span><span className="text-xs text-muted">{why(p.path)}</span></li>)}</ul>
        </section>
      )}
    </>
  );
}
