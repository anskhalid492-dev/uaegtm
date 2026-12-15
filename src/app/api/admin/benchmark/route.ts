import { requireAdminApi } from "@/lib/admin/guard";
import { benchView, pauseBench, startBench } from "@/lib/bench/admin";
import { benchCtx } from "@/lib/bench/env";
import { json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Phase 3.2 benchmark (C-50): status, start, pause. Staging only; every check is on the server.
export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  return json(await benchView(await benchCtx()));
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as { action?: unknown; confirm?: unknown } | undefined;
  const ctx = await benchCtx();
  if (body?.action === "pause") return json(await pauseBench(ctx, auth.email));
  const kinds = { start_load: "load", start_pipeline: "pipeline", refresh_counts: "refresh_counts", rebuild_words: "rebuild_words" } as const;
  const kind = typeof body?.action === "string" ? kinds[body.action as keyof typeof kinds] : undefined;
  if (!kind) return json({ error: "Unknown action" }, 400);
  if (body?.confirm !== true) return json({ error: "Confirm the start first." }, 400);
  const r = await startBench(ctx, kind, auth.email);
  return r.ok ? json(r) : json({ error: r.error }, 409);
}
