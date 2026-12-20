// Admin → MCP API (C-90). requireAdminApi on every request (admin session; same origin for changes).
// GET: settings, usage statistics and connections (never tokens, grant secrets or contact values).
// PUT: change settings (reason required, audited). POST: revoke a connection (reason required, audited).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json, readJson } from "@/lib/http";
import type { ConsentEnv } from "@/lib/mcp/consent";
import { adminConnections, adminRevoke, mcpStats } from "@/lib/mcp/connections";
import { getMcpSettings, saveMcpSettings } from "@/lib/mcp/settings";

export const dynamic = "force-dynamic";

const env = async () => (await getCloudflareContext({ async: true })).env as unknown as ConsentEnv;

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const e = await env();
  const status = new URL(request.url).searchParams.get("status");
  const [settings, stats, connections] = await Promise.all([getMcpSettings(e.DB), mcpStats(e.DB), adminConnections(e.DB, status === "active" || status === "revoked" ? status : "")]);
  return json({ settings, stats, connections });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request, 8_192)) as { settings?: unknown; reason?: unknown } | undefined;
  if (!b) return json({ error: "Invalid request." }, 400);
  const e = await env();
  const r = await saveMcpSettings(e.DB, { email: auth.email, ip: clientIp(request) }, b.settings, b.reason);
  return r.ok ? json({ ok: true, settings: await getMcpSettings(e.DB) }) : json({ error: r.error }, 400);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request, 2_048)) as { connectionId?: unknown; reason?: unknown } | undefined;
  const id = typeof b?.connectionId === "string" && /^mcpc_[0-9a-f-]{36}$/.test(b.connectionId) ? b.connectionId : "";
  if (!id) return json({ error: "Invalid request." }, 400);
  const e = await env();
  const r = await adminRevoke(e.DB, e, { email: auth.email, ip: clientIp(request) }, id, b?.reason);
  return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
}
