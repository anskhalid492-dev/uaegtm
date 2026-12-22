import { AccessDenied } from "@/components/admin/access-denied";
import { BackupsPanel } from "@/components/admin/backups-panel";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { DATABASE_LABELS, listRuns } from "@/lib/backups/backup";
import { listDrills } from "@/lib/backups/drill";
import { backupEnv } from "@/lib/backups/env";
import { getBackupSettings } from "@/lib/backups/settings";
import { getAppEnv } from "@/lib/app-env";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BackupsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const env = await backupEnv();
  const { env: cf } = await getCloudflareContext({ async: true });
  const [settings, runs, drills] = await Promise.all([getBackupSettings(env.core, getAppEnv(cf as { APP_ENV?: string })), listRuns(env.core), listDrills(env.core)]);
  const byId = new Map(runs.map((r) => [r.id, r]));

  return (
    <>
      <PageHeader title="Backup management" description={`${settings.frequency === "daily" ? "Daily" : "Monthly"} database backups to private storage, their history, and restore drills that prove they work.`} />
      <BackupsPanel
        configured={env.config.ok}
        missing={env.config.ok ? [] : env.config.missing}
        drillAvailable={env.config.ok && env.config.drill !== null}
        settings={settings}
        backups={runs.map((r) => ({
          id: r.id,
          database: r.database,
          databaseLabel: DATABASE_LABELS[r.database],
          trigger: r.trigger,
          status: r.status,
          startedAt: r.startedAt,
          finishedAt: r.finishedAt,
          sizeBytes: r.sizeBytes,
          rows: r.tables ? Object.values(r.tables).reduce((a, b) => a + b, 0) : null,
          tables: r.tables ? Object.keys(r.tables).length : null,
          error: r.error,
        }))}
        drills={drills.map((d) => {
          const b = byId.get(d.backupId);
          return {
            id: d.id,
            backupLabel: b ? `${DATABASE_LABELS[b.database]} backup of ${formatUaeTime(b.startedAt)}` : "Backup",
            status: d.status,
            startedAt: d.startedAt,
            finishedAt: d.finishedAt,
            tablesChecked: d.detail ? Object.keys(d.detail).length : 0,
            mismatches: d.detail ? Object.entries(d.detail).filter(([, v]) => v.actual !== v.expected).map(([t, v]) => `${t} (${v.actual ?? "missing"} of ${v.expected})`) : [],
            error: d.error,
          };
        })}
      />
    </>
  );
}
