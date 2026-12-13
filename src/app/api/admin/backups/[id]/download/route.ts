import { requireAdminApi } from "@/lib/admin/guard";
import { writeAudit } from "@/lib/audit/log";
import { getRun } from "@/lib/backups/backup";
import { backupEnv } from "@/lib/backups/env";
import { clientIp, json, noStore } from "@/lib/http";

export const dynamic = "force-dynamic";

// Download a backup's SQL file, e.g. to keep a copy outside Cloudflare.
// Admin-only, never cached, and audit-logged: backups contain personal data.
export async function GET(request: Request, ctx: RouteContext<"/api/admin/backups/[id]/download">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const env = await backupEnv();
  const run = await getRun(env.core, id);
  if (!run || run.status !== "succeeded" || !run.r2Key) return json({ error: "Backup not available." }, 404);
  const obj = await env.bucket.get(run.r2Key);
  if (!obj) return json({ error: "The backup file is missing from storage." }, 404);
  await writeAudit(env.core, { actor: auth.email, action: "backup.downloaded", targetType: "backup", targetId: id, ip: clientIp(request) });
  return new Response(obj.body, {
    headers: {
      ...noStore,
      "Content-Type": "application/sql",
      "Content-Length": String(obj.size),
      "Content-Disposition": `attachment; filename="uaegtm-${run.database}-${run.startedAt.slice(0, 10)}.sql"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
