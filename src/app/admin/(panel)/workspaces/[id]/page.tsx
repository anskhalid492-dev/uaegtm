import Link from "next/link";
import { workspaceSpending } from "@/lib/credits/spending-limits";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { NotesPanel } from "@/components/admin/customer-admin";
import { EntriesTable, FlagsPanel, MemberLimitsTable } from "@/components/admin/credits-admin";
import { CapPanel, InvitationsManager, MembersManager, StatusActions, Timeline, WorkspaceBadges } from "@/components/admin/workspace-manage";
import { cx, PageHeader, Panel } from "@/components/ui";
import { KpiStrip } from "@/components/admin/metrics";
import { ShareBar } from "@/components/admin/charts";
import { getAdminAccess } from "@/lib/admin/guard";
import { dubaiMonth } from "@/lib/credits/ledger";
import { creditSummary, listEntries, memberLimits } from "@/lib/credits/reports";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { getWorkspaceAdmin, listNotes } from "@/lib/workspaces/admin";
import { getWorkspaceCap, workspaceTimeline } from "@/lib/workspaces/admin-manage";
import { PRIMARY_USES, type Role } from "@/lib/workspaces/model";

export const dynamic = "force-dynamic";

const TABS = [
  ["overview", "Overview"],
  ["members", "Members & permissions"],
  ["credits", "Credits & spending"],
  ["activity", "Activity"],
] as const;
type Tab = (typeof TABS)[number][0];

