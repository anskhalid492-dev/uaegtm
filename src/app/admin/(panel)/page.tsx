import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { AuditTable } from "@/components/admin/data-ops-tables";
import { Icon, PageHeader, StatCard, StatusBadge } from "@/components/ui";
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
import { AlertTriangle, CircleAlert } from "lucide-react";

export const dynamic = "force-dynamic";

function Figures({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium">{title}</h2>
        <Link href={href} className="text-xs text-brand-green underline-offset-2 hover:underline">
          Open<span className="sr-only"> {title.toLowerCase()}</span>
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </section>
  );
}

export default async function AdminDashboard() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  const { env } = await getCloudflareContext({ async: true });
  const appEnv = getAppEnv(env as { APP_ENV?: string });
  const core = await getCoreDb();
  const now = new Date();
  const [health, o, keys, recent] = await Promise.all([
    shallowHealth(env as unknown as HealthEnv),
    readOverview(core, now),
    loadPrivacyKeys(env as unknown as PrivacyKeyEnv),
    listAudit(core, { limit: 10 }),
  ]);
  // Pre-launch safeguards must all pass in production only; elsewhere (billing on for staging tests)
  // they are expected to differ, so they aren't raised as warnings there.
  const failedSafeguards =
    appEnv === "production"
      ? (await readinessChecks(core, appEnv, now, keys, (env as unknown as { FILES?: JournalStore }).FILES)).filter((c) => !c.ok).length
      : 0;
  const warnings = overviewWarnings({ overview: o, privacyKeyOk: keys.ok, failedSafeguards, now });
  const c = formatCount;

  return (
    <>
      <PageHeader title="Dashboard" description="Figures read from this environment's core database when the page loaded." />

      <section aria-labelledby="warn-h" className="mb-8">
        <h2 id="warn-h" className="mb-2 text-sm font-medium">Needs attention</h2>
        {warnings.length === 0 ? (
          <p className="text-sm text-muted">Nothing needs attention right now.</p>
        ) : (
          <ul className="divide-y divide-line rounded border border-line">
            {warnings.map((w) => (
              <li key={w.id}>
                <Link href={w.href} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface">
                  <Icon icon={w.level === "error" ? CircleAlert : AlertTriangle} className={w.level === "error" ? "text-danger" : "text-warn"} />
                  <span className="flex-1">{w.title}</span>
                  <StatusBadge tone={w.level === "error" ? "error" : "warn"}>{w.level === "error" ? "Problem" : "Check"}</StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mb-8 grid gap-8 md:grid-cols-2 xl:grid-cols-3">
        <Figures title="Customers" href="/admin/customers">
          <StatCard label="Customer accounts" value={c(o.customers)} />
          <StatCard label="Workspace members" value={c(o.members)} />
          <StatCard label="Active workspaces" value={c(o.workspaces.active)} />
          <StatCard label="Suspended workspaces" value={c(o.workspaces.suspended)} />
        </Figures>
        <Figures title="Credits" href="/admin/credits">
          <StatCard label="In workspaces" value={c(o.credits.outstanding)} hint="Current balances" />
          <StatCard label="Reserved" value={c(o.credits.held)} hint="Held for running jobs" />
          <StatCard label="Granted this month" value={c(o.credits.grantedThisMonth)} hint="Since the 1st, UTC" />
          <StatCard label="Used this month" value={c(o.credits.usedThisMonth)} hint="Charged for actions" />
        </Figures>
        <Figures title="Billing" href="/admin/billing">
          <StatCard label="Open reviews" value={c(o.billing.openReviews)} />
          <StatCard label="Failed payment events" value={c(o.billing.failedEvents)} />
          <StatCard label="Orders not yet paid" value={c(o.billing.pendingOrders)} hint="Created, pending or needs review" />
          <StatCard label="Open disputes" value={c(o.billing.openDisputes)} />
        </Figures>
        <Figures title="Data sources" href="/admin/data-sources">
          <StatCard label="Waiting for permission" value={c(o.sources.pending)} />
          <StatCard label="Approved" value={c(o.sources.approved)} />
          <StatCard label="Restricted" value={c(o.sources.restricted)} />
          <StatCard label="Publishing allowed" value={c(o.sources.publishable)} />
        </Figures>
        <Figures title="Imports" href="/admin/imports">
          <StatCard label="Running" value={c(o.imports.running)} hint="Analysing, validating or processing" />
          <StatCard label="Failed" value={c(o.imports.failed)} />
        </Figures>
        <Figures title="Backups" href="/admin/backups">
          <StatCard label="Last successful backup" value={<span className="text-base">{o.backups.lastSucceededAt ? formatUaeTime(o.backups.lastSucceededAt) : "None yet"}</span>} />
          <StatCard label="Failed, last 7 days" value={c(o.backups.failedLast7Days)} />
        </Figures>
      </div>

      <section aria-labelledby="recent-h" className="mb-8">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2 id="recent-h" className="text-sm font-medium">Recent admin activity</h2>
          <Link href="/admin/audit-logs" className="text-xs text-brand-green underline-offset-2 hover:underline">
            All audit logs
          </Link>
        </div>
        <AuditTable rows={recent.rows} compact caption="Last 10 admin actions, newest first" />
      </section>

      <p className="text-sm text-muted">
        Staged and published record counts are on{" "}
        <Link href="/admin/data-overview" className="text-brand-green underline underline-offset-2">Data overview</Link>. They aren&apos;t counted here, so the dashboard stays cheap to load.
      </p>

      <dl className="mt-8 grid max-w-2xl grid-cols-[8rem_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted">Environment</dt>
        <dd className="capitalize">{health.env}</dd>
        <dt className="text-muted">Database</dt>
        <dd>
          {health.ok ? <StatusBadge tone="ok">Responding</StatusBadge> : <StatusBadge tone="error">Not responding</StatusBadge>}{" "}
          <Link href="/admin/system-health" className="ml-2 text-brand-green underline-offset-2 hover:underline">
            Run full checks
          </Link>
        </dd>
        <dt className="text-muted">Build</dt>
        <dd>
          {health.build.target} from <span className="font-mono text-xs">{health.build.branch ?? "local"}</span>
          {health.build.commit && (
            <>
              {" "}at <span className="font-mono text-xs">{health.build.commit}</span>
            </>
          )}
        </dd>
      </dl>
    </>
  );
}
