import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { PageHeader, StatusBadge } from "@/components/ui";
import { REQUIRED } from "@/lib/seo/analyze";
import { schemaReport } from "@/lib/seo/insights";

// Admin → SEO → Structured data: the JSON-LD each page carries (as rendered), checked for the properties search
// engines require. The site never adds review, rating, testimonial, availability or price markup it can't back.
export const dynamic = "force-dynamic";

export default async function SeoSchema() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const r = await schemaReport(await getCoreDb());
  const types = r ? [...new Set(r.rows.map((x) => x.type))].sort() : [];
  return (
    <>
      <PageHeader title="Structured data" description="Schema found on each rendered page, checked for required properties." />
      <SeoTabs current="schema" />
      {!r ? <p className="text-sm text-muted">Run an audit to read the pages&apos; structured data.</p> : (
        <>
          <ul className="mb-5 flex flex-wrap gap-2 text-sm">{types.map((t) => { const n = r.rows.filter((x) => x.type === t); const bad = n.filter((x) => !x.ok).length; return <li key={t} className="rounded border border-line bg-white px-3 py-2"><span className="font-medium">{t}</span> <span className="text-muted">on {new Set(n.map((x) => x.path)).size} pages</span>{bad > 0 && <span className="ml-1 text-danger">{bad} with problems</span>}</li>; })}</ul>
          {r.missingArticle.length > 0 && <p className="mb-4 text-sm text-danger">Blog articles without BlogPosting data: {r.missingArticle.join(", ")}</p>}
          <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Structured data by page">
            <table className="w-full min-w-[48rem] text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Page</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Missing properties</th></tr></thead>
              <tbody>{r.rows.sort((a, b) => Number(a.ok) - Number(b.ok) || a.path.localeCompare(b.path)).map((x, i) => (
                <tr key={i} className="border-t border-line"><td className="px-3 py-2 font-mono text-xs">{x.path}</td><td className="px-3 py-2">{x.type}</td><td className="px-3 py-2">{x.ok ? <StatusBadge tone="ok">Valid</StatusBadge> : <StatusBadge tone="error">Problem</StatusBadge>}</td><td className="px-3 py-2 text-xs">{x.missing.join(", ") || (x.type in REQUIRED || x.ok ? "" : "Not a recognised type")}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
