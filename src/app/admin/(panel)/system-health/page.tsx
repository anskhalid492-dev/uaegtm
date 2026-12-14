import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader, Panel, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getAppEnv } from "@/lib/app-env";
import { getCoreDb } from "@/lib/db/core";
import { readinessChecks } from "@/lib/launch/readiness";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { HealthChecks } from "./health-checks";

export const dynamic = "force-dynamic";

export default async function SystemHealthPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { env } = await getCloudflareContext({ async: true });
  const appEnv = getAppEnv(env as { APP_ENV?: string });
  const checks = await readinessChecks(await getCoreDb(), appEnv);

  return (
    <>
      <PageHeader
        title="System health"
        description="Checks the database, cache, file storage, job queue and configured secrets in this environment. Running the checks writes a small test value to the cache, file storage and queue, then removes the stored file."
      />
      <Panel title="Pre-launch safeguards" description={`Read from the ${appEnv} database when this page loaded. In production these must all pass until launch is approved.`} className="mb-6">
        <ul className="divide-y divide-line">
          {checks.map((c) => (
            <li key={c.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                <span className="font-medium">{c.label}</span>
                <span className="block text-muted">{c.detail}</span>
              </span>
              <StatusBadge tone={c.ok ? "ok" : "error"}>{c.ok ? "Pass" : "Check"}</StatusBadge>
            </li>
          ))}
        </ul>
      </Panel>
      <HealthChecks />
    </>
  );
}
