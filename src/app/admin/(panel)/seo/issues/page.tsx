import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { IssueActions, RunAudit } from "@/components/admin/seo/actions";
import { cx, PageHeader, Select, Button, StatusBadge, type StatusTone } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import { CHECKS } from "@/lib/seo/checks";
import { checkInfo, issues, runs } from "@/lib/seo/insights";

// Admin → SEO → Issues: every finding from the audits, with why it matters and the fix. Marking one resolved
// asks the next audit to verify it; an issue the audit no longer finds becomes "fixed" by itself.
export const dynamic = "force-dynamic";
const SEV: Record<string, StatusTone> = { critical: "error", high: "error", medium: "warn", low: "neutral" };

export default async function SeoIssues({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const status = sp.status ?? "active";
  const core = await getCoreDb();
  const [list, recent] = await Promise.all([issues(core, { status: status === "all" ? undefined : status, severity: sp.severity, code: sp.code, path: sp.path }), runs(core, 1)]);
  const active = recent[0] && (recent[0].status === "queued" || recent[0].status === "running") ? { done: recent[0].pagesDone, total: recent[0].pagesTotal } : null;
  return (
    <>
      <PageHeader title="Issues" description="Found by rendering every public page. Severity says how directly a problem can keep a page out of search results or confuse readers; none of this is a score." actions={<RunAudit running={active} />} />
      <SeoTabs current="issues" />
      <form method="get" className="ui-filters mb-4 flex flex-wrap items-end gap-3 rounded border border-line bg-white p-3" aria-label="Filter issues">
        <label className="text-xs font-medium text-muted">Status<Select name="status" defaultValue={status} className="mt-1"><option value="active">Open and resolved</option><option value="open">Open</option><option value="resolved">Marked resolved</option><option value="fixed">Fixed (verified)</option><option value="ignored">Ignored</option><option value="all">All</option></Select></label>
        <label className="text-xs font-medium text-muted">Severity<Select name="severity" defaultValue={sp.severity ?? ""} className="mt-1"><option value="">Any</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></label>
        <label className="text-xs font-medium text-muted">Check<Select name="code" defaultValue={sp.code ?? ""} className="mt-1"><option value="">Any</option>{Object.entries(CHECKS).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}</Select></label>
        {sp.path && <input type="hidden" name="path" value={sp.path} />}
        <Button type="submit" variant="secondary">Apply</Button>
        {sp.path && <Link href="/admin/seo/issues" className="text-sm text-brand-green underline">Clear page filter ({sp.path})</Link>}
      </form>
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Issues">
        <table className="w-full min-w-[64rem] text-sm">
          <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Severity</th><th className="px-3 py-2">Page</th><th className="px-3 py-2">Issue</th><th className="px-3 py-2">Why it matters and what to do</th><th className="px-3 py-2">Detected</th><th className="px-3 py-2">Status</th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-muted">{recent.length ? "No issues match these filters." : "No audit has run yet."}</td></tr>}
            {list.map((i) => { const c = checkInfo(i.code); return (
              <tr key={i.id} className={cx("border-t border-line align-top", i.status === "fixed" && "opacity-70")}>
                <td className="px-3 py-2"><StatusBadge tone={SEV[i.severity]}>{i.severity}</StatusBadge></td>
                <td className="max-w-[14rem] px-3 py-2"><Link href={`/admin/seo/pages/edit?path=${encodeURIComponent(i.path)}`} className="break-all font-mono text-xs hover:underline">{i.path}</Link></td>
                <td className="max-w-[18rem] px-3 py-2"><p className="font-medium">{c.label}</p><p className="text-xs text-muted">{i.detail}</p></td>
                <td className="max-w-[22rem] px-3 py-2 text-xs"><p className="text-muted">{c.why}</p><p className="mt-1">{c.fix}</p></td>
                <td className="whitespace-nowrap px-3 py-2 text-xs text-muted">{formatUaeTime(i.firstSeen)}{i.lastSeen !== i.firstSeen && <span className="block">Last seen {formatUaeTime(i.lastSeen)}</span>}</td>
                <td className="px-3 py-2 text-xs capitalize">{i.status}{i.resolvedBy && <span className="block normal-case text-muted">by {i.resolvedBy}</span>}</td>
                <td className="px-3 py-2 text-right"><IssueActions id={i.id} status={i.status} /></td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">{list.length} {list.length === 1 ? "issue" : "issues"}. <a href="/api/admin/seo/report?type=issues" className="text-brand-green underline">Download as CSV</a></p>
    </>
  );
}
