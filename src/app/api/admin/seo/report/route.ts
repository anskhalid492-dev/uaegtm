// Admin → SEO → Reports: CSV downloads (C-142). Admin only; each file names its data kind in a first column.
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { checkInfo, contentReport, issues, latestFacts, linkReport } from "@/lib/seo/insights";
import { allPages } from "@/lib/seo/pages";
import { listRedirects, redirectProblems } from "@/lib/seo/redirects";
import { csv } from "@/lib/seo/report";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const type = new URL(request.url).searchParams.get("type") ?? "issues";
  const core = await getCoreDb();
  let rows: (string | number | null)[][];
  if (type === "issues") {
    rows = [["Data", "URL", "Issue", "Severity", "Detail", "Why it matters", "Recommended fix", "Status", "First detected", "Last detected"], ...(await issues(core)).map((i) => { const c = checkInfo(i.code); return ["Detected by audit", i.path, c.label, i.severity, i.detail, c.why, c.fix, i.status, i.firstSeen, i.lastSeen]; })];
  } else if (type === "pages") {
    const f = await latestFacts(core);
    rows = [["Data", "URL", "Page type", "HTTP status", "Title", "Meta description", "Robots", "Canonical", "H1 count", "Words"], ...(await allPages(core)).map((p) => { const x = f?.pages.get(p.path); return x ? ["Measured by audit", p.path, p.kind, x.status, x.titles[0] ?? "", x.description ?? "", x.robots || "index, follow", x.canonical[0] ?? "", x.h1.length, x.words] : ["Not audited yet", p.path, p.kind, null, null, null, null, null, null, null]; })];
  } else if (type === "links") {
    const r = await linkReport(core, await allPages(core));
    rows = [["Data", "URL", "Page type", "Links out (content)", "Links in (content)", "Linked from", "Broken links"], ...(r?.rows ?? []).map((x) => ["Measured by audit", x.path, x.kind, x.outgoing, x.incoming, x.from.join(" "), x.broken.join(" ")])];
  } else if (type === "redirects") {
    const list = await listRedirects(core);
    const probs = redirectProblems(list);
    rows = [["Data", "From", "To", "Code", "Enabled", "Hits", "Problem"], ...list.map((r) => ["Configuration", r.source, r.destination, r.code, r.enabled ? "yes" : "no", r.hits, probs.find((p) => p.source === r.source)?.kind ?? ""])];
  } else if (type === "content") {
    rows = [["Data", "URL", "Title", "Focus keyword", "Words", "Internal links", "Sources", "Images without alt", "Checks to fix", "Recommendations"], ...(await contentReport(core)).map((x) => ["Recommendation", x.path, x.title, x.focus, x.words, x.internal, x.external, x.imagesNoAlt, x.fails.join("; "), x.ideas.join(" ")])];
  } else return new Response("Unknown report.", { status: 400 });
  const name = `uaegtm-seo-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
