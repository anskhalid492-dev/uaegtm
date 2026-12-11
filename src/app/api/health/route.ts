import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

type Check = { ok: boolean; detail?: string };

// Reports which Cloudflare bindings are connected. Never returns secret values.
export async function GET() {
  const { env } = await getCloudflareContext({ async: true });
  const checks: Record<string, Check> = {};

  try {
    const row = await env.DB.prepare(
      "SELECT count(*) AS tables FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%'",
    ).first<{ tables: number }>();
    checks.d1 = { ok: true, detail: `${row?.tables ?? 0} tables` };
  } catch (e) {
    checks.d1 = { ok: false, detail: e instanceof Error ? e.message : "error" };
  }

  const ok = Object.values(checks).every((c) => c.ok);
  return Response.json({ ok, checks }, { status: ok ? 200 : 503 });
}
