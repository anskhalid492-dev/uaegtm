import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { RedirectManager } from "@/components/admin/seo/managers";
import { Redirects as BlogRedirects } from "@/components/admin/blog/managers";
import { PageHeader } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import { redirects as blogRedirects } from "@/lib/blog/service";
import { listRedirects, redirectHistory, redirectProblems } from "@/lib/seo/redirects";

// Admin → SEO → Redirects: site-wide redirects (create, edit, switch off, delete, history), chain and loop
// checks, and the Blog's automatic redirects for renamed articles.
export const dynamic = "force-dynamic";

export default async function SeoRedirects() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [rows, history, blog] = await Promise.all([listRedirects(core), redirectHistory(core, 50), blogRedirects(core)]);
  return (
    <>
      <PageHeader title="Redirects" />
      <SeoTabs current="redirects" />
      <RedirectManager rows={rows} problems={redirectProblems(rows)} />
      <div className="mt-8"><BlogRedirects rows={blog} /></div>
      <section aria-labelledby="hist" className="mt-8">
        <h2 id="hist" className="mb-2 text-base font-semibold">History</h2>
        {history.length === 0 ? <p className="text-sm text-muted">No changes yet.</p> : (
          <ul className="divide-y divide-line rounded border border-line bg-white text-sm">{history.map((h) => <li key={h.id} className="flex flex-wrap justify-between gap-2 px-3 py-2"><span><span className="font-medium capitalize">{h.change}</span> <span className="font-mono text-xs">{String(h.snapshot.source ?? "")}{h.snapshot.destination ? ` → ${String(h.snapshot.destination)}` : ""}</span></span><span className="text-xs text-muted">{h.changed_by}, {formatUaeTime(h.created_at)}</span></li>)}</ul>
        )}
      </section>
    </>
  );
}
