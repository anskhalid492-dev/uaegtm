// Customer-facing Google Sheets actions (C-91). Every one checks, on the server: workspace membership
// and the exports.create permission, the workspace's export policy, restrictions, and the global
// Google Sheets switch. A member only ever uses their OWN connection (C-91 C).

import { confirmExport, exportHeader, type ExportDeps } from "@/lib/b2b/exports";
import { creditFail, type CreditFail } from "@/lib/credits/model";
import type { Db } from "@/lib/db/types";
import { authorize } from "@/lib/workspaces/service";
import type { Actor } from "@/lib/workspaces/model";
import { actionAllowed, getPolicy, policyMessage } from "@/lib/workspaces/policies";
import { restrictionBlock } from "@/lib/workspaces/restrictions";
import { activeConnection, connectionView, disconnect, tokenFor, type ConnectionView } from "./connections";
import { deliveryStatement, parseDestination, preflight, retryDelivery, type SheetsDeps } from "./delivery";
import { sheetsGate } from "./settings";
import { SheetsClient } from "./sheets";

export type SheetsServiceDeps = SheetsDeps & { kv: { get(k: string): Promise<string | null> }; enqueue: (deliveryId: string) => Promise<void> };

async function allowed(core: Db, actor: Actor, ws: string): Promise<CreditFail | null> {
  const a = await authorize(core, actor, ws, "exports.create");
  if (!a.ok) return creditFail(a.status === 404 ? "not_found" : "forbidden", a.error, a.status);
  if (!actionAllowed(await getPolicy(core, ws), a.context.role, "export")) return creditFail("forbidden", policyMessage("export"), 403);
  return null;
}

/** For Settings and the export dialog: is it available, and is this member connected (never a token)? */
export async function sheetsStatus(d: SheetsDeps, actor: Actor, ws: string): Promise<{ ok: true; available: boolean; reason: string | null; connection: ConnectionView } | CreditFail> {
  const a = await authorize(d.core, actor, ws, "workspace.view");
  if (!a.ok) return creditFail("forbidden", a.error, a.status);
  const g = await sheetsGate(d.core, d.env);
  const mayExport = !(await allowed(d.core, actor, ws));
  return { ok: true, available: g.ok && mayExport, reason: g.ok ? (mayExport ? null : policyMessage("export")) : g.message, connection: await connectionView(d.core, ws, actor.userId) };
}

/** Checks before sending the member to Google to connect (the routes call this). */
export async function mayConnect(d: SheetsDeps, actor: Actor, ws: string): Promise<CreditFail | null> {
  const no = await allowed(d.core, actor, ws);
  if (no) return no;
  const r = await restrictionBlock(d.core, ws, "export");
  if (r) return creditFail("workspace_restricted", r, 403);
  const g = await sheetsGate(d.core, d.env);
  return g.ok ? null : creditFail("action_disabled", g.message, 403);
}

export async function disconnectSheets(d: SheetsDeps, actor: Actor, ws: string): Promise<{ ok: true } | CreditFail> {
  // Disconnecting is always allowed for your own connection (even when the feature is switched off).
  const a = await authorize(d.core, actor, ws, "workspace.view");
  if (!a.ok) return creditFail("forbidden", a.error, a.status);
  await disconnect(d.core, d.env, d.client, ws, actor.userId, `customer:${actor.userId}`);
  return { ok: true };
}

/** Confirms an export to Google Sheets: the normal export confirmation, with the destination checked first. */
export async function confirmSheetsExport(d: SheetsServiceDeps, x: ExportDeps, actor: Actor, ws: string, b: Record<string, unknown>) {
  const sel = { kind: b.kind, fields: b.fields, listId: b.listId, refs: b.refs, search: b.search, snapshot: b.snapshot };
  const dest = parseDestination(b.destination, b.kind === "people" || b.kind === "companies" || b.kind === "businesses" ? b.kind : "people");
  if ("ok" in dest) return dest;
  let checked: { connectionId: string; title: string } | null = null;
  const r = await confirmExport(x, actor, ws, sel, b.token, b.idempotencyKey, {
    format: "google_sheets",
    before: async (plan) => {
      const p = await preflight(d, ws, actor.userId, dest, plan.records, exportHeader(plan.kind, plan.fields).length);
      if ("fail" in p) return p.fail;
      checked = { connectionId: p.connection.id, title: p.spreadsheetTitle };
      return null;
    },
    extra: (exportId) => (checked ? [deliveryStatement(d.core, exportId, ws, actor.userId, checked.connectionId, dest, checked.title)] : []),
  });
  if (!r.ok) return r;
  const dl = await d.core.prepare("SELECT id, status FROM export_deliveries WHERE export_id = ?").bind(r.export.id).first<{ id: string; status: string }>();
  if (dl && dl.status === "queued") await d.enqueue(dl.id).catch(() => undefined); // the cron picks it up otherwise
  return r;
}

export async function retrySheetsExport(d: SheetsServiceDeps, actor: Actor, ws: string, exportId: unknown) {
  if (typeof exportId !== "string" || !/^exp_[a-f0-9]{24}$/.test(exportId)) return creditFail("not_found", "Export not found.", 404);
  const no = (await allowed(d.core, actor, ws)) ?? (await restrictionBlock(d.core, ws, "export").then((m) => (m ? creditFail("workspace_restricted", m, 403) : null)));
  if (no) return no;
  const g = await sheetsGate(d.core, d.env);
  if (!g.ok) return creditFail("action_disabled", g.message, 403);
  const r = await retryDelivery(d.core, ws, actor.userId, exportId);
  if (!r.ok) return r;
  await d.enqueue(r.deliveryId).catch(() => undefined);
  return { ok: true as const };
}

/**
 * A spreadsheet the member just picked in Google's picker (stored briefly in KV by the callback, bound
 * to this member and workspace): its title and sheet names, read with the member's own connection.
 */
export async function pickedSpreadsheet(d: SheetsServiceDeps, actor: Actor, ws: string, pickId: unknown) {
  if (typeof pickId !== "string" || !/^pk_[a-f0-9]{32}$/.test(pickId)) return creditFail("invalid", "Choose a spreadsheet again.");
  // Membership and the workspace's export policy are re-checked here too, like every other Sheets call.
  const no = await allowed(d.core, actor, ws);
  if (no) return no;
  const raw = await d.kv.get(`sheets-pick:${pickId}`);
  const p = raw ? (JSON.parse(raw) as { ws: string; user: string; spreadsheetId: string }) : null;
  if (!p || p.ws !== ws || p.user !== actor.userId) return creditFail("invalid", "Choose a spreadsheet again.");
  const conn = await activeConnection(d.core, ws, actor.userId);
  if (!conn) return creditFail("invalid", "Connect Google Sheets first.", 409);
  const t = await tokenFor(d.core, d.env, d.client, conn);
  if (!t.ok) return creditFail("invalid", "Google didn't respond. Try again in a moment.", 503);
  const info = await new SheetsClient(t.token, d.client.fetch).info(p.spreadsheetId);
  if (!info.ok) return creditFail("invalid", info.code === "missing" ? "This Google account can't open that spreadsheet." : "Google didn't respond. Try again in a moment.", 409);
  return { ok: true as const, spreadsheet: { id: info.info.id, title: info.info.title, sheets: info.info.sheets.map((s) => s.title) } };
}
