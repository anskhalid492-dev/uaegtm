import { requireAdminApi } from "@/lib/admin/guard";
import { createDrill } from "@/lib/backups/drill";
import { backupEnv } from "@/lib/backups/env";
import { clientIp, json } from "@/lib/http";

export const dynamic = "force-dynamic";

// Run a restore drill of this backup into the dedicated drill database.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/backups/[id]/drill">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const env = await backupEnv();
  if (!env.workflow) return json({ error: "Background processing isn't available in this environment." }, 503);
  if (!env.config.ok) return json({ error: `Backups aren't set up yet. Missing: ${env.config.missing.join(", ")}.` }, 503);
  if (!env.config.drill) return json({ error: "No restore drill database is configured for this environment." }, 503);
  const res = await createDrill(env.core, id, { email: auth.email, ip: clientIp(request) });
  if (!res.ok) return json({ error: res.error }, res.status);
  await env.workflow.create({ id: `drill-${res.id}`, params: { kind: "drill", drillId: res.id, backupId: id } });
  return json({ ok: true, drillId: res.id }, 202);
}
