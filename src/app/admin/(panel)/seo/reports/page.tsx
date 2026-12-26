import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { PageHeader } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import { runs } from "@/lib/seo/insights";

// Admin → SEO → Reports: CSV downloads, each labelled with its kind of data, and the audit history.
export const dynamic = "force-dynamic";
const REPORTS: [string, string, string][] = [
  ["issues", "Technical and metadata issues", "Detected by the audit: every issue with severity, why it matters, the fix and its status."],
  ["pages", "Pages and indexing", "Measured by the audit: status, title, description, robots and canonical of every public page."],
  ["links", "Internal links", "Measured by the audit: links in and out of each page's content, and broken links."],
  ["content", "Content opportunities", "Recommendations for each published Blog article."],
  ["redirects", "Redirects", "Configuration: every redirect, its uses and any chain or loop."],
];

export default async function SeoReports() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const history = await runs(await getCoreDb(), 20);
  return (
    <>
      <PageHeader title="Reports" description="Downloads for review and sharing. Search performance reports come from Search Console once it's connected (Search Console tab)." />
      <SeoTabs current="reports" />
      <ul className="mb-8 divide-y divide-line rounded border border-line bg-white">{REPORTS.map(([k, t, d]) => <li key={k} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><span><span className="block font-medium">{t}</span><span className="text-sm text-muted">{d}</span></span><a href={`/api/admin/seo/report?type=${k}`} className="text-sm font-medium text-brand-green underline">Download CSV</a></li>)}</ul>
      <h2 className="mb-2 text-base font-semibold">Audit history</h2>
      {history.length === 0 ? <p className="text-sm text-muted">No audits yet.</p> : (
        <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Audit history">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Started</th><th className="px-3 py-2">By</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Pages</th><th className="px-3 py-2">Findings</th></tr></thead>
            <tbody>{history.map((r) => <tr key={r.id} className="border-t border-line"><td className="px-3 py-2 text-xs">{formatUaeTime(r.createdAt)}</td><td className="px-3 py-2 text-xs">{r.trigger === "schedule" ? "Weekly run" : r.startedBy}</td><td className="px-3 py-2 text-xs capitalize">{r.status}</td><td className="px-3 py-2 text-right tabular-nums">{r.pagesDone}/{r.pagesTotal}</td><td className="px-3 py-2 text-xs">{r.summary ? `${r.summary.critical} critical, ${r.summary.high} high, ${r.summary.medium} medium, ${r.summary.low} low (${r.summary.fresh} new)` : "—"}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
