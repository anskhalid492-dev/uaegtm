// Google Sheets as an export destination (C-91). The export itself is the existing one (preview →
// quote → confirmExport: same limits, permissions, charging and unlocks). This module adds:
//   1. the destination: parsed and checked BEFORE anything is charged (preflight),
//   2. a delivery row committed in the same batch as the export row,
//   3. background delivery on the queue, in fixed ranges, re-checking suppression, restrictions and
//      switches before every chunk; leased so two workers never write the same delivery.
// A failed delivery is never charged again and never refunded automatically (the fields stay
// unlocked): the member can retry, or download the same export as CSV for free within its window.
// Nothing here stores cell values; errors are short codes.

import { creditFail, type CreditFail } from "@/lib/credits/model";
import type { Db, DbStatement } from "@/lib/db/types";
import { nowIso } from "@/lib/db/types";
import { exportHeader, exportRows, type ExportDeps, type ExportKind } from "@/lib/b2b/exports";
import type { RevealField } from "@/lib/b2b/reveals";
import { gate, getAccess } from "@/lib/access/settings";
import { restrictionBlock } from "@/lib/workspaces/restrictions";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { activeConnection, tokenFor, type ConnectionRow } from "./connections";
import type { OAuthClient } from "./oauth";
import { MAX_CELLS, SheetsClient, type SheetsError } from "./sheets";
import { sheetsGate, type SheetsEnv } from "./settings";

export const DELIVERY_CHUNK = 250;
const LEASE_MS = 60_000;
/** One queue invocation writes for at most this long, then hands over to a new message. */
const BUDGET_MS = 20_000;
const MAX_ATTEMPTS = 6;

export type Mode = "new_spreadsheet" | "new_sheet" | "append" | "replace";
export type Destination = { mode: Mode; spreadsheetId: string | null; spreadsheetTitle: string; sheetTitle: string };

/** Short codes the member sees explained (see ERROR_TEXT). */
export const ERROR_TEXT: Record<string, string> = {
  reconnect: "Google access was removed or expired. Reconnect Google Sheets in Settings, then retry.",
  spreadsheet_missing: "The spreadsheet was deleted or moved, or this Google account can't open it.",
  no_access: "This Google account can't edit that spreadsheet.",
  spreadsheet_full: "The spreadsheet is full (Google's cell limit). Export to a new spreadsheet instead.",
  sheet_missing: "The sheet was renamed or deleted in Google Sheets.",
  google_unavailable: "Google Sheets didn't respond after several tries.",
  expired: "This export's 7-day window has ended.",
  workspace_restricted: "Exports are paused for this workspace.",
  exports_off: "Exports are switched off.",
  invalid: "Google Sheets refused the data.",
};

const TITLE = /^[^\u0000-\u001f]{1,100}$/;
const SHEET_ID = /^[A-Za-z0-9_-]{10,100}$/;

/** Validates the destination the member chose (server side; nothing from the browser is trusted). */
export function parseDestination(raw: unknown, kind: ExportKind, now = new Date()): Destination | CreditFail {
  const o = (raw ?? {}) as Record<string, unknown>;
  const mode = o.mode as Mode;
  if (!["new_spreadsheet", "new_sheet", "append", "replace"].includes(mode)) return creditFail("invalid", "Choose where in Google Sheets to export.");
  const date = now.toISOString().slice(0, 10);
  const label = kind === "businesses" ? "Local businesses" : kind === "people" ? "People" : "Companies";
  const clean = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);
  const spreadsheetTitle = clean(o.spreadsheetTitle, `UAEGTM ${label} ${date}`);
  const sheetTitle = clean(o.sheetTitle, mode === "new_spreadsheet" || mode === "new_sheet" ? `${label} ${date}` : "");
  if (!TITLE.test(spreadsheetTitle) || (sheetTitle && !TITLE.test(sheetTitle))) return creditFail("invalid", "Names can be at most 100 characters.");
  if (mode === "new_spreadsheet") return { mode, spreadsheetId: null, spreadsheetTitle, sheetTitle };
  if (typeof o.spreadsheetId !== "string" || !SHEET_ID.test(o.spreadsheetId)) return creditFail("invalid", "Choose a spreadsheet first.");
  if (!sheetTitle) return creditFail("invalid", "Choose a sheet.");
  // Replacing deletes what's on the sheet: only with an explicit confirmation (never silently).
  if (mode === "replace" && o.confirmReplace !== true) return creditFail("invalid", "Confirm that the sheet's current contents will be replaced.");
  return { mode, spreadsheetId: o.spreadsheetId, spreadsheetTitle, sheetTitle };
}

