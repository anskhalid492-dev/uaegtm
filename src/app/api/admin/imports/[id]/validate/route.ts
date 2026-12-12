import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { getJob } from "@/lib/imports/repo";
import { startValidation } from "@/lib/imports/runs";

export const dynamic = "force-dynamic";

// Run (or re-run) the dry-run validation and profiling of a mapped job.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/validate">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const env = await importEnv();
  const job = await getJob(env.core, id);
  if (!job) return json({ error: "Import job not found." }, 404);
  const res = await startValidation({ core: env.core, intake: env.intakeFor(job.product), bucket: env.bucket, workflow: env.workflow }, id, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
