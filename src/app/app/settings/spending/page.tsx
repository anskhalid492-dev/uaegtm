import type { Metadata } from "next";
import { CalendarRange, Gauge, History, UsersRound, UserRound } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Credits } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { memberLimits } from "@/lib/credits/reports";
import { limitHistory, monthBounds, monthlyUsage, workspaceSpending, type HistoryRow } from "@/lib/credits/spending-limits";
import { formatUaeTime } from "@/lib/format";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { MemberLimits } from "../credits/member-limits";
import { Meter, WorkspaceLimitForm } from "./forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spending limits · UAEGTM" };

const monthName = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const period = (m: string) => {
  const { end } = monthBounds(m);
  const last = new Date(new Date(end).getTime() + 4 * 3600_000 - 86_400_000);
  return `1 to ${last.getUTCDate()} ${monthName(m)}, UAE time`;
};
const val = (v: number | null, spending: boolean) => (spending ? (v === 0 ? "Paused" : "Allowed") : v === null ? "No limit" : `${v.toLocaleString("en-US")} credits`);
const SCOPE: Record<HistoryRow["scope"], string> = { workspace_owner: "Workspace limit", workspace_admin: "UAEGTM cap", member_limit: "Member limit", member_spending: "Member spending" };

// Workspace Spending Limits (founder brief, 2026-12-24). Limits control monthly consumption, never how many
// credits are bought. Every figure comes from the database counters the limits are enforced on; changes go
// through credits.set_workspace_limit / credits.set_member_limit (owner only, credits.manage_limits).
export default async function SpendingLimitsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  if (!can(context.role, "credits.view")) notFound();
  const seeTeam = can(context.role, "credits.view_team");
  const canManage = can(context.role, "credits.manage_limits");
  const [w, members, months, history] = await Promise.all([
    workspaceSpending(core, ws),
    memberLimits(core, ws),
    monthlyUsage(core, ws),
    limitHistory(core, ws, seeTeam ? {} : { userId: actor.userId, limit: 50 }),
  ]);
  const me = members.find((m) => m.userId === actor.userId);
  const rows = seeTeam ? members : [];
  return (
    <div className="space-y-5">
      <PageHeader title="Spending limits" description="How many credits the workspace and each member may use per calendar month. Limits don't buy credits or change your balance." actions={<Link href="/app/settings/credits" className="text-sm font-medium text-brand-green hover:underline">Credit balance</Link>} />

      <Panel icon={Gauge} title="Workspace monthly limit" description={period(w.month)}>
        <div className="space-y-4 px-5 pb-5 pt-4">
          <Meter used={w.used} limit={w.limit} label="Workspace" />
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-sm sm:grid-cols-3 xl:grid-cols-5">
            {([
              ["Monthly limit", w.limit === null ? "No limit" : <Credits key="l" value={w.limit} />],
              ["Consumed", <Credits key="c" value={w.consumed} />],
              ["Reserved", <Credits key="r" value={w.reserved} />],
              ["Remaining allowance", w.remaining === null ? "Unlimited" : <Credits key="a" value={w.remaining} />],
              ["Used", w.percent === null ? "—" : `${w.percent}%`],
            ] as const).map(([k, v]) => (
              <div key={k} className="bg-white px-4 py-3"><dt className="text-xs text-muted">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>
            ))}
          </dl>
          <p className="text-[13px] text-muted">Reserved credits are held for exports still running and count towards the limit until they finish. Your purchased balance is separate: a limit can be reached while credits remain.</p>
          {w.adminLimit !== null && <p className="rounded-lg bg-sage-faint px-3 py-2 text-[13px]">UAEGTM has also set a monthly cap of <strong>{w.adminLimit.toLocaleString("en-US")} credits</strong> for this workspace. The lower of the two limits applies.</p>}
          {canManage ? <WorkspaceLimitForm workspaceId={ws} current={w.ownerLimit} /> : <p className="text-[13px] text-muted">Only the workspace owner can change this limit.</p>}
        </div>
      </Panel>

      {seeTeam ? (
        <Panel icon={UsersRound} title="Member limits" description={canManage ? "Set a monthly allowance for each person, or pause their spending. Both the workspace limit and their own must allow a charge." : "Only the workspace owner can change these."}>
          <div className="px-5 pb-5 pt-3"><MemberLimits workspaceId={ws} rows={rows} canManage={canManage} selfId={actor.userId} /></div>
        </Panel>
      ) : (
        <Panel icon={UserRound} title="Your allowance" description={period(w.month)}>
          <div className="space-y-3 px-5 pb-5 pt-4">
            {me && !me.spendingEnabled ? <p className="text-sm">Your workspace owner has paused credit spending for your account.</p> : <Meter used={me?.usedThisMonth ?? 0} limit={me?.monthlyLimit ?? null} label="You" />}
            <p className="text-[13px] text-muted">Your owner sets this allowance; ask them if you need more.</p>
          </div>
        </Panel>
      )}

      <Panel icon={CalendarRange} title="Monthly consumption" description="Credits counted against the workspace limit, by UAE calendar month. Each month starts again at zero; history is kept.">
        <div className="px-5 pb-5 pt-3">
          {months.length ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Credits counted per month</caption>
              <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 font-medium">Month</th><th className="py-2 text-right font-medium">Credits</th></tr></thead>
              <tbody>{months.map((m) => <tr key={m.month} className="border-b border-line last:border-0"><td className="py-2">{monthName(m.month)}</td><td className="py-2 text-right"><Credits value={m.used} /></td></tr>)}</tbody>
            </table>
          ) : <p className="text-sm text-muted">No credits used yet.</p>}
        </div>
      </Panel>

      <Panel icon={History} title="Limit history" description={seeTeam ? "Every change to the workspace limit and member limits, newest first." : "Changes to the workspace limit and to your own allowance."}>
        <div tabIndex={0} role="region" aria-label="Limit changes (scrolls sideways)" className="relative overflow-x-auto px-5 pb-5 pt-3">
          {history.length ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Limit changes</caption>
              <thead><tr className="border-b border-line text-left text-xs text-muted">{["When", "What", "Member", "From", "To", "Changed by"].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {history.map((h) => {
                  const sp = h.scope === "member_spending";
                  return (
                    <tr key={h.id} className="border-b border-line align-top last:border-0">
                      <td className="whitespace-nowrap py-2 pr-3">{formatUaeTime(h.createdAt)}</td>
                      <td className="py-2 pr-3">{SCOPE[h.scope]}</td>
                      <td className="py-2 pr-3">{h.member ?? "—"}</td>
                      <td className="py-2 pr-3">{val(h.previous, sp)}</td>
                      <td className="py-2 pr-3 font-medium">{val(h.value, sp)}</td>
                      <td className="py-2 pr-3">{h.changedBy.startsWith("admin:") ? "UAEGTM support" : h.changer ?? "A former member"}{h.reason && <span className="block text-xs text-muted">{h.reason}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : <p className="text-sm text-muted">No limit changes yet.</p>}
          <p className="mt-3 text-[13px] text-muted">Owners and admins get an email at 80% and 100% of a limit, once per month; change this in <Link href="/app/settings/notifications" className="font-medium text-brand-green hover:underline">Notifications</Link>.</p>
        </div>
      </Panel>
    </div>
  );
}