export type SheetsDeps = { core: Db; env: PrivacyKeyEnv & SheetsEnv; client: OAuthClient };

const sheetsFail = (e: SheetsError): CreditFail =>
  e.code === "reconnect"
    ? creditFail("invalid", ERROR_TEXT.reconnect, 409)
    : e.code === "missing"
      ? creditFail("invalid", ERROR_TEXT.spreadsheet_missing, 409)
      : e.code === "forbidden"
        ? creditFail("invalid", ERROR_TEXT.no_access, 409)
        : e.code === "full"
          ? creditFail("invalid", ERROR_TEXT.spreadsheet_full, 409)
          : creditFail("invalid", "Google Sheets didn't respond. Nothing was charged. Try again in a moment.", 503);

/**
 * Runs before anything is charged: the switch, this member's own connection, and that the chosen
 * spreadsheet and sheet can take the rows. Returns null when it's fine to confirm.
 */
export async function preflight(d: SheetsDeps, ws: string, userId: string, dest: Destination, rows: number, cols: number): Promise<{ fail: CreditFail } | { connection: ConnectionRow; spreadsheetTitle: string }> {
  const g = await sheetsGate(d.core, d.env);
  if (!g.ok) return { fail: creditFail("action_disabled", g.message, 403) };
  const conn = await activeConnection(d.core, ws, userId);
  if (!conn) return { fail: creditFail("invalid", "Connect Google Sheets in Settings → Integrations first.", 409) };
  const t = await tokenFor(d.core, d.env, d.client, conn);
  if (!t.ok) return { fail: t.code === "reconnect" ? creditFail("invalid", ERROR_TEXT.reconnect, 409) : creditFail("invalid", "Google didn't respond. Nothing was charged. Try again in a moment.", 503) };
  const need = (rows + 1) * cols;
  if (dest.mode === "new_spreadsheet") {
    if (need > MAX_CELLS) return { fail: creditFail("invalid", ERROR_TEXT.spreadsheet_full) };
    return { connection: conn, spreadsheetTitle: dest.spreadsheetTitle };
  }
  const s = new SheetsClient(t.token, d.client.fetch);
  const info = await s.info(dest.spreadsheetId!);
  if (!info.ok) return { fail: sheetsFail(info) };
  const sheet = info.info.sheets.find((x) => x.title === dest.sheetTitle);
  if (dest.mode === "new_sheet" && sheet) return { fail: creditFail("invalid", "A sheet with that name already exists. Choose another name, or add to that sheet instead.") };
  if (dest.mode !== "new_sheet" && !sheet) return { fail: creditFail("invalid", ERROR_TEXT.sheet_missing) };
  // Room left in the spreadsheet (an append also keeps what's already there).
  const after = info.info.cells - (dest.mode === "replace" && sheet ? sheet.rowCount * sheet.columnCount : 0) + need;
  if (after > MAX_CELLS) return { fail: creditFail("invalid", ERROR_TEXT.spreadsheet_full) };
  return { connection: conn, spreadsheetTitle: info.info.title };
}

