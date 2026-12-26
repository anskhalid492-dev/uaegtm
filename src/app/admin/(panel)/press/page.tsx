import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { PreviewLink } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { cases, facts, overview, products, texts, TEXT_KEYS } from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit: real counts only (C-144). Downloads are counted by the public file
// and ZIP routes; nothing here is estimated.
export const dynamic = "force-dynamic";

export default async function PressOverview() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [o, t, f, p, c] = await Promise.all([overview(core), texts(core), facts(core), products(core), cases(core)]);
  const waiting = o.counts.pending + TEXT_KEYS.filter((k) => t[k]?.draftStatus === "pending").length + [...f, ...p, ...c].filter((x) => x.status === "pending").length;
  const stat = (label: string, value: number | string, href?: string) => (
    <div className="bg-white px-4 py-4">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{href ? <Link href={href} className="hover:underline">{value}</Link> : value}</dd>
    </div>
  );
  const links: [string, string][] = [["/admin/press/assets", "Manage brand assets"], ["/admin/press/screenshots", "Manage screenshots"], ["/admin/press/videos", "Manage videos"], ["/admin/press/company", "Edit company information and facts"], ["/admin/press/cases", "Manage results and case studies"], ["/admin/press/packages", "Generate the press kit ZIP"]];
  return (
    <>
      <PageHeader title="Press & Media Kit" description="Everything on the public /press page and in the downloadable press kit." actions={<PreviewLink />} />
      <PressTabs current="" />
      {waiting > 0 && <Notice tone="info" className="mb-5">{waiting} {waiting === 1 ? "entry is" : "entries are"} waiting for approval.</Notice>}
      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-4">
        {stat("Files", o.total)}
        {stat("Published", o.counts.published)}
        {stat("Drafts", o.counts.draft)}
        {stat("Approved, not yet published", o.counts.approved)}
        {stat("Available downloads", o.available)}
        {stat("Current press kit", o.package ? `Version ${o.package.version}` : "None", "/admin/press/packages")}
        {stat("File downloads", o.fileDownloads)}
        {stat("Press kit downloads", o.packageDownloads)}
      </dl>
      <p className="mb-6 text-sm text-muted">Last change {o.lastUpdated ? formatUaeTime(o.lastUpdated) : "never"}. Downloads are counted from the public page; previews here aren&apos;t counted.</p>
      <h2 className="mb-2 text-base font-semibold">Shortcuts</h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {links.map(([href, label]) => <li key={href}><Link href={href} className="block rounded border border-line bg-white px-4 py-3 text-sm font-medium hover:border-muted">{label}</Link></li>)}
      </ul>
    </>
  );
}
