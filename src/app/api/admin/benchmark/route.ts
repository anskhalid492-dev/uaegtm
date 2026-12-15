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
  if (body?.action !== "start_load" && body?.action !== "start_pipeline") return json({ error: "Unknown action" }, 400);
  if (body.confirm !== true) return json({ error: "Confirm the start first." }, 400);
  const r = await startBench(ctx, body.action === "start_load" ? "load" : "pipeline", auth.email);
  return r.ok ? json(r) : json({ error: r.error }, 409);
}