/** The delivery row, committed together with the export row (idempotent on the export id). */
export function deliveryStatement(core: Db, exportId: string, ws: string, userId: string, connectionId: string, dest: Destination, spreadsheetTitle: string): DbStatement {
  const at = nowIso();
  return core
    .prepare(
      `INSERT INTO export_deliveries (id, export_id, workspace_id, user_id, connection_id, mode, spreadsheet_id, spreadsheet_title, sheet_title, status, created_at, updated_at, next_attempt_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?) ON CONFLICT (export_id) DO NOTHING`,
    )
    .bind(`dlv_${crypto.randomUUID().replace(/-/g, "")}`, exportId, ws, userId, connectionId, dest.mode, dest.spreadsheetId, spreadsheetTitle, dest.sheetTitle, at, at, at);
}

type DeliveryRow = {
  id: string;
  export_id: string;
  workspace_id: string;
  user_id: string;
  connection_id: string;
  mode: Mode;
  spreadsheet_id: string | null;
  spreadsheet_title: string;
  sheet_title: string;
  sheet_id: number | null;
  start_row: number | null;
  header: number;
  next_index: number;
  next_row: number | null;
  rows_written: number;
  rows_left_out: number;
  status: string;
  attempts: number;
};

export type DeliverDeps = SheetsDeps & { exports: ExportDeps; appEnv?: string; now?: () => Date };
export type DeliverResult = { status: "delivered" | "failed" | "busy" | "continue" | "paused" | "retry"; delaySeconds?: number; error?: string };

/**
 * Advances one delivery as far as the time budget allows. Safe to call again at any point: every
 * write goes to a fixed range recorded before it is made, so repeating a step rewrites the same cells.
 */