// One workspace (founder brief 2026-12-20): four tabs. Figures come from the ledger, orders,
// memberships and activity records as the page loads. Changes need a reason and are audit-logged.
export default async function WorkspaceAdminPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const sp = await searchParams;
  const tab: Tab = (TABS.map((t) => t[0]) as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "overview";
  const core = await getCoreDb();
  const p = await getWorkspaceAdmin(core, id);
  if (!p) notFound();
  const now = new Date();
  const nowIso = now.toISOString();
  const w = p.workspace;
  const [credits, cap, account, kinds, trial, payments] = await Promise.all([
    creditSummary(core, id, now),
    getWorkspaceCap(core, id, now),
    core.prepare("SELECT review_reason FROM credit_accounts WHERE workspace_id = ?").bind(id).first<{ review_reason: string | null }>(),
    core
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN source = 'purchase' THEN remaining END), 0) AS purchased, COALESCE(SUM(CASE WHEN source = 'trial' THEN remaining END), 0) AS trial,
                COALESCE(SUM(CASE WHEN source NOT IN ('purchase', 'trial') THEN remaining END), 0) AS other
           FROM credit_lots WHERE workspace_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)`,
      )
      .bind(id, nowIso)
      .first<{ purchased: number; trial: number; other: number }>(),
    core.prepare("SELECT granted, remaining, status, expires_at, created_at FROM credit_lots WHERE workspace_id = ? AND source = 'trial' ORDER BY created_at DESC LIMIT 1").bind(id).first<{ granted: number; remaining: number; status: string; expires_at: string | null; created_at: string }>(),
    core
      .prepare(
        `SELECT COUNT(*) AS n, COALESCE(SUM(amount_minor - refunded_minor), 0) AS net, MAX(created_at) AS last, MIN(currency) AS currency,
                (SELECT COUNT(*) FROM billing_disputes d WHERE d.workspace_id = ?1 AND d.status = 'open') AS open_disputes
           FROM billing_payments WHERE workspace_id = ?1`,
      )
      .bind(id)
      .first<{ n: number; net: number; last: string | null; currency: string | null; open_disputes: number }>(),
  ]);
  const editable = w.status !== "deleted";
  const owner = p.members.find((m) => m.role === "owner");
  const changed = w.status_changed_at ? `Changed ${formatUaeTime(w.status_changed_at)} by ${(w.status_changed_by ?? "").replace(/^admin:/, "")}.` : null;
  const lastActivity = p.activity[0]?.created_at ?? null;
  const link = "text-brand-green underline-offset-2 hover:underline";
  const row = (k: string, v: React.ReactNode) => (
    <>
      <dt className="text-muted">{k}</dt>
      <dd className="min-w-0 break-words">{v || "—"}</dd>
    </>
  );
  const trialText = !trial
    ? "No trial"
    : trial.status === "active" && trial.remaining > 0 && (!trial.expires_at || trial.expires_at > nowIso)
      ? `On a trial: ${trial.remaining.toLocaleString("en-US")} of ${trial.granted.toLocaleString("en-US")} credits left, ends ${formatUaeTime(trial.expires_at)}`
      : `Trial ${trial.status === "expired" || (trial.expires_at && trial.expires_at <= nowIso) ? "ended" : "used up"} (${trial.granted.toLocaleString("en-US")} credits, started ${formatUaeTime(trial.created_at)})`;
  const paidText = payments && payments.n > 0 ? `${payments.n} verified ${payments.n === 1 ? "payment" : "payments"}, net ${payments.currency ?? "AED"} ${(payments.net / 100).toFixed(2)}, last ${formatUaeTime(payments.last)}` : "No payments";

  return (
    <div className="space-y-5">
      <PageHeader
        title={w.name}
        description={`Workspace ${w.id}. There is no way to sign in as a customer.`}
        actions={<WorkspaceBadges status={w.status} restricted={Boolean(w.restricted_at)} paused={credits.spendingBlocked} />}
      />
      <nav aria-label="Workspace sections" className="-mt-1 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([slug, label]) => (
          <Link
            key={slug}
            href={`/admin/workspaces/${id}${slug === "overview" ? "" : `?tab=${slug}`}`}
            aria-current={tab === slug ? "page" : undefined}
            className={cx("-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm", tab === slug ? "border-brand-green font-medium text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          <Panel title="Account status">
            <div>
              <StatusActions id={w.id} name={w.name} status={w.status} restricted={Boolean(w.restricted_at)} reason={w.status_reason} restrictionReason={w.restricted_reason} restrictedSince={w.restricted_at} changed={changed} />
            </div>
          </Panel>
          <KpiStrip
            label="Workspace figures"
            items={[
              { label: "Available credits", value: credits.available.toLocaleString("en-US"), href: `/admin/workspaces/${id}?tab=credits` },
              { label: "Reserved", value: credits.reserved.toLocaleString("en-US") },
              { label: "Used, all time", value: credits.consumed.toLocaleString("en-US") },
              { label: "Members", value: String(p.members.length), hint: `${p.invitations.filter((i) => i.status === "pending").length} pending invitations`, href: `/admin/workspaces/${id}?tab=members` },
              { label: "Monthly limit", value: cap.limit === null ? "None" : cap.limit.toLocaleString("en-US"), hint: cap.limit === null ? undefined : `${cap.used.toLocaleString("en-US")} used in ${cap.month}` },
              { label: "Last activity", value: <span className="text-base leading-7">{lastActivity ? formatUaeTime(lastActivity) : "None recorded"}</span>, href: `/admin/workspaces/${id}?tab=activity` },
            ]}
          />
          <Panel title="Workspace">
            <dl className="grid grid-cols-[9rem_1fr] gap-y-2 text-sm sm:grid-cols-[11rem_1fr]">
              {row("Owner", owner ? `${owner.name || "No name yet"} (${owner.email})` : "No owner")}
              {row("Members", `${p.members.length} (${p.invitations.filter((i) => i.status === "pending").length} pending invitations)`)}
              {row("Created", formatUaeTime(w.created_at))}
              {row("Last activity", lastActivity ? formatUaeTime(lastActivity) : "None recorded")}
              {row("Website", w.website)}
              {row("Industry", w.industry)}
              {row("Company size", w.company_size ? `${w.company_size} people` : null)}
              {row("Main use", w.primary_use ? PRIMARY_USES[w.primary_use] : null)}
              {row("Spending", credits.spendingBlocked ? `Paused${account?.review_reason ? `: ${account.review_reason}` : ""}` : "Allowed")}
              {row("Trial", trialText)}
              {row("Payments", `${paidText}${payments?.open_disputes ? ` · ${payments.open_disputes} open ${payments.open_disputes === 1 ? "dispute" : "disputes"}` : ""}`)}
            </dl>
          </Panel>
          <nav aria-label="Related pages" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <Link href={`/admin/credits/workspaces/${w.id}`} className={link}>Credits and transactions</Link>
            <Link href={`/admin/credits/transactions?workspace=${w.id}`} className={link}>Credit history</Link>
            <Link href={`/admin/billing/orders?workspace=${w.id}`} className={link}>Orders</Link>
            <Link href={`/admin/billing/payments?workspace=${w.id}`} className={link}>Payments</Link>
          </nav>
          <NotesPanel targetType="workspace" targetId={w.id} notes={await listNotes(core, "workspace", id)} />
        </>
      )}

      {tab === "members" && <MembersTab id={id} editable={editable} members={p.members} invitations={p.invitations} />}

      {tab === "credits" && (
        <>
          <section aria-label="Credits" className="ui-panel overflow-hidden rounded-lg border border-line bg-white">
            <ul className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
              {[
                ["Available", credits.available, "Can be spent now"],
                ["Reserved", credits.reserved, "Held for running jobs"],
                ["Used, all time", credits.consumed, "Charged for actions"],
                ["Received, all time", credits.received, "Every credit added"],
              ].map(([label, v, hint]) => (
                <li key={label as string} className="bg-white px-5 py-4">
                  <span className="block text-xs text-muted">{label}</span>
                  <span className="mt-1.5 block text-[1.375rem] font-semibold leading-7 tabular-nums">{(v as number).toLocaleString("en-US")}</span>
                  <span className="mt-0.5 block text-xs text-muted">{hint}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-5 py-4">
              <p className="mb-2 text-xs font-medium text-muted">Available credits by where they came from</p>
              <ShareBar
                label="Available credits by where they came from"
                parts={[
                  { label: "Purchased", value: kinds?.purchased ?? 0, tone: "olive" },
                  { label: "Trial", value: kinds?.trial ?? 0, tone: "sage" },
                  { label: "Granted and other", value: kinds?.other ?? 0, tone: "line" },
                ]}
              />
            </div>
          </section>
          <Panel title="Workspace monthly limit" description="UAEGTM's cap for the whole workspace, on top of each member's own limit. The owner can also set their own limit; the lower one applies. Enforced by the database.">
            <CapPanel workspaceId={id} cap={cap} editable={editable} />
            <p className="mt-3 text-sm text-muted">Owner&apos;s own monthly limit: {(await workspaceSpending(core, id, now)).ownerLimit?.toLocaleString("en-US") ?? "none"}{" "}(changed in the customer&apos;s Settings → Spending limits).</p>
          </Panel>
          <Panel title="Member spending limits" description="Turn a member's spending off or cap their credits per month. Each change needs a reason and is recorded in the audit log.">
            <MemberLimitsTable workspaceId={id} rows={await memberLimits(core, id, now)} month={dubaiMonth(now)} />
          </Panel>
          <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
            <FlagsPanel workspaceId={id} blocked={credits.spendingBlocked} review={credits.review} reviewReason={account?.review_reason ?? null} />
            <Panel title="Recent credit transactions" description="Newest first. Grants, deductions, refunds and allocations are on the credits page." actions={<Link href={`/admin/credits/workspaces/${id}`} className={link}>All transactions and adjustments</Link>}>
              <EntriesTable rows={(await listEntries(core, { workspaceId: id })).rows.slice(0, 25)} />
            </Panel>
          </div>
        </>
      )}

      {tab === "activity" && (
        <Panel title="Activity" description="Workspace events and admin audit entries for this workspace, newest first. Only recorded events are shown.">
          <Timeline items={await workspaceTimeline(core, id)} />
        </Panel>
      )}
    </div>
  );
}

async function MembersTab({ id, editable, members, invitations }: { id: string; editable: boolean; members: { user_id: string; name: string; email: string; role: Role; joined_at: string }[]; invitations: { id: string; email: string; role: Role | null; status: string; created_at: string; expires_at: string }[] }) {
  const core = await getCoreDb();
  const { results } = await core
    .prepare(`SELECT s.userId AS user_id, MAX(s.updatedAt) AS last FROM session s JOIN workspace_members m ON m.user_id = s.userId WHERE m.workspace_id = ? GROUP BY s.userId`)
    .bind(id)
    .all<{ user_id: string; last: string }>();
  const last = new Map(results.map((r) => [r.user_id, r.last]));
  const owners = members.filter((m) => m.role === "owner").length;
  return (
    <>
      <Panel title={`Members (${members.length})`} description={`${owners === 1 ? "One owner" : `${owners} owners`}. A workspace always keeps at least one owner; ownership moves only by transfer to an existing member, and the previous owner becomes an admin.`}>
        <MembersManager workspaceId={id} editable={editable} members={members.map((m) => ({ ...m, last_active: last.get(m.user_id) ?? null }))} />
      </Panel>
      <Panel title="Invitations">
        <InvitationsManager workspaceId={id} editable={editable} rows={invitations} />
      </Panel>
    </>
  );
}
