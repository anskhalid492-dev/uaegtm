import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { PageHeader, StatusBadge } from "@/components/ui";
import { linkIdeas, linkReport } from "@/lib/seo/insights";
import { allPages, KIND_LABEL } from "@/lib/seo/pages";

// Admin → SEO → Internal links: links inside each page's main content (menus and footer don't count), as the
// latest audit saw them. Orphans, pages with few links in, broken links, anchor text, and suggested links.
export const dynamic = "force-dynamic";

export default async function SeoLinks({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const show = (await searchParams).show ?? "all";
  const core = await getCoreDb();
  const pages = await allPages(core);
  const [r, ideas] = await Promise.all([linkReport(core, pages), linkIdeas(core, pages)]);
  const rows = (r?.rows ?? []).filter((x) => (show === "orphans" ? x.incoming === 0 && x.path !== "/" : show === "few" ? x.incoming > 0 && x.incoming < 3 : show === "broken" ? x.broken.length > 0 : true)).sort((a, b) => a.incoming - b.incoming);
  return (
    <>
      <PageHeader title="Internal links" description="Links within each page's content, from the latest audit. Menus and the footer are left out, so this shows real context links." />
      <SeoTabs current="links" />
      {!r ? <p className="text-sm text-muted">Run an audit to map the site&apos;s links.</p> : (
        <>
          <nav aria-label="Filter" className="mb-3 flex flex-wrap gap-1 text-sm">{[["all", "All pages"], ["orphans", "No links in"], ["few", "1 or 2 links in"], ["broken", "Broken links"]].map(([k, l]) => <Link key={k} href={`/admin/seo/links?show=${k}`} aria-current={show === k ? "page" : undefined} className={`rounded-full px-3 py-1 ${show === k ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink"}`}>{l}</Link>)}</nav>
          <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Internal links">
            <table className="w-full min-w-[60rem] text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Page</th><th className="px-3 py-2 text-right">Links in</th><th className="px-3 py-2 text-right">Links out</th><th className="px-3 py-2">Linked from</th><th className="px-3 py-2">Anchor text used</th><th className="px-3 py-2">Broken links</th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">No pages match.</td></tr>}
                {rows.map((x) => (
                  <tr key={x.path} className="border-t border-line align-top">
                    <td className="max-w-[16rem] px-3 py-2"><p className="truncate font-medium">{x.label}</p><p className="truncate text-xs text-muted">{x.path} · {KIND_LABEL[x.kind as keyof typeof KIND_LABEL]}</p></td>
                    <td className="px-3 py-2 text-right tabular-nums">{x.incoming === 0 && x.path !== "/" ? <StatusBadge tone="warn">0</StatusBadge> : x.incoming}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{x.outgoing}</td>
                    <td className="max-w-[16rem] px-3 py-2 text-xs text-muted">{x.from.slice(0, 5).join(", ")}{x.from.length > 5 ? ` and ${x.from.length - 5} more` : ""}</td>
                    <td className="max-w-[16rem] px-3 py-2 text-xs">{x.anchors.slice(0, 4).map((a) => `"${a}"`).join(", ")}</td>
                    <td className="px-3 py-2 text-xs text-danger">{x.broken.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <section aria-labelledby="ideas" className="mt-8">
        <h2 id="ideas" className="text-base font-semibold">Suggested links from Blog articles</h2>
        <p className="mb-3 text-sm text-muted">An article mentions a product page&apos;s topic but doesn&apos;t link to it. Add the link in the Blog editor if it helps the reader; nothing is inserted automatically.</p>
        {ideas.length === 0 ? <p className="text-sm text-muted">No suggestions right now.</p> : (
          <ul className="divide-y divide-line rounded border border-line bg-white text-sm">{ideas.map((i) => <li key={`${i.article}${i.target}`} className="px-3 py-2"><span className="font-medium">{i.title}</span> mentions &ldquo;{i.phrase}&rdquo;: link to <a href={i.target} className="text-brand-green underline">{i.label}</a></li>)}</ul>
        )}
      </section>
    </>
  );
}
