import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { Icon } from "@/components/ui";
import { can } from "@/lib/workspaces/authz";
import { getPolicy } from "@/lib/workspaces/policies";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { connectionsFor } from "@/lib/mcp/connections";
import { appOrigin } from "@/lib/mcp/oauth";
import { getMcpSettings } from "@/lib/mcp/settings";
import { sheetsServiceDeps } from "@/lib/integrations/google/env";
import { mayConnect, sheetsStatus } from "@/lib/integrations/google/service";
import { CsvCard, GoogleSheetsCard, McpCard, SlackCard, Summary, type SheetsView } from "./cards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Integrations · UAEGTM" };

const FLAGS = ["connected", "cancelled", "scope", "failed", "expired", "unavailable"];

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const env = (await getCloudflareContext({ async: true })).env as unknown as { PUBLIC_APP_URL?: string };
  const sd = await sheetsServiceDeps(core);
  const [p, mcp, conns, status, blocked, sp] = await Promise.all([getPolicy(core, ws), getMcpSettings(core), connectionsFor(core, actor, ws), sheetsStatus(sd, actor, ws), mayConnect(sd, actor, ws), searchParams]);
  const active = conns.rows.filter((r) => r.status === "active");
  const sheets: SheetsView = status.ok
    ? { available: status.available, reason: status.reason, connected: status.connection.connected, email: status.connection.email, since: status.connection.since, problem: status.connection.problem, canConnect: !blocked }
    : { available: false, reason: null, connected: false, email: null, since: null, problem: null, canConnect: false };
  const flag = typeof sp.sheets === "string" && FLAGS.includes(sp.sheets) ? sp.sheets : null;
  // Real counts: this member's Google account, the workspace's Slack, and each connected assistant.
  const connected = (sheets.connected ? 1 : 0) + (p.slack.connected ? 1 : 0) + (mcp.enabled ? active.length : 0);
  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand-green text-white">
          <Icon icon={Settings} className="h-8 w-8" />
        </span>
        <div>
          <h1 className="text-[30px] font-bold tracking-[-0.02em]">Integrations</h1>
          <p className="text-[17px] text-muted">Connect UAEGTM with your tools.</p>
        </div>
      </header>
      <Summary total={4} connected={connected} builtIn={1} />
      <div className="grid gap-6 lg:grid-cols-2">
        <GoogleSheetsCard workspaceId={ws} view={sheets} flag={flag} />
        <SlackCard workspaceId={ws} slack={p.slack} canManage={can(context.role, "policies.manage")} />
        <McpCard
          workspaceId={ws}
          enabled={mcp.enabled}
          url={`${appOrigin(env)}/mcp`}
          showAll={conns.all}
          connections={active.map((r) => ({ id: r.id, clientName: r.client_name, clientKind: r.client_kind, clientDomain: r.client_domain, userEmail: r.user_email, mine: r.user_id === actor.userId, createdAt: r.created_at, lastUsedAt: r.last_used_at, scopes: JSON.parse(r.scopes) as string[] }))}
        />
        <CsvCard />
      </div>
    </div>
  );
}
