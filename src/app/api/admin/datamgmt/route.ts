import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import type { JournalStore } from "@/lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import { clientIp, json, readJson } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { resolveItem, runChecks, type ResolveInput } from "@/lib/datamgmt/review";
import type { Product } from "@/lib/data-sources/model";
import { decideCandidate, decideGroup, markGroupDuplicate, undoDecision, undoGroup, type Decision, type GroupDecision } from "@/lib/identity/review";
import { startB2BNormalize } from "@/lib/normalize/b2b-batch";
import { cancelNormalize, startNormalize } from "@/lib/normalize/batch";
import { correctField, type CorrectableField } from "@/lib/normalize/records";
import { publicationReadiness, publishBatch } from "@/lib/normalize/publish";
import { b2bPublicationReadiness, publishB2BBatch } from "@/lib/normalize/b2b-publish";
import { withdrawB2BBatch } from "@/lib/b2b/operations";
import { auditStatement } from "@/lib/audit/log";

export const dynamic = "force-dynamic";

// Data management: run dataset checks, close review items (3.0); Normalise, duplicate/branch decisions and record corrections (3.1).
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
    const jobId = typeof b.jobId === "string" ? b.jobId : "";
    const job = await env.core.prepare("SELECT product FROM import_jobs WHERE id = ?").bind(jobId).first<{ product: Product }>();
    if (!job) return json({ error: "Import not found." }, 404);
    const product = job.product === "b2b" ? "b2b" : "local";
    const r = product === "b2b" ? await startB2BNormalize({ core: env.core, b2b: env.intakeFor("b2b") }, jobId, auth.email) : await startNormalize({ core: env.core, local: env.intakeFor("local") }, jobId, auth.email);
    if (!r.ok) return json({ error: r.error }, 400);
    // A finished batch isn't run again; a new or resumed one gets a fresh background run.
    if (r.status === "running") await env.normalizeWorkflow.create({ id: `${r.batchId}-${Date.now()}`, params: { batchId: r.batchId, actor: auth.email, product } });
    return json(r);
  }
  if (b.action === "normalize.cancel") {
    const id = typeof b.batchId === "string" ? b.batchId : "";
    const ok = (await cancelNormalize(env.intakeFor("local"), id)) || (await cancelNormalize(env.intakeFor("b2b"), id));
    return ok ? json({ ok: true }) : json({ error: "Only a running step can be cancelled." }, 409);
  }
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  if (b.action === "match.decide" || b.action === "match.undo") {
    if (!env.identity) return json({ error: "The identity database exists on staging only for now." }, 503);
    const d = { identity: env.identity, local: env.intakeFor("local"), core: env.core };
    const r = b.action === "match.decide" ? await decideCandidate(d, str(b.id), str(b.decision) as Decision, str(b.reason), actor) : await undoDecision(d, str(b.id), str(b.reason), actor);
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  if (b.action === "group.decide" || b.action === "group.undo" || b.action === "group.duplicate") {
    if (!env.identity) return json({ error: "The identity database exists on staging only for now." }, 503);
    const d = { identity: env.identity, local: env.intakeFor("local"), core: env.core };
    const r =
      b.action === "group.decide"
        ? await decideGroup(d, str(b.id), str(b.decision) as GroupDecision, str(b.reason), actor, str(b.head) || undefined)
        : b.action === "group.undo"
          ? await undoGroup(d, str(b.id), str(b.reason), actor)
          : await markGroupDuplicate(d, str(b.id), str(b.keep), str(b.duplicate), str(b.reason), actor);
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  if (b.action === "record.correct") {
    const r = await correctField({ local: env.intakeFor("local"), core: env.core }, str(b.id), str(b.field) as CorrectableField, typeof b.value === "string" ? b.value : null, str(b.reason), Number(b.version), actor);
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  if (b.action === "identity.checks") {
    if (!env.identity || !env.normalizeWorkflow) return json({ error: "The identity database exists on staging only for now." }, 503);
    await env.normalizeWorkflow.create({ id: `maintenance-${Date.now()}`, params: { kind: "maintenance", actor: auth.email } });
    await auditStatement(env.core, { actor: auth.email, action: "identity.operation_run", ip: actor.ip, detail: { kinds: ["privacy_sweep", "retention", "reconcile", "b2b_privacy_sweep", "b2b_reconcile", "b2b_retention"] } }).run();
    return json({ ok: true });
  }
  if (b.action === "b2b.withdraw") {
    if (!env.identity) return json({ error: "The identity database exists on staging only for now." }, 503);
    const r = await withdrawB2BBatch({ b2b: env.intakeFor("b2b"), identity: env.identity, core: env.core }, str(b.batchId), auth.email, b.reason);
    return r.ok ? json(r) : json({ error: r.error }, 400);
  }
  if (b.action === "normalize.publish" && b.product === "b2b") {
    // Readiness is computed here on the server from the raw APP_ENV: a synthetic batch can be
    // published as a preview on staging/development only, never in production.
    if (!env.identity) return json({ error: "Publishing needs the identity database, which exists on staging only for now." }, 503);
    const { env: raw } = await getCloudflareContext({ async: true });
    const appEnv = (raw as unknown as { APP_ENV?: string }).APP_ENV;
    const b2b = env.intakeFor("b2b");
    const ready = await b2bPublicationReadiness({ core: env.core, b2b, identity: env.identity, appEnv }, str(b.batchId));
    if (!ready.ok) return json({ error: "Publishing is blocked: see the readiness checks.", checks: ready.checks }, 409);
    const keys = await loadPrivacyKeys(raw as unknown as PrivacyKeyEnv);
    if (!keys.ok) return json({ error: `Privacy keys unavailable: ${keys.reason}` }, 503);
    // Large batches publish in the background, a chunk per step (150k contacts took ~8 minutes as one request).
    if (env.normalizeWorkflow) {
      const batchId = str(b.batchId);
      const st = await b2b.prepare("SELECT status, updated_at FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<{ status: string; updated_at: string }>();
      if (!st || st.status !== "normalized") return json({ error: "Only a finished normalisation that isn't published yet can be published." }, 409);
      // One run per batch state: a second click while it runs finds the same instance id.
      const id = `pub-${batchId}-${st.updated_at.replace(/[^0-9]/g, "")}`.slice(0, 100);
      try {
        await env.normalizeWorkflow.create({ id, params: { kind: "publish_b2b", batchId, actor: auth.email, preview: ready.preview } });
      } catch (e) {
        if (!(e instanceof Error && /already exists/i.test(e.message))) throw e;
      }
      await auditStatement(env.core, { actor: auth.email, action: "datamgmt.publish_started", targetType: "normalize_batch", targetId: batchId, detail: { product: "b2b", preview: ready.preview } }).run();
      return json({ ok: true, started: true });
    }
    const privacy = { core: env.core, keys: keys.keys, journal: (raw as unknown as { FILES: JournalStore }).FILES };
    const r = await publishB2BBatch({ core: env.core, b2b, identity: env.identity, privacy }, str(b.batchId), auth.email, ready);
    return r.ok ? json(r) : json({ error: r.error }, 409);
  }
  // Reads every completed local import's original files again (C-164): columns, categories, email types.
  if (b.action === "source.read") {
    if (!env.normalizeWorkflow) return json({ error: "Background work isn't available here." }, 503);
    const jobIds = Array.isArray(b.jobIds) ? (b.jobIds as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 500) : undefined;
    const id = `read-all-${Date.now()}`;
    await env.normalizeWorkflow.create({ id, params: { kind: "source_read", actor: auth.email, ...(jobIds ? { jobIds } : {}) } });
    await auditStatement(env.core, { actor: auth.email, action: "datamgmt.source_read_started", targetType: "local", targetId: id, detail: { jobs: jobIds?.length ?? "all" } }).run();
    return json({ ok: true, started: true, id });
  }
  if (b.action === "normalize.publish") {
    // Readiness is always computed here on the server; nothing from the browser can bypass it.
    const local = env.intakeFor("local");
    const { env: raw } = await getCloudflareContext({ async: true });
    const ready = await publicationReadiness({ core: env.core, local, identity: env.identity, appEnv: (raw as unknown as { APP_ENV?: string }).APP_ENV }, str(b.batchId));
    if (!ready.ok || !env.identity) return json({ error: "Publishing is blocked: see the readiness checks.", checks: ready.checks }, 409);
    const keys = await loadPrivacyKeys(raw as unknown as PrivacyKeyEnv);
    if (!keys.ok) return json({ error: `Privacy keys unavailable: ${keys.reason}` }, 503);
    const privacy = { core: env.core, keys: keys.keys, journal: (raw as unknown as { FILES: JournalStore }).FILES };
    const r = await publishBatch({ core: env.core, local, identity: env.identity, privacy }, str(b.batchId), auth.email, ready);
    // Exact search counts follow the published index (in the background; search shows a labelled estimate meanwhile).
    // Then the batch's original files are read again for every column, categories and email types
    // (C-164); that run ends by recomputing the exact search counts.
    if (r.ok && env.normalizeWorkflow) {
      const job = await local.prepare("SELECT job_id FROM normalize_batches WHERE batch_id = ?").bind(str(b.batchId)).first<{ job_id: string }>();
      await env.normalizeWorkflow.create({ id: `read-${Date.now()}`, params: job ? { kind: "source_read", actor: auth.email, jobIds: [job.job_id] } : { kind: "local_counts", actor: auth.email } }).catch(() => undefined);
    }
    return r.ok ? json(r) : json({ error: r.error }, 409);
  }
  return json({ error: "Unknown action." }, 400);
}
