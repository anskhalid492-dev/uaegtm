import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json, readJson } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { resolveItem, runChecks, type ResolveInput } from "@/lib/datamgmt/review";
import type { Product } from "@/lib/data-sources/model";
import { cancelNormalize, startNormalize } from "@/lib/normalize/batch";

export const dynamic = "force-dynamic";

// Data management: run dataset checks, close review items (3.0); start / cancel the Normalise step (3.1).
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
  if (b.action === "normalize.start") {
    if (!env.identity || !env.normalizeWorkflow) return json({ error: "Normalising needs the identity database, which exists on staging only for now." }, 503);
    const r = await startNormalize({ core: env.core, local: env.intakeFor("local") }, typeof b.jobId === "string" ? b.jobId : "", auth.email);
    if (!r.ok) return json({ error: r.error }, 400);
    // A finished batch isn't run again; a new or resumed one gets a fresh background run.
    if (r.status === "running") await env.normalizeWorkflow.create({ id: `${r.batchId}-${Date.now()}`, params: { batchId: r.batchId, actor: auth.email } });
    return json(r);
  }
  if (b.action === "normalize.cancel") {
    const ok = await cancelNormalize(env.intakeFor("local"), typeof b.batchId === "string" ? b.batchId : "");
    return ok ? json({ ok: true }) : json({ error: "Only a running step can be cancelled." }, 409);
  }
  return json({ error: "Unknown action." }, 400);
}
