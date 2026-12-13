import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { isProduction } from "@/lib/app-env";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { getLaunchControls, listAccess } from "@/lib/launch/controls";
import { BetaInvitations } from "@/components/admin/customer-admin";
import { listPlatformInvitations } from "@/lib/workspaces/admin";
import { LaunchControlsPanel } from "./panel";

export const dynamic = "force-dynamic";

export default async function LaunchControlsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { env } = await getCloudflareContext({ async: true });
  const appEnv = env as unknown as { APP_ENV?: string };
  const core = await getCoreDb();
  const [controls, list, saved, beta] = await Promise.all([
    getLaunchControls(core, appEnv),
    listAccess(core),
    core.prepare("SELECT updated_at, updated_by FROM app_settings WHERE key = 'launch_controls'").first<{ updated_at: string; updated_by: string }>(),
    listPlatformInvitations(core),
  ]);
  return (
    <>
      <PageHeader
        title="Launch controls"
        description="Who can register, sign in and use the customer app in this environment. Every setting is enforced on the server; hiding a button is never the only protection."
      />
      <LaunchControlsPanel
        initial={controls}
        production={isProduction(appEnv)}
        lastSaved={saved ? `${formatUaeTime(saved.updated_at)} by ${saved.updated_by}` : null}
        access={list.map((r) => ({ ...r, granted: formatUaeTime(r.granted_at) }))}
      />
      <div className="mt-6">
        <BetaInvitations rows={beta} />
      </div>
    </>
  );
}
