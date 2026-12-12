import { requireAdminApi } from "@/lib/admin/guard";
import { json, noStore } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import { ERROR_REPORT_HEADER, reportPrefix, type Run } from "@/lib/imports/pipeline";
import { getJob } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

// Downloads the error report of a run (?run=validate|import) as one CSV.
// Admin-only; the report contains row values and is never publicly reachable.
export async function GET(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/errors">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const run = new URL(request.url).searchParams.get("run") as Run | null;
  if (run !== "validate" && run !== "import") return json({ error: "Choose run=validate or run=import." }, 400);
  const { core, bucket } = await importEnv();
  if (!(await getJob(core, id))) return json({ error: "Import job not found." }, 404);

  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: reportPrefix(id, run), cursor });
    keys.push(...page.objects.map((o) => o.key).filter((k) => k.endsWith(".csv")));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  keys.sort();

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode("﻿" + ERROR_REPORT_HEADER)); // BOM so Excel opens it as UTF-8
      for (const key of keys) {
        const obj = await bucket.get(key);
        if (obj) controller.enqueue(new Uint8Array(await obj.arrayBuffer()));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      ...noStore,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="import-${id.slice(0, 8)}-${run}-errors.csv"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