export async function deliver(d: DeliverDeps, deliveryId: string): Promise<DeliverResult> {
  const now = () => d.now?.() ?? new Date();
  const started = Date.now();
  const lease = await d.core
    .prepare(
      `UPDATE export_deliveries SET status = 'writing', lease_until = ?, attempts = attempts + 1, updated_at = ?
       WHERE id = ? AND status IN ('queued','writing') AND (lease_until IS NULL OR lease_until <= ?) RETURNING *`,
    )
    .bind(new Date(now().getTime() + LEASE_MS).toISOString(), now().toISOString(), deliveryId, now().toISOString())
    .first<DeliveryRow>();
  if (!lease) return { status: "busy" };
  let row = lease;
  const save = (cols: Partial<Record<keyof DeliveryRow | "last_error" | "delivered_at" | "next_attempt_at" | "lease_until", string | number | null>>) => {
    const keys = Object.keys(cols);
    return d.core
      .prepare(`UPDATE export_deliveries SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = ?`)
      .bind(...keys.map((k) => cols[k as keyof typeof cols] ?? null), now().toISOString(), row.id)
      .run();
  };
  const fail = async (code: string): Promise<DeliverResult> => {
    await save({ status: "failed", last_error: code, lease_until: null, next_attempt_at: null });
    return { status: "failed", error: code };
  };
  const later = async (code: string): Promise<DeliverResult> => {
    if (row.attempts >= MAX_ATTEMPTS) return fail("google_unavailable");
    const delay = Math.min(1800, 30 * 2 ** (row.attempts - 1));
    await save({ status: "queued", last_error: code, lease_until: null, next_attempt_at: new Date(now().getTime() + delay * 1000).toISOString() });
    return { status: "retry", delaySeconds: delay };
  };
  const onSheetsError = (e: SheetsError) =>
    e.code === "retry" ? later(e.detail) : fail(e.code === "reconnect" ? "reconnect" : e.code === "missing" ? "spreadsheet_missing" : e.code === "forbidden" ? "no_access" : e.code === "full" ? "spreadsheet_full" : "invalid");

  // Switched off meanwhile: pause (not a failure); the cron picks it up when it's back on.
  const g = await sheetsGate(d.core, d.env);
  if (!g.ok) {
    await save({ status: "queued", lease_until: null, next_attempt_at: new Date(now().getTime() + 900_000).toISOString(), attempts: row.attempts - 1 });
    return { status: "paused" };
  }
  const exp = await d.core.prepare("SELECT kind, fields, record_ids, valid_until FROM exports WHERE id = ?").bind(row.export_id).first<{ kind: ExportKind; fields: string; record_ids: string | null; valid_until: string }>();
  if (!exp?.record_ids || now().toISOString() >= exp.valid_until) return fail("expired");
  const conn = await d.core.prepare("SELECT * FROM google_connections WHERE id = ?").bind(row.connection_id).first<ConnectionRow>();
  if (!conn || conn.status !== "active") return fail("reconnect");
  const t = await tokenFor(d.core, d.env, d.client, conn);
  if (!t.ok) return t.code === "reconnect" ? fail("reconnect") : later(t.detail);
  const s = new SheetsClient(t.token, d.client.fetch);

  const ids = JSON.parse(exp.record_ids) as string[];
  const fields = (JSON.parse(exp.fields) as RevealField[]);
  const header = exportHeader(exp.kind, fields);
  const cols = header.length;

  // 1. Where the rows go. Recorded before the first value is written, so a retry never moves them.
  if (row.start_row === null) {
    let spreadsheetId = row.spreadsheet_id;
    let sheetId: number | null = null;
    let start = 1;
    let withHeader = 1;
    if (row.mode === "new_spreadsheet") {
      const c = await s.create(row.spreadsheet_title, row.sheet_title, ids.length + 1, cols);
      if (!c.ok) return onSheetsError(c);
      spreadsheetId = c.id;
      sheetId = c.sheetId;
    } else {
      const info = await s.info(spreadsheetId!);
      if (!info.ok) return onSheetsError(info);
      const existing = info.info.sheets.find((x) => x.title === row.sheet_title);
      if (row.mode === "new_sheet") {
        // A retry after the sheet was added (but before this was recorded) finds it already there.
        if (existing) sheetId = existing.sheetId;
        else {
          const a = await s.addSheet(spreadsheetId!, row.sheet_title, ids.length + 1, cols);
          if (!a.ok) return onSheetsError(a);
          sheetId = a.sheetId;
        }
      } else {
        if (!existing) return fail("sheet_missing");
        sheetId = existing.sheetId;
        if (row.mode === "replace") {
          // Confirmed by the member when they chose "replace" (parseDestination).
          const c = await s.clear(spreadsheetId!, row.sheet_title);
          if (!c.ok) return onSheetsError(c);
        } else {
          const last = await s.lastRow(spreadsheetId!, row.sheet_title, cols);
          if (!last.ok) return onSheetsError(last);
          start = last.row + 1;
          withHeader = last.row === 0 ? 1 : 0;
        }
      }
    }
    await save({ spreadsheet_id: spreadsheetId, sheet_id: sheetId, start_row: start, header: withHeader, next_row: start });
    row = { ...row, spreadsheet_id: spreadsheetId, sheet_id: sheetId, start_row: start, header: withHeader, next_row: start };
  }
  const sid = row.spreadsheet_id!;

  // 2. Room for every row (only grows the grid), then the header.
  const info = await s.info(sid);
  if (!info.ok) return onSheetsError(info);
  const sheet = info.info.sheets.find((x) => x.sheetId === row.sheet_id);
  if (!sheet) return fail("sheet_missing");
  const grow = await s.ensureSize(sid, sheet, row.start_row! + row.header + ids.length, cols);
  if (!grow.ok) return onSheetsError(grow);
  if (row.header && row.next_row === row.start_row) {
    const w = await s.write(sid, row.sheet_title, row.start_row!, [header], cols);
    if (!w.ok) return onSheetsError(w);
    await save({ next_row: row.start_row! + 1 });
    row.next_row = row.start_row! + 1;
  }

  // 3. The rows, chunk by chunk. Every chunk re-checks what may be exported right now.
  const em = await d.core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>();
  const emirates = new Map(em.results.map((e) => [e.code, e.name_en]));
  while (row.next_index < ids.length) {
    if (Date.now() - started > BUDGET_MS) {
      await save({ lease_until: null, status: "queued", next_attempt_at: now().toISOString(), attempts: row.attempts - 1 });
      return { status: "continue" };
    }
    if (!gate("exports", await getAccess(d.core), d.appEnv).ok) return fail("exports_off");
    if (await restrictionBlock(d.core, row.workspace_id, "export")) return fail("workspace_restricted");
    const batch = ids.slice(row.next_index, row.next_index + DELIVERY_CHUNK);
    const r = await exportRows(d.exports, row.workspace_id, exp.kind, batch, fields, emirates);
    const w = await s.write(sid, row.sheet_title, row.next_row!, r.rows, cols);
    if (!w.ok) return onSheetsError(w);
    row = { ...row, next_index: row.next_index + batch.length, next_row: row.next_row! + r.rows.length, rows_written: row.rows_written + r.rows.length, rows_left_out: row.rows_left_out + r.left };
    await save({ next_index: row.next_index, next_row: row.next_row, rows_written: row.rows_written, rows_left_out: row.rows_left_out, lease_until: new Date(now().getTime() + LEASE_MS).toISOString() });
  }

  // 4. Done. Formatting is cosmetic: its failure never fails the delivery.
  if (row.header) await s.formatHeader(sid, row.sheet_id!, row.start_row!, cols).catch(() => undefined);
  const at = now().toISOString();
  await d.core.batch([
    d.core.prepare("UPDATE export_deliveries SET status = 'delivered', delivered_at = ?, last_error = NULL, lease_until = NULL, next_attempt_at = NULL, updated_at = ? WHERE id = ?").bind(at, at, row.id),
    d.core.prepare("UPDATE exports SET status = 'downloaded' WHERE id = ? AND status = 'confirmed'").bind(row.export_id),
  ]);
  return { status: "delivered" };
}

