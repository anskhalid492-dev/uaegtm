import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { getJob } from "@/lib/imports/repo";
import { cancelJob } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Cancel a whole import. Before records exist its stored files are deleted; its
// validation scratch data (keys, distributions) is always cleared.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/cancel">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const env = await importEnv();
  const job = await getJob(env.core, id);
  if (!job) return json({ error: "Import job not found." }, 404);
  const res = await cancelJob(env.core, await getFilesBucket(), id, { email: auth.email, ip: clientIp(request) });
  if (!res.ok) return json({ error: res.error }, res.status);
  const intake = env.intakeFor(job.product);
  await intake.batch([
    intake.prepare("DELETE FROM job_keys WHERE job_id = ?").bind(id),
    intake.prepare("DELETE FROM job_value_counts WHERE job_id = ?").bind(id),
  ]);
  return json({ ok: true });
}
