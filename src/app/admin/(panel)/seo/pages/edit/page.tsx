import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { MetaEditor } from "@/components/admin/seo/meta-editor";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { checkInfo, issues, latestFacts } from "@/lib/seo/insights";
import { readFor } from "@/lib/seo/overrides";
import { IssueActions } from "@/components/admin/seo/actions";

// Admin → SEO → edit one page's SEO settings, with what the latest audit saw and the page's open issues.
export const dynamic = "force-dynamic";

export default async function EditSeoPage({ searchParams }: { searchParams: Promise<{ path?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const path = (await searchParams).path ?? "";
  const core = await getCoreDb();
  const page = await readFor(core, path);
  if (!page) notFound();
  const [facts, open] = await Promise.all([latestFacts(core), issues(core, { path, status: "active" })]);
  const f = facts?.pages.get(path);
  const seen = f ? { title: f.titles[0] ?? null, description: f.description, canonical: f.canonical[0] ?? null, robots: f.robots, ogTitle: f.og.title, ogDescription: f.og.description, ogImage: f.og.image } : null;
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/seo/pages" className="text-muted hover:text-ink hover:underline">← All pages</Link></p>
      <PageHeader title={`SEO: ${path}`} description={seen ? "Placeholders show what the latest audit saw on the page." : "Run an audit to see the page's current values here."} actions={<a href={path} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-brand-green underline">Open the page</a>} />
      <SeoTabs current="pages" />
      {open.length > 0 && (
        <section aria-labelledby="iss" className="mb-5 rounded border border-line bg-white">
          <h2 id="iss" className="border-b border-line px-4 py-2 text-sm font-semibold">Open issues on this page</h2>
          <ul className="divide-y divide-line">{open.map((i) => <li key={i.id} className="flex items-start justify-between gap-3 px-4 py-2 text-sm"><span><span className="font-medium">{checkInfo(i.code).label}</span> <span className="text-xs capitalize text-muted">({i.severity})</span><span className="block text-xs text-muted">{i.detail} {checkInfo(i.code).fix}</span></span><IssueActions id={i.id} status={i.status} /></li>)}</ul>
        </section>
      )}
      <MetaEditor path={path} source={page.source} fields={page.fields} notes={page.notes} version={page.source === "article" ? page.version : undefined} articleId={page.source === "article" ? page.articleId : undefined} seen={seen} site="https://uaegtm.com" />
    </>
  );
}
