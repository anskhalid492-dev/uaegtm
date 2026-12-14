import { requireAdminApi } from "@/lib/admin/guard";
import { writeAudit } from "@/lib/audit/log";
import type { DatabaseName } from "@/lib/backups/backup";
import { backupEnv } from "@/lib/backups/env";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Start a backup now. Body: { databases?: ("core"|"b2b"|"local"|"identity")[] } (default: all this environment has).
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { databases?: unknown } | undefined;
  const env = await backupEnv();
  if (!env.workflow) return json({ error: "Background processing isn't available in this environment." }, 503);
  if (!env.config.ok) return json({ error: `Backups aren't set up yet. Missing: ${env.config.missing.join(", ")}.` }, 503);
  const available = env.config.databases;
  const dbs = Array.isArray(body?.databases) ? body.databases : [...available];
  if (!dbs.length || !dbs.every((d): d is DatabaseName => (available as readonly unknown[]).includes(d))) return json({ error: "Unknown database." }, 400);
  const running = await env.core.prepare("SELECT 1 AS x FROM backup_runs WHERE status = 'running'").first();
  if (running) return json({ error: "A backup is already running." }, 409);

  await env.workflow.create({ id: `backup-manual-${Date.now().toString(36)}`, params: { kind: "backup", trigger: "manual", actor: auth.email, databases: dbs } });
  await writeAudit(env.core, { actor: auth.email, action: "backup.requested", targetType: "backup", ip: clientIp(request), detail: { databases: dbs.join(",") } });
  return json({ ok: true }, 202);
}