/** Deliveries due again (retries, continuations, paused ones, and any whose worker stopped). */
export async function dueDeliveries(core: Db, now = new Date(), limit = 50): Promise<string[]> {
  const at = now.toISOString();
  const { results } = await core
    .prepare("SELECT id FROM export_deliveries WHERE status IN ('queued','writing') AND (next_attempt_at IS NULL OR next_attempt_at <= ?) AND (lease_until IS NULL OR lease_until <= ?) ORDER BY next_attempt_at LIMIT ?")
    .bind(at, at, limit)
    .all<{ id: string }>();
  return results.map((r) => r.id);
}

/**
 * The member retries a failed delivery: same export, same records, no new charge. It continues where
 * it stopped (fixed ranges), using the member's current connection.
 */
export async function retryDelivery(core: Db, ws: string, userId: string, exportId: string): Promise<{ ok: true; deliveryId: string } | CreditFail> {
  const d = await core.prepare("SELECT id, status, user_id FROM export_deliveries WHERE export_id = ? AND workspace_id = ?").bind(exportId, ws).first<{ id: string; status: string; user_id: string }>();
  if (!d || d.user_id !== userId) return creditFail("not_found", "Export not found.", 404);
  if (d.status !== "failed") return creditFail("invalid", "This export isn't waiting for a retry.");
  const conn = await activeConnection(core, ws, userId);
  if (!conn) return creditFail("invalid", "Connect Google Sheets in Settings → Integrations first.", 409);
  const at = nowIso();
  await core.prepare("UPDATE export_deliveries SET status = 'queued', attempts = 0, last_error = NULL, lease_until = NULL, next_attempt_at = ?, connection_id = ?, updated_at = ? WHERE id = ? AND status = 'failed'").bind(at, conn.id, at, d.id).run();
  return { ok: true, deliveryId: d.id };
}
