import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { SupportStatus } from "@/components/support/support";
import { Button, Input, PageHeader, Select, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { ADMIN_STATUS_LABEL, categoryLabel, SUPPORT_CATEGORIES } from "@/lib/support/model";
import { adminListTickets, cleanAdminFilter } from "@/lib/support/service";

export const dynamic = "force-dynamic";

const PRIORITY_TONE = { urgent: "error", high: "warn", normal: "neutral", low: "neutral" } as const;

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const f = cleanAdminFilter(sp);
  const { rows, hasMore, counts } = await adminListTickets(await getCoreDb(), f);
  const label = "mb-1 block text-xs font-medium text-muted";
  const pageHref = (p: number) => `/admin/support?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v) as [string, string][]), page: String(p) })}`;
  return (
    <>
      <PageHeader title="Support" description={`Customer support requests, open first, then by priority. ${counts.open} open · ${counts.waiting_on_customer} waiting on customer · ${counts.resolved} resolved.`} />
      <form method="get" role="search" aria-label="Filter support requests" className="ui-filters mb-4 grid gap-3 rounded border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(8rem,1fr))_auto]">
        <div>
          <label htmlFor="q" className={label}>Search</label>
          <Input id="q" name="q" defaultValue={f.q} placeholder="#number, subject, workspace, email or workspace ID" />
        </div>
        <div>
          <label htmlFor="status" className={label}>Status</label>
          <Select id="status" name="status" defaultValue={sp.status === "all" ? "all" : (f.status ?? "active")}>
            <option value="active">Not resolved</option>
            <option value="open">Open</option>
            <option value="waiting_on_customer">Waiting on customer</option>
            <option value="resolved">Resolved</option>
            <option value="all">All</option>
          </Select>
        </div>
        <div>
          <label htmlFor="priority" className={label}>Priority</label>
          <Select id="priority" name="priority" defaultValue={f.priority ?? ""}>
            <option value="">Any</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </Select>
        </div>
        <div>
          <label htmlFor="category" className={label}>Topic</label>
          <Select id="category" name="category" defaultValue={f.category ?? ""}>
            <option value="">Any</option>
            {SUPPORT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </Select>
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="secondary">Apply</Button>
        </div>
      </form>
      <div className="overflow-x-auto rounded border border-line bg-white">
        <table className="w-full text-sm">
          <caption className="sr-only">Support requests</caption>
          <thead className="bg-surface text-left text-xs font-semibold text-muted">
            <tr>
              <th scope="col" className="px-3 py-2">Request</th>
              <th scope="col" className="px-3 py-2">Workspace</th>
              <th scope="col" className="px-3 py-2">Requester</th>
              <th scope="col" className="px-3 py-2">Topic</th>
              <th scope="col" className="px-3 py-2">Status</th>
              <th scope="col" className="px-3 py-2">Priority</th>
              <th scope="col" className="px-3 py-2">Assigned</th>
              <th scope="col" className="px-3 py-2">Updated (UAE)</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-muted">No support requests match these filters.</td>
              </tr>
            ) : (
              rows.map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="max-w-[320px] px-3 py-2">
                    <Link href={`/admin/support/${t.id}`} className="block truncate font-medium text-brand-green hover:underline">#{t.number} {t.subject}</Link>
                    <span className="text-xs text-muted">{t.messages} {t.messages === 1 ? "message" : "messages"}</span>
                  </td>
                  <td className="px-3 py-2"><Link href={`/admin/workspaces/${t.workspace_id}`} className="hover:underline">{t.workspace_name}</Link></td>
                  <td className="max-w-[220px] truncate px-3 py-2">{t.requester_email ?? "Deleted account"}</td>
                  <td className="px-3 py-2 text-muted">{categoryLabel(t.category)}</td>
                  <td className="px-3 py-2"><SupportStatus status={t.status} labels={ADMIN_STATUS_LABEL} /></td>
                  <td className="px-3 py-2"><StatusBadge tone={PRIORITY_TONE[t.priority]}>{t.priority[0].toUpperCase() + t.priority.slice(1)}</StatusBadge></td>
                  <td className="max-w-[180px] truncate px-3 py-2 text-muted">{t.assigned_to ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{formatUaeTime(t.updated_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {(f.page > 1 || hasMore) && (
        <nav aria-label="Pages" className="mt-3 flex gap-2">
          {f.page > 1 && <Link href={pageHref(f.page - 1)} className="rounded border border-line bg-white px-3 py-1.5 text-sm hover:border-brand-green">Previous</Link>}
          {hasMore && <Link href={pageHref(f.page + 1)} className="rounded border border-line bg-white px-3 py-1.5 text-sm hover:border-brand-green">Next</Link>}
        </nav>
      )}
    </>
  );
}
