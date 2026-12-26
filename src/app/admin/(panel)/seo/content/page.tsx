import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { SeoTabs } from "@/components/admin/seo/tabs";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import { contentReport } from "@/lib/seo/insights";

// Admin → SEO → Content: each published Blog article's SEO picture and editorial suggestions, from the article
// itself and the latest audit. Suggestions only; articles are changed in the Blog editor, never automatically.
export const dynamic = "force-dynamic";

export default async function SeoContent() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const rows = await contentReport(await getCoreDb());
  return (
    <>
      <PageHeader title="Content" description="Published Blog articles: what's in place and what could be clearer. No scores; change articles in the Blog editor." />
      <SeoTabs current="content" />
      {rows.length === 0 ? <p className="text-sm text-muted">No published Blog articles yet.</p> : (
        <ul className="space-y-4">{rows.map((a) => (
          <li key={a.id} className="rounded border border-line bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-semibold">{a.title}</p><p className="font-mono text-xs text-muted">{a.path}</p></div>
              <span className="flex gap-3 text-sm"><Link href={`/admin/blog/articles/${a.id}`} className="font-medium text-brand-green underline">Open in the Blog editor</Link><Link href={`/admin/seo/pages/edit?path=${encodeURIComponent(a.path)}`} className="font-medium text-brand-green underline">SEO settings</Link></span>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="text-muted">Focus keyword</dt><dd>{a.focus || "Not set"}</dd></div>
              <div><dt className="text-muted">SEO title</dt><dd className="truncate">{a.seoTitle}</dd></div>
              <div><dt className="text-muted">Words</dt><dd>{a.words.toLocaleString("en-US")}</dd></div>
              <div><dt className="text-muted">Last updated</dt><dd>{formatUaeTime(a.updated)}</dd></div>
              <div><dt className="text-muted">Headings</dt><dd>{a.headings.filter((h) => h.level === 2).length} sections, {a.headings.length} headings</dd></div>
              <div><dt className="text-muted">Internal links</dt><dd>{a.internal}</dd></div>
              <div><dt className="text-muted">Sources</dt><dd>{a.external}</dd></div>
              <div><dt className="text-muted">Images</dt><dd>{a.images}{a.imagesNoAlt ? `, ${a.imagesNoAlt} without alt text` : ""}</dd></div>
              <div><dt className="text-muted">Structured data</dt><dd>{a.schema === "ok" ? <StatusBadge tone="ok">BlogPosting valid</StatusBadge> : a.schema === "problem" ? <StatusBadge tone="error">Check it</StatusBadge> : "Not audited yet"}</dd></div>
              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-muted">Checks to fix</dt><dd>{a.fails.length ? a.fails.join(", ") : "None"}</dd></div>
            </dl>
            {a.ideas.length > 0 && <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm">{a.ideas.map((i) => <li key={i}>{i}</li>)}</ul>}
          </li>
        ))}</ul>
      )}
    </>
  );
}
