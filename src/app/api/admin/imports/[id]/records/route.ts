import { requireAdminApi } from "@/lib/admin/guard";
import { writeAudit } from "@/lib/audit/log";
import { clientIp, json, noStore } from "@/lib/http";
import { importEnv } from "@/lib/imports/env";
import type { JobMapping } from "@/lib/imports/mapping";
import { countJobRecords, listJobRecords, recordColumns, recordCsvLine, recordsCsvHeader } from "@/lib/imports/records";
import { getJob } from "@/lib/imports/repo";

export const dynamic = "force-dynamic";

// Downloads every record this import created or updated, with all stored columns, as CSV.
// Admin-only. Records contain personal contact details, so each download is audit-logged.
export async function GET(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/records">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const env = await importEnv();
  const job = await getJob(env.core, id);
  if (!job) return json({ error: "Import job not found." }, 404);
  const row = await env.core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(id).first<{ mapping: string | null }>();
  if (!row?.mapping) return json({ error: "This import has no mapping." }, 409);

  const intake = env.intakeFor(job.product);
  const cols = recordColumns(job.product, JSON.parse(row.mapping) as JobMapping);
  const total = await countJobRecords(intake, id);
  await writeAudit(env.core, { actor: auth.email, action: "import_job.records_exported", targetType: "import_job", targetId: id, ip: clientIp(request), detail: { records: total } });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode("﻿" + recordsCsvHeader(cols))); // BOM: Excel opens Arabic text correctly
      let after: number | undefined;
      for (;;) {
        const page = await listJobRecords(intake, id, { after, limit: 500 });
        if (page.records.length) controller.enqueue(encoder.encode(page.records.map((r) => recordCsvLine(cols, r)).join("")));
        if (page.next === null) break;
        after = page.next;
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      ...noStore,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="import-${id.slice(0, 8)}-records.csv"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
