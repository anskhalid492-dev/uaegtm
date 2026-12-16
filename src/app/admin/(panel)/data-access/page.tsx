import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import {
  DataAccessPanel,
  type AuditRow,
  type UsageRow,
} from "@/components/admin/data-access-panel";
import { Notice, PageHeader } from "@/components/ui";
import {
  gate,
  getAccess,
  PRODUCTION_ACTIVATION_APPROVED,
} from "@/lib/access/settings";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

// Usage figures are counts of ids from the database (unlocks, exports); no contact values are read.
export default async function DataAccessPage() {
  const access = await getAdminAccess();
  if (!access.ok)
    return (
      <AccessDenied
        reason={access.reason}
        email={access.email}
        missing={access.missing}
      />
    );
  const { env } = await getCloudflareContext({ async: true });
  const appEnv = (env as unknown as { APP_ENV?: string }).APP_ENV;
  const core = await getCoreDb();
  const since = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')";
  const [settings, usage, exportsRows, audit] = await Promise.all([
    getAccess(core),
    core
      .prepare(
        `SELECT u.workspace_id, w.name, SUM(u.field = 'email') AS emails, SUM(u.field = 'phone') AS phones, MAX(u.unlocked_at) AS last_at
         FROM unlocks u JOIN workspaces w ON w.id = u.workspace_id
         WHERE u.product = 'identity' AND u.unlocked_at >= ${since} GROUP BY u.workspace_id ORDER BY last_at DESC LIMIT 50`,
      )
      .all<{
        workspace_id: string;
        name: string;
        emails: number;
        phones: number;
        last_at: string;
      }>(),
    core
      .prepare(
        `SELECT workspace_id, COUNT(*) AS n, SUM(records_included) AS records FROM exports WHERE created_at >= ${since} GROUP BY workspace_id`,
      )
      .all<{ workspace_id: string; n: number; records: number }>(),
    core
      .prepare(
        "SELECT id, at, actor, detail FROM admin_audit_log WHERE action = 'settings.data_access_changed' ORDER BY id DESC LIMIT 20",
      )
      .all<{ id: number; at: string; actor: string; detail: string | null }>(),
  ]);
  const exp = new Map(exportsRows.results.map((r) => [r.workspace_id, r]));
  const rows: UsageRow[] = usage.results.map((r) => ({
    workspaceId: r.workspace_id,
    name: r.name,
    emails: r.emails ?? 0,
    phones: r.phones ?? 0,
    exports: exp.get(r.workspace_id)?.n ?? 0,
    exportedRecords: exp.get(r.workspace_id)?.records ?? 0,
    last: formatUaeTime(r.last_at),
  }));
  for (const [id, e] of exp)
    if (!rows.some((r) => r.workspaceId === id))
      rows.push({
        workspaceId: id,
        name: id,
        emails: 0,
        phones: 0,
        exports: e.n,
        exportedRecords: e.records ?? 0,
        last: "",
      });
  const auditRows: AuditRow[] = audit.results.map((a) => ({
    id: a.id,
    at: formatUaeTime(a.at),
    actor: a.actor,
    changes: describeChange(a.detail),
  }));
  const productionLocked =
    appEnv !== "staging" &&
    appEnv !== "development" &&
    !PRODUCTION_ACTIVATION_APPROVED;
  const reveals = gate("reveals", settings, appEnv);
  const exportsGate = gate("exports", settings, appEnv);
  return (
    <>
      <PageHeader
        title="Reveals & exports"
        description="Switches and limits for revealing contact details and exporting records. Every setting is enforced on the server and every change is audit-logged."
      />
      <div className="mb-6 space-y-3">
        {productionLocked ? (
          <Notice tone="warn">
            Locked in this environment. Reveals and exports stay off in
            production until the founder approves activation (a reviewed code
            change, not a switch on this page). Settings saved here take effect
            only once that approval lands.
          </Notice>
        ) : (
          <Notice tone="info">
            Staging: reveals are {reveals.ok ? "on" : "off"}, exports are{" "}
            {exportsGate.ok ? "on" : "off"}. Only synthetic records can be
            revealed or exported until the legal basis (L3) is reviewed; the
            server refuses real records whatever is set here. Credit prices are
            test values.
          </Notice>
        )}
        <p className="text-sm text-muted">
          Failed or released charges are under{" "}
          <Link
            className="text-brand-green underline"
            href="/admin/credits/failures"
          >
            Credit management → Failures
          </Link>
          . Suppression status and batch withdrawal are under{" "}
          <Link className="text-brand-green underline" href="/admin/datamgmt">
            Data management
          </Link>
          .
        </p>
      </div>
      <DataAccessPanel initial={settings} usage={rows} audit={auditRows} />
    </>
  );
}

const LABELS: Record<string, string> = {
  revealsEnabled: "Reveals",
  exportsEnabled: "Exports",
  maxBulkRevealRecords: "Bulk reveal limit",
  maxExportRecords: "Export limit",
  exportsPerUserPerDay: "Exports per user per day",
  exportsPerWorkspacePerDay: "Exports per workspace per day",
  concurrentDownloadsPerUser: "Concurrent downloads per user",
  concurrentDownloadsPerWorkspace: "Concurrent downloads per workspace",
  exportRequestsPerMinute: "Export requests per minute",
  redownloadDays: "Free re-download days",
};

function describeChange(detail: string | null): string {
  try {
    const d = JSON.parse(detail ?? "{}") as {
      from?: Record<string, unknown>;
      to?: Record<string, unknown>;
    };
    const parts = Object.keys(d.to ?? {})
      .filter((k) => d.from?.[k] !== d.to?.[k])
      .map((k) => `${LABELS[k] ?? k}: ${fmt(d.from?.[k])} → ${fmt(d.to?.[k])}`);
    return parts.length ? parts.join("; ") : "Saved with no changes";
  } catch {
    return "";
  }
}
const fmt = (v: unknown) =>
  typeof v === "boolean"
    ? v
      ? "on"
      : "off"
    : typeof v === "number"
      ? v.toLocaleString("en-US")
      : "—";
