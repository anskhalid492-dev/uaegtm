import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { KeywordManager, OverlapReview } from "@/components/admin/seo/managers";
import { PageHeader, StatusBadge } from "@/components/ui";
import { INTENT_LABEL, KW_STATUS_LABEL, listKeywords, overlaps } from "@/lib/seo/keywords";
import { allPages, KIND_LABEL } from "@/lib/seo/pages";

// Admin → SEO → Keywords: the keyword plan (intent, target page, role, status) and pages that may compete for
// the same search. No volume, difficulty or CPC: no provider supplies them. Nothing is merged or rewritten.
export const dynamic = "force-dynamic";

export default async function SeoKeywords() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [plan, pages] = await Promise.all([listKeywords(core), allPages(core)]);
  const pairs = await overlaps(core, pages, plan);
  const covered = new Set(plan.filter((k) => k.targetPath).map((k) => k.targetPath));
  return (
    <>
      <PageHeader title="Keywords" description="What each page targets. Search volume, difficulty and cost per click aren't shown: no connected provider supplies them." />
      <SeoTabs current="keywords" />
      <KeywordManager rows={plan} intents={Object.entries(INTENT_LABEL)} statuses={Object.entries(KW_STATUS_LABEL)} pages={pages.map((p) => ({ path: p.path, label: p.label }))} />
      <p className="mt-2 text-xs text-muted">{covered.size} of {pages.length} pages have a keyword in the plan. Each page&apos;s own target keyword (from the website copy and Blog focus keywords) also feeds the overlap check below.</p>
      <section aria-labelledby="ov" className="mt-8">
        <h2 id="ov" className="text-base font-semibold">Possible overlaps</h2>
        <p className="mb-3 text-sm text-muted">Pages that may compete for the same searches. Suggestions only: nothing is merged, redirected or rewritten without you.</p>
        <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Possible overlaps">
          <table className="w-full min-w-[60rem] text-sm">
            <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Pages</th><th className="px-3 py-2">Shared keywords</th><th className="px-3 py-2">Suggested action</th><th className="px-3 py-2">Review</th></tr></thead>
            <tbody>
              {pairs.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted">No overlaps found in the plan or the pages&apos; target keywords.</td></tr>}
              {pairs.map((p) => (
                <tr key={p.key} className="border-t border-line align-top">
                  <td className="px-3 py-2 text-xs">{[p.a, p.b].map((x) => <p key={x.path} className="mb-1"><span className="font-medium">{x.label}</span> <span className="text-muted">({KIND_LABEL[x.kind]}) {x.path}</span></p>)}</td>
                  <td className="px-3 py-2 text-xs">{p.shared.join(", ")}<p className="mt-1"><StatusBadge tone="neutral">{p.source === "plan" ? "From the keyword plan" : "From the pages' target keywords"}</StatusBadge></p></td>
                  <td className="max-w-[22rem] px-3 py-2 text-xs">{p.recommendation}</td>
                  <td className="w-56 px-3 py-2"><OverlapReview k={p.key} status={p.status} note={p.note} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
