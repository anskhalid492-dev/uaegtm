import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { HelpTabs } from "@/components/admin/help/tabs";
import { PageHeader, StatCard } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { adminStats, feedbackReport } from "@/lib/help/service";

// Votes from "Was this article helpful?": one per visitor per article per UAE day, stored as a salted hash.
export const dynamic = "force-dynamic";
const pct = (y: number, n: number) => (y + n ? `${Math.round((y / (y + n)) * 100)}%` : "—");

export default async function HelpFeedbackPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [s, r] = await Promise.all([adminStats(core), feedbackReport(core)]);
  const max = Math.max(1, ...r.days.map((d) => d.yes + d.no));
  return (
    <>
      <PageHeader title="Help Center" description="Article feedback. Each visitor can vote once per article per day." />
      <HelpTabs current="feedback" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Helpful votes" value={s.helpful} />
        <StatCard label="Not helpful votes" value={s.unhelpful} />
        <StatCard label="Helpful" value={pct(s.helpful, s.unhelpful)} hint="Share of all votes" />
        <StatCard label="Article views" value={s.views.toLocaleString("en-US")} />
      </div>
      <section aria-labelledby="trend" className="mb-5 rounded border border-line bg-white p-4">
        <h2 id="trend" className="text-sm font-semibold">Last 30 days</h2>
        {r.days.length === 0 ? <p className="mt-2 text-sm text-muted">No votes in the last 30 days.</p> : (
          <ol className="mt-4 flex h-40 items-end gap-1" aria-label="Votes per day">
            {r.days.map((d) => (
              <li key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.yes} helpful, ${d.no} not helpful`}>
                <span className="sr-only">{d.day}: {d.yes} helpful, {d.no} not helpful</span>
                <span className="block bg-danger/70" style={{ height: `${(d.no / max) * 100}%` }} />
                <span className="block bg-brand-green" style={{ height: `${(d.yes / max) * 100}%` }} />
              </li>
            ))}
          </ol>
        )}
      </section>
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Feedback by article">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Article</th><th className="px-3 py-2 text-right">Helpful</th><th className="px-3 py-2 text-right">Not helpful</th><th className="px-3 py-2 text-right">Helpful %</th><th className="px-3 py-2 text-right">Views</th></tr></thead>
          <tbody>
            {r.articles.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-muted">No feedback yet.</td></tr>}
            {r.articles.map((a) => (
              <tr key={a.id} className="border-t border-line"><td className="px-3 py-2"><Link href={`/admin/help/articles/${a.id}`} className="font-medium hover:underline">{a.title}</Link></td><td className="px-3 py-2 text-right tabular-nums">{a.helpful}</td><td className="px-3 py-2 text-right tabular-nums">{a.unhelpful}</td><td className="px-3 py-2 text-right tabular-nums">{pct(a.helpful, a.unhelpful)}</td><td className="px-3 py-2 text-right tabular-nums">{a.views}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
