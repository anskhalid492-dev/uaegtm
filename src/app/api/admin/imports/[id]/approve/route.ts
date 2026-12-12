import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { startImport } from "@/lib/imports/runs";

export const dynamic = "force-dynamic";

// Approve a validated job and start the import (also resumes a failed import).
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/approve">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const env = await importEnv();
  const res = await startImport({ core: env.core, workflow: env.workflow }, id, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
