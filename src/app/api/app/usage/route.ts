// Team usage CSV (founder brief and decision, 2026-12-24): owners and admins (usage.export). Signed in + launch
// controls (requireCustomerApi), then authorize() on the workspace. Rows come from the credit ledger through
// usage-report.ts; no contact values, and the file is built on the fly and never stored or logged.
import { csvLine, UTF8_BOM } from "@/lib/exports/csv";
import { json } from "@/lib/http";
import { periodOf, usageActivity, type UsageFilter } from "@/lib/credits/usage-report";
import { ROLE_LABELS, type Role } from "@/lib/workspaces/model";
import { requireCustomerApi } from "@/lib/workspaces/server";
import { authorize } from "@/lib/workspaces/service";

export const dynamic = "force-dynamic";
const id = (v: string | null) => (v && /^[A-Za-z0-9_.:-]{1,128}$/.test(v) ? v : null);
const MAX_ROWS = 20_000;

export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Forbidden" }, 403);
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const u = new URL(request.url);
  const ws = id(u.searchParams.get("workspaceId"));
  if (!ws) return json({ error: "Invalid request." }, 400);
  const a = await authorize(c.core, c.actor, ws, "usage.export");
  if (!a.ok) return json({ error: a.error }, a.status);
  const p = periodOf(u.searchParams.get("from"), u.searchParams.get("to"));
  const role = u.searchParams.get("role");
  const f: UsageFilter = { from: p.from, to: p.to, userId: id(u.searchParams.get("member")), role: role && role in ROLE_LABELS ? role : null, action: id(u.searchParams.get("action")) };
  const roles = new Map((await c.core.prepare("SELECT m.user_id, m.role, u.email FROM workspace_members m JOIN \"user\" u ON u.id = m.user_id WHERE m.workspace_id = ?").bind(ws).all<{ user_id: string; role: Role; email: string }>()).results.map((r) => [r.user_id, r]));
  const emails = new Map<string, string>();
  let out = UTF8_BOM + csvLine(["Member", "Member email", "Role", "Action", "Credits charged", "Credits refunded", "Status", "Timestamp (UTC)", "Transaction reference"]);
  let before: number | null = null;
  let n = 0;
  do {
    const page = await usageActivity(c.core, ws, f, { before, limit: 500 });
    const missing = [...new Set(page.rows.map((r) => r.userId).filter((x): x is string => !!x && !roles.has(x) && !emails.has(x)))];
    if (missing.length) for (const r of (await c.core.prepare(`SELECT id, email FROM "user" WHERE id IN (${missing.map(() => "?").join(",")})`).bind(...missing).all<{ id: string; email: string }>()).results) emails.set(r.id, r.email);
    for (const r of page.rows) {
      const m = r.userId ? roles.get(r.userId) : undefined;
      out += csvLine([r.member ?? "Former member", m?.email ?? (r.userId ? emails.get(r.userId) : null) ?? "", m ? ROLE_LABELS[m.role] : "Former member", r.actionName ?? r.action ?? "", r.credits > 0 ? r.credits : 0, r.credits < 0 ? -r.credits : 0, r.status, r.createdAt, r.reference]);
      n++;
    }
    before = page.nextBefore;
  } while (before && n < MAX_ROWS);
  return new Response(out, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="uaegtm-usage-${p.fromDate}-to-${p.toDate}.csv"`,
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
    },
  });
}
