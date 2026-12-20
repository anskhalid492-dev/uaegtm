// Settings → Integrations: disconnect an AI assistant (MCP) connection. Same checks as every customer
// API (same origin, signed in, launch controls), then workspace membership and ownership of the row.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json, readJson } from "@/lib/http";
import type { ConsentEnv } from "@/lib/mcp/consent";
import { customerRevoke } from "@/lib/mcp/connections";
import { requireCustomerApi } from "@/lib/workspaces/server";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const b = (await readJson(request, 2_048)) as { workspaceId?: unknown; connectionId?: unknown } | undefined;
  const ws = typeof b?.workspaceId === "string" ? b.workspaceId : "";
  const id = typeof b?.connectionId === "string" && /^mcpc_[0-9a-f-]{36}$/.test(b.connectionId) ? b.connectionId : "";
  if (!ws || !id) return json({ error: "Invalid request." }, 400);
  const env = (await getCloudflareContext({ async: true })).env as unknown as ConsentEnv;
  const r = await customerRevoke(c.core, env, c.actor, ws, id);
  return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
}
