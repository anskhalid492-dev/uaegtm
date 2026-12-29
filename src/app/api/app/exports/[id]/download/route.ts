// Streams one export as CSV, or as a styled Excel workbook with ?format=xlsx (C-56, C-57, C-154). Signed in + launch controls (requireCustomerApi), then the
// export service checks that this person created the export in a workspace they still belong to,
// the switch, the download window and the concurrency limit. The response is built batch by batch
// and never stored; values and CSV content are never logged.
import { json } from "@/lib/http";
import { exportDepsFor } from "@/lib/exports/env";
import { startDownload } from "@/lib/b2b/exports";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // A download started from another site is refused (it would only use up a download slot).
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return json({ error: "Forbidden" }, 403);
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const { id } = await params;
  try {
    const format = new URL(request.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
    const r = await startDownload(await exportDepsFor(c.core), c.actor, id, format);
    if (!r.ok) return json({ error: r.message, code: r.code }, r.status);
    return new Response(r.stream, {
      headers: {
        "content-type": r.contentType,
        "content-disposition": `attachment; filename="${r.filename}"`,
        "cache-control": "no-store, private",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (e) {
    console.error("export download failed", {
      exportId: id,
      error: String((e as Error)?.message ?? e).slice(0, 120),
    });
    return json({ error: "The download couldn't start. Try again." }, 500);
  }
}
