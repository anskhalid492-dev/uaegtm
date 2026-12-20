import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { ConsentEnv } from "@/lib/mcp/consent";
import { adminConnections, mcpStats } from "@/lib/mcp/connections";
import { appOrigin } from "@/lib/mcp/oauth";
import { getMcpSettings } from "@/lib/mcp/settings";
import { McpAdmin } from "./view";

export const dynamic = "force-dynamic";

// Admin → MCP (C-90): AI assistant connections (Claude, ChatGPT and other MCP clients).
export default async function McpPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const env = (await getCloudflareContext({ async: true })).env as unknown as ConsentEnv & { APP_ENV?: string };
  const [settings, stats, connections] = await Promise.all([getMcpSettings(env.DB), mcpStats(env.DB), adminConnections(env.DB, "")]);
  return (
    <>
      <PageHeader
        title="MCP"
        description="Customers can connect AI assistants such as Claude and ChatGPT to their workspace. Assistants search, read profiles and lists, and can reveal or export only after the customer confirms the credit charge. Off by default."
      />
      <McpAdmin initial={{ settings, stats, connections }} url={`${appOrigin(env)}/mcp`} env={env.APP_ENV ?? "development"} />
    </>
  );
}
