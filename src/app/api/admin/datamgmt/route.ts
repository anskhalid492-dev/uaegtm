import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json, readJson } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { resolveItem, runChecks, type ResolveInput } from "@/lib/datamgmt/review";
import type { Product } from "@/lib/data-sources/model";

export const dynamic = "force-dynamic";

// Data management (Phase 3.0): run dataset checks, close review items.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  const env = await importEnv();
  const actor = { email: auth.email, ip: clientIp(request) };
  if (b.action === "checks.run") {
    const sourceId = typeof b.sourceId === "string" ? b.sourceId : "";
    const s = await env.core.prepare("SELECT product FROM data_sources WHERE id = ?").bind(sourceId).first<{ product: Product }>();
    if (!s) return json({ error: "Data source not found." }, 404);
    if (s.product === "creator") return json({ error: "Creator data arrives in Phase 5." }, 400);
    const r = await runChecks(env.core, env.intakeFor(s.product), sourceId, actor);
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  if (b.action === "review.resolve") {
    const r = await resolveItem(env.core, b.input as ResolveInput, actor);
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  return json({ error: "Unknown action." }, 400);
}
