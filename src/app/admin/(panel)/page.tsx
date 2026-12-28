import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { AuditTable } from "@/components/admin/data-ops-tables";
import { buttonClass, Icon, StatusBadge } from "@/components/ui";
import { ShareBar, TrendBars } from "@/components/admin/charts";
import { KpiStrip, MetricPanel } from "@/components/admin/metrics";
import { parseRange, readTrends, TREND_RANGES } from "@/lib/admin/trends";
import { getAdminAccess } from "@/lib/admin/guard";
import { overviewWarnings, readOverview } from "@/lib/admin/overview";
import { getAppEnv } from "@/lib/app-env";
import { listAudit } from "@/lib/audit/log";
import { getCoreDb } from "@/lib/db/core";
import { formatCount, formatUaeTime } from "@/lib/format";
import { shallowHealth, type HealthEnv } from "@/lib/health";
import { readinessChecks } from "@/lib/launch/readiness";
import type { JournalStore } from "@/lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import { AlertTriangle, CheckCircle2, ChevronRight, CircleAlert, RefreshCw } from "lucide-react";

export const dynamic = "force-dynamic";

const RANGE_LABEL = { 7: "7 days", 30: "30 days", 90: "90 days" } as const;

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  const { env } = await getCloudflareContext({ async: true });
  const appEnv = getAppEnv(env as { APP_ENV?: string });
  const core = await getCoreDb();
  const now = new Date();
  const range = parseRange((await searchParams).range);
  const [health, o, keys, recent, trends] = await Promise.all([
    shallowHealth(env as unknown as HealthEnv),
    readOverview(core, now),
    loadPrivacyKeys(env as unknown as PrivacyKeyEnv),
    listAudit(core, { limit: 10 }),
    readTrends(core, now, range),
  ]);
  // Pre-launch safeguards must all pass in production only; elsewhere (billing on for staging tests)
  // they are expected to differ, so they aren't raised as warnings there.
  const failedSafeguards =
    appEnv === "production"
      ? (await readinessChecks(core, appEnv, now, keys, (env as unknown as { FILES?: JournalStore }).FILES)).filter((c) => !c.ok).length
      : 0;
  const warnings = overviewWarnings({ overview: o, privacyKeyOk: keys.ok, failedSafeguards, now });
  const c = formatCount;
  const errors = warnings.filter((w) => w.level === "error").length;
  const self = (r: number) => (r === 30 ? "/admin" : `/admin?range=${r}`);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.375rem] font-semibold leading-7 tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            What&apos;s happening across UAEGTM in <span className="font-medium text-ink">{ENV_NAME[appEnv]}</span>, and what needs a decision.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span>Updated {formatUaeTime(now.toISOString())}</span>
          <Link href={self(range)} className={buttonClass({ variant: "secondary", size: "sm" })} prefetch={false}>
            <Icon icon={RefreshCw} size={14} />
            Refresh
          </Link>
        </div>
      </div>

      <section aria-labelledby="warn-h" className={`ui-panel mb-6 overflow-hidden rounded-lg border bg-white ${errors ? "border-danger/40" : warnings.length ? "border-warn/40" : "border-line"}`}>
        <header className="flex items-center gap-3 px-5 py-3.5">
          <span className={`flex size-8 items-center justify-center rounded-full ${errors ? "bg-danger-tint text-danger" : warnings.length ? "bg-warn-tint text-warn" : "bg-brand-green-tint text-brand-green"}`}>
            <Icon icon={warnings.length ? (errors ? CircleAlert : AlertTriangle) : CheckCircle2} size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="warn-h" className="text-[15px] font-semibold">Needs attention</h2>
            <p className="text-sm text-muted">
              {warnings.length === 0 ? "Nothing needs attention right now." : `${warnings.length} item${warnings.length === 1 ? "" : "s"} from live checks${errors ? `, ${errors} of them problems` : ""}.`}
            </p>
          </div>
        </header>
        {warnings.length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {warnings.map((w) => (
              <li key={w.id}>
                <Link href={w.href} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-surface/60">
                  <span aria-hidden className={`h-5 w-1 shrink-0 rounded-full ${w.level === "error" ? "bg-danger" : "bg-warn"}`} />
                  <span className="flex-1">{w.title}</span>
                  <StatusBadge tone={w.level === "error" ? "error" : "warn"}>{w.level === "error" ? "Problem" : "Check"}</StatusBadge>
                  <Icon icon={ChevronRight} size={16} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <KpiStrip
        label="Headline figures"
        items={[
          { label: "Customer accounts", value: c(o.customers), href: "/admin/customers" },
          { label: "Active workspaces", value: c(o.workspaces.active), hint: o.workspaces.suspended ? `${c(o.workspaces.suspended)} suspended` : "None suspended", href: "/admin/workspaces" },
          { label: "Credits in workspaces", value: c(o.credits.outstanding), hint: `${c(o.credits.held)} reserved`, href: "/admin/credits" },
          { label: "Credits used this month", value: c(o.credits.usedThisMonth), hint: `${c(o.credits.grantedThisMonth)} granted`, href: "/admin/credits/transactions" },
          { label: "Open billing reviews", value: c(o.billing.openReviews), hint: `${c(o.billing.openDisputes)} open disputes`, href: "/admin/billing/reviews" },
          { label: "Last successful backup", value: <span className="text-base leading-7">{o.backups.lastSucceededAt ? formatUaeTime(o.backups.lastSucceededAt) : "None yet"}</span>, href: "/admin/backups" },
        ]}
      />

      <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="activity-h" className="ui-panel min-w-0 rounded-lg border border-line bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div>
              <h2 id="activity-h" className="text-[15px] font-semibold">Activity</h2>
              <p className="text-xs text-muted">Daily totals from the database, UAE days. Days with nothing recorded show as empty.</p>
            </div>
            <nav aria-label="Activity range" className="flex rounded-md border border-line p-0.5 text-xs">
              {TREND_RANGES.map((r) => (
                <Link key={r} href={self(r)} aria-current={r === range ? "page" : undefined} className={`rounded px-2.5 py-1 ${r === range ? "bg-brand-green text-white" : "text-muted hover:text-ink"}`}>
                  {RANGE_LABEL[r]}
                </Link>
              ))}
            </nav>
          </header>
          <div className="grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2">
            <TrendBars title="Credits used" points={trends.creditsUsed} unit="credits" />
            <TrendBars title="Workspaces created" points={trends.workspacesCreated} unit="workspaces" />
            <TrendBars title="Imports started" points={trends.importsStarted} unit="imports" />
            <TrendBars title="Orders created" points={trends.ordersCreated} unit="orders" />
          </div>
        </section>

        <section aria-label="System" className="ui-panel flex min-w-0 flex-col rounded-lg border border-line bg-white">
          <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
            <h2 className="text-[15px] font-semibold">System</h2>
            <Link href="/admin/system-health" className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-green hover:underline">
              Run full checks
              <Icon icon={ChevronRight} size={14} />
            </Link>
          </header>
          <dl className="px-5 pb-4 text-sm">
            <Row label="Environment"><span className="capitalize">{health.env}</span></Row>
            <Row label="Database">{health.ok ? <StatusBadge tone="ok">Responding</StatusBadge> : <StatusBadge tone="error">Not responding</StatusBadge>}</Row>
            <Row label="Suppression key">{keys.ok ? <StatusBadge tone="ok">Loaded</StatusBadge> : <StatusBadge tone="error">Missing</StatusBadge>}</Row>
            {appEnv === "production" && <Row label="Pre-launch safeguards">{failedSafeguards ? <StatusBadge tone="error">{`${failedSafeguards} not met`}</StatusBadge> : <StatusBadge tone="ok">All met</StatusBadge>}</Row>}
            <Row label="Build">
              <span className="text-right">
                {health.build.target}
                {health.build.commit && <span className="ml-1 font-mono text-xs">{health.build.commit}</span>}
              </span>
            </Row>
          </dl>
          <div className="mt-auto border-t border-line px-5 py-4">
            <p className="mb-2 text-xs font-medium text-muted">Data sources by usage permission</p>
            <ShareBar
              label="Data sources by usage permission"
              parts={[
                { label: "Approved", value: o.sources.approved, tone: "olive" },
                { label: "Waiting", value: o.sources.pending, tone: "warn" },
                { label: "Restricted", value: o.sources.restricted, tone: "line" },
              ]}
            />
          </div>
        </section>
      </div>

      <div className="mb-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <MetricPanel
          name="Customers"
          href="/admin/customers"
          metrics={[
            { label: "Customer accounts", value: c(o.customers) },
            { label: "Workspace members", value: c(o.members) },
            { label: "Active workspaces", value: c(o.workspaces.active), href: "/admin/workspaces" },
            { label: "Suspended workspaces", value: c(o.workspaces.suspended), href: "/admin/workspaces", tone: o.workspaces.suspended ? "warn" : undefined },
          ]}
        />
        <MetricPanel
          name="Credits"
          href="/admin/credits"
          metrics={[
            { label: "In workspaces (current balances)", value: c(o.credits.outstanding) },
            { label: "Reserved for running jobs", value: c(o.credits.held), href: "/admin/credits/reserved" },
            { label: "Granted this month (UTC)", value: c(o.credits.grantedThisMonth) },
            { label: "Used this month", value: c(o.credits.usedThisMonth), href: "/admin/credits/transactions" },
          ]}
        />
        <MetricPanel
          name="Billing"
          href="/admin/billing"
          metrics={[
            { label: "Open reviews", value: c(o.billing.openReviews), href: "/admin/billing/reviews", tone: o.billing.openReviews ? "warn" : undefined },
            { label: "Failed payment events", value: c(o.billing.failedEvents), href: "/admin/billing/events?status=failed", tone: o.billing.failedEvents ? "error" : undefined },
            { label: "Orders not yet paid", value: c(o.billing.pendingOrders), href: "/admin/billing/orders" },
            { label: "Open disputes", value: c(o.billing.openDisputes), href: "/admin/billing/payments?show=disputed", tone: o.billing.openDisputes ? "warn" : undefined },
          ]}
        />
        <MetricPanel
          name="Data sources"
          href="/admin/data-sources"
          metrics={[
            { label: "Waiting for permission", value: c(o.sources.pending), href: "/admin/data-sources?usage=pending&status=active", tone: o.sources.pending ? "warn" : undefined },
            { label: "Approved", value: c(o.sources.approved) },
            { label: "Restricted", value: c(o.sources.restricted) },
            { label: "Publishing allowed", value: c(o.sources.publishable) },
          ]}
        />
        <MetricPanel
          name="Imports"
          href="/admin/imports"
          metrics={[
            { label: "Running (analysing, validating, processing)", value: c(o.imports.running) },
            { label: "Failed", value: c(o.imports.failed), href: "/admin/imports?status=failed", tone: o.imports.failed ? "warn" : undefined },
          ]}
        >
          <p className="text-xs text-muted">
            Staged and published record counts are on{" "}
            <Link href="/admin/data-overview" className="text-brand-green underline underline-offset-2">Data overview</Link>, so this page stays cheap to load.
          </p>
        </MetricPanel>
        <MetricPanel
          name="Backups"
          href="/admin/backups"
          metrics={[
            { label: "Last successful backup", value: o.backups.lastSucceededAt ? formatUaeTime(o.backups.lastSucceededAt) : "None yet" },
            { label: "Failed, last 7 days", value: c(o.backups.failedLast7Days), tone: o.backups.failedLast7Days ? "error" : undefined },
          ]}
        />
      </div>

      <section aria-labelledby="recent-h" className="ui-panel overflow-hidden rounded-lg border border-line bg-white">
        <header className="flex items-center justify-between gap-3 px-5 py-3.5">
          <h2 id="recent-h" className="text-[15px] font-semibold">Recent admin activity</h2>
          <Link href="/admin/audit-logs" className="text-xs font-medium text-brand-green hover:underline">
            All audit logs
          </Link>
        </header>
        <AuditTable rows={recent.rows} compact caption="Last 10 admin actions, newest first" />
      </section>
    </>
  );
}

const ENV_NAME = { production: "production", staging: "staging", development: "development" } as const;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line py-2.5 first:border-t-0">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
