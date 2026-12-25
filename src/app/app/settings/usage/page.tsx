import type { Metadata } from "next";
import { Activity, ChartColumn, Download, ListFilter, UsersRound } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass, Credits } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { creditSummary } from "@/lib/credits/reports";
import { periodOf, usageActivity, usageReport, type Bucket, type MemberUsage } from "@/lib/credits/usage-report";
import { formatUaeTime } from "@/lib/format";
import { can } from "@/lib/workspaces/authz";
import { ROLE_LABELS, type Role } from "@/lib/workspaces/model";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Team usage · UAEGTM" };

type SP = { from?: string; to?: string; member?: string; role?: string; action?: string; bucket?: string; sort?: string; before?: string };
const BUCKETS: [Bucket, string][] = [["day", "Daily"], ["week", "Weekly"], ["month", "Monthly"]];
const SORTS: Record<string, (a: MemberUsage, b: MemberUsage) => number> = {
  high: (a, b) => b.total - a.total,
  low: (a, b) => a.total - b.total,
  name: (a, b) => (a.name || a.email || "").localeCompare(b.name || b.email || ""),
  recent: (a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""),
};
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_.:-]{1,128}$/.test(v) ? v : null);

// Team Usage Reports (founder brief, 2026-12-24). Every figure comes from the credit ledger through
// usage-report.ts. Owners and admins (credits.view_team) see everyone; a member sees only their own usage,
// whatever the address says: the member filter is forced on the server.
export default async function TeamUsagePage({ searchParams }: { searchParams: Promise<SP> }) {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  if (!can(context.role, "credits.view")) notFound();
  const team = can(context.role, "credits.view_team");
  const sp = await searchParams;
  const p = periodOf(sp.from, sp.to);
  const bucket: Bucket = (["day", "week", "month"] as const).find((b) => b === sp.bucket) ?? "day";
  const role = team && sp.role && sp.role in ROLE_LABELS ? sp.role : null;
  const filter = { from: p.from, to: p.to, userId: team ? id(sp.member) : actor.userId, role, action: id(sp.action) };
  const sort = sp.sort && sp.sort in SORTS ? sp.sort : "high";
  const before = sp.before && /^\d+$/.test(sp.before) ? Number(sp.before) : null;
  const [r, activity, balance, actions, people] = await Promise.all([
    usageReport(core, ws, filter, bucket),
    usageActivity(core, ws, filter, { before }),
    creditSummary(core, ws),
    core.prepare("SELECT key, name FROM credit_actions ORDER BY name").all<{ key: string; name: string }>().then((x) => x.results),
    team ? core.prepare(`SELECT m.user_id AS id, COALESCE(NULLIF(u.name, ''), u.email) AS label FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY label`).bind(ws).all<{ id: string; label: string }>().then((x) => x.results) : Promise.resolve([]),
  ]);
  const members = [...r.members].sort(SORTS[sort]);
  const q = (extra: Partial<SP>) => {
    const o = new URLSearchParams();
    const all: SP = { from: p.fromDate, to: p.toDate, member: team ? filter.userId ?? undefined : undefined, role: role ?? undefined, action: filter.action ?? undefined, bucket, sort, ...extra };
    for (const [k, v] of Object.entries(all)) if (v) o.set(k, v);
    return `?${o}`;
  };
  const max = Math.max(1, ...r.series.map((s) => s.credits));
  const csv = `/api/app/usage?${new URLSearchParams({ workspaceId: ws, from: p.fromDate, to: p.toDate, ...(filter.userId && team ? { member: filter.userId } : {}), ...(role ? { role } : {}), ...(filter.action ? { action: filter.action } : {}) })}`;

  return (
    <div className="space-y-5">
      <PageHeader title={team ? "Team usage" : "Your usage"} description={team ? "Credits consumed by each member, from the workspace's credit ledger." : "The credits you have consumed in this workspace, from the credit ledger."}
        actions={can(context.role, "usage.export") ? <a href={csv} className={buttonClass({ variant: "secondary", size: "sm" })}><Download className="h-4 w-4" aria-hidden />Download CSV</a> : null} />

      <form method="get" className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-4" aria-label="Filters">
        <ListFilter className="mb-2 h-4 w-4 text-muted" aria-hidden />
        <label className="text-xs font-medium text-muted">From<input type="date" name="from" defaultValue={p.fromDate} className="mt-1 block h-9 rounded-lg border border-line px-2 text-sm text-ink" /></label>
        <label className="text-xs font-medium text-muted">To<input type="date" name="to" defaultValue={p.toDate} className="mt-1 block h-9 rounded-lg border border-line px-2 text-sm text-ink" /></label>
        {team && (
          <>
            <label className="text-xs font-medium text-muted">Member<select name="member" defaultValue={filter.userId ?? ""} className="mt-1 block h-9 rounded-lg border border-line px-2 text-sm text-ink"><option value="">Everyone</option>{people.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
            <label className="text-xs font-medium text-muted">Role<select name="role" defaultValue={role ?? ""} className="mt-1 block h-9 rounded-lg border border-line px-2 text-sm text-ink"><option value="">Any role</option>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          </>
        )}
        <label className="text-xs font-medium text-muted">Action<select name="action" defaultValue={filter.action ?? ""} className="mt-1 block h-9 rounded-lg border border-line px-2 text-sm text-ink"><option value="">Any action</option>{actions.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}</select></label>
        <label className="text-xs font-medium text-muted">Period<select name="bucket" defaultValue={bucket} className="mt-1 block h-9 rounded-lg border border-line px-2 text-sm text-ink">{BUCKETS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button type="submit" className={buttonClass({ size: "sm" })}>Apply</button>
        <Link href="/app/settings/usage" className={buttonClass({ variant: "secondary", size: "sm" })}>Reset filters</Link>
      </form>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line text-sm lg:grid-cols-6">
        {([
          ["Consumed in period", <Credits key="p" value={r.totals.consumed} />],
          ["Consumed, all time", <Credits key="a" value={r.allTime} />],
          ["Email reveals", <Credits key="e" value={r.totals.email} />],
          ["Phone reveals", <Credits key="ph" value={r.totals.phone} />],
          ["Reserved now", <Credits key="r" value={r.reservedNow} />],
          team ? ["Active members", `${r.activeMembers} of ${r.memberCount}`] : ["Workspace balance", <Credits key="b" value={balance.available} />],
        ] as [string, React.ReactNode][]).map(([k, v]) => <div key={k} className="bg-white px-4 py-3"><dt className="text-xs text-muted">{k}</dt><dd className="mt-0.5 text-[17px] font-semibold">{v}</dd></div>)}
      </dl>
      {team && <p className="-mt-2 text-[13px] text-muted">Workspace balance: <strong><Credits value={balance.available} /></strong> available. Reserved credits are held for running exports and aren&apos;t consumed unless the export completes. Refunds are subtracted on the day they were made.</p>}

      <Panel icon={ChartColumn} title="Credit consumption over time" description={`${BUCKETS.find((b) => b[0] === bucket)![1]}, UAE time. ${p.fromDate} to ${p.toDate}.`}>
        <div className="px-5 pb-5 pt-3">
          {r.series.length ? (
            <ol tabIndex={0} aria-label="Credits consumed per period" className="flex h-44 items-end gap-1 overflow-x-auto border-b border-line pb-px">
              {r.series.map((s) => (
                <li key={s.bucket} className="flex h-full min-w-[22px] flex-1 flex-col justify-end" title={`${s.bucket}: ${s.credits} credits`}>
                  <span className="sr-only">{s.bucket}: {s.credits} credits</span>
                  <span aria-hidden className="block rounded-t bg-brand-green" style={{ height: `${Math.max(2, (Math.max(0, s.credits) / max) * 100)}%` }} />
                  <span aria-hidden className="mt-1 truncate text-center text-[10px] text-muted">{bucket === "month" ? s.bucket : s.bucket.slice(5)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-muted">No credits consumed in this period.</p>}
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel icon={ListFilter} title="Usage by action">
          <div className="px-5 pb-5 pt-3">
            {r.actions.length ? (
              <ul className="space-y-3">
                {r.actions.map((a) => (
                  <li key={a.key}>
                    <p className="flex justify-between gap-3 text-sm"><span>{a.name}</span><span className="font-semibold"><Credits value={a.credits} /></span></p>
                    <div className="mt-1 h-2 rounded-full bg-[#ECEFE9]"><span className="block h-full rounded-full bg-brand-green" style={{ width: `${r.totals.consumed > 0 ? Math.max(1, (a.credits / r.totals.consumed) * 100) : 0}%` }} /></div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">Nothing consumed in this period.</p>}
          </div>
        </Panel>
        {team && (
          <Panel icon={UsersRound} title="Member distribution">
            <div className="px-5 pb-5 pt-3">
              {r.totals.consumed > 0 ? (
                <ul className="space-y-3">
                  {members.filter((m) => m.total > 0).slice(0, 8).map((m) => (
                    <li key={m.userId}>
                      <p className="flex justify-between gap-3 text-sm"><span>{m.name || m.email || "Former member"}</span><span className="font-semibold">{m.share}%</span></p>
                      <div className="mt-1 h-2 rounded-full bg-[#ECEFE9]"><span className="block h-full rounded-full bg-forest" style={{ width: `${m.share ?? 0}%` }} /></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Nothing consumed in this period.</p>}
            </div>
          </Panel>
        )}
      </div>

      {team && (
        <Panel icon={UsersRound} title="Members" actions={<span className="flex flex-wrap gap-1 text-xs">{([["high", "Highest"], ["low", "Lowest"], ["name", "Name"], ["recent", "Most recent"]] as const).map(([k, v]) => <Link key={k} href={q({ sort: k, before: undefined })} aria-current={sort === k ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${sort === k ? "border-forest bg-forest text-white" : "border-line hover:bg-[#F4F6F2]"}`}>{v}</Link>)}</span>}>
          <div tabIndex={0} role="region" aria-label="Usage per member (scrolls sideways)" className="relative overflow-x-auto px-5 pb-5 pt-3">
            <table className="w-full text-sm">
              <caption className="sr-only">Usage per member</caption>
              <thead><tr className="border-b border-line text-left text-xs text-muted">{["Member", "Role", "Total usage", "Email reveals", "Phone reveals", "Usage share", "Reserved now", "Last activity"].map((h, i) => <th key={h} scope="col" className={`py-2 pr-3 font-medium ${i >= 2 && i <= 6 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.userId} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3"><span className="block font-medium">{m.name || m.email || "Former member"}</span><span className="block text-xs text-muted">{m.role ? m.email : "No longer in the workspace"}</span></td>
                    <td className="py-2.5 pr-3">{m.role ? ROLE_LABELS[m.role as Role] : "—"}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold"><Credits value={m.total} /></td>
                    <td className="py-2.5 pr-3 text-right"><Credits value={m.email_} unit={false} /></td>
                    <td className="py-2.5 pr-3 text-right"><Credits value={m.phone} unit={false} /></td>
                    <td className="py-2.5 pr-3 text-right">{m.share === null ? "—" : `${m.share}%`}</td>
                    <td className="py-2.5 pr-3 text-right"><Credits value={m.reserved} unit={false} /></td>
                    <td className="py-2.5 pr-3">{m.lastActivity ? formatUaeTime(m.lastActivity) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel icon={Activity} title="Activity" description="Every credit-consuming entry in the ledger for these filters, newest first. Contact values are never shown.">
        <div tabIndex={0} role="region" aria-label="Credit activity (scrolls sideways)" className="relative overflow-x-auto px-5 pb-5 pt-3">
          {activity.rows.length ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Credit activity</caption>
              <thead><tr className="border-b border-line text-left text-xs text-muted">{["Date and time", "Member", "Action", "Credits", "Status", "Ledger reference"].map((h) => <th key={h} scope="col" className={`py-2 pr-3 font-medium ${h === "Credits" ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody>
                {activity.rows.map((a) => (
                  <tr key={a.id} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap py-2 pr-3">{formatUaeTime(a.createdAt)}</td>
                    <td className="py-2 pr-3">{a.member ?? "Former member"}</td>
                    <td className="py-2 pr-3">{a.actionName ?? a.action ?? "—"}</td>
                    <td className="py-2 pr-3 text-right font-medium tabular-nums">{a.credits > 0 ? a.credits.toLocaleString("en-US") : `−${Math.abs(a.credits).toLocaleString("en-US")}`}</td>
                    <td className="py-2 pr-3">{a.status}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-muted">{a.reference.slice(0, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-muted">No credit activity for these filters.</p>}
          <div className="mt-3 flex gap-2">
            {before && <Link href={q({ before: undefined })} className={buttonClass({ variant: "secondary", size: "sm" })}>Newest</Link>}
            {activity.nextBefore && <Link href={q({ before: String(activity.nextBefore) })} className={buttonClass({ variant: "secondary", size: "sm" })}>Older entries</Link>}
          </div>
        </div>
      </Panel>
    </div>
  );
}
