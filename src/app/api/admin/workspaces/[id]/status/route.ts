import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { setWorkspaceStatus } from "@/lib/workspaces/admin";

export const dynamic = "force-dynamic";

// Suspend or reactivate a workspace: { status: "suspended" | "active", reason? }. Audit-logged.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = (await readJson(request)) as { status?: unknown; reason?: unknown } | undefined;
  if (body?.status !== "suspended" && body?.status !== "active") return json({ error: "Choose suspend or reactivate." }, 400);
  const r = await setWorkspaceStatus(await getCoreDb(), { email: auth.email, ip: clientIp(request) }, id, body.status, body.reason);
  return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
}
