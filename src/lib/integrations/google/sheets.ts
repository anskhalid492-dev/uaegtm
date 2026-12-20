// The few Google Sheets API calls an export needs (C-91), server side only, with an access token held
// in memory. Values are written with valueInputOption RAW into fixed ranges, so nothing a cell holds
// is ever run as a formula and a retried write lands in exactly the same cells. Errors keep only
// Google's status and a short reason, never a response body.

import type { GoogleFetch } from "./oauth";

export const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
/** Google's limit is 10 million cells per spreadsheet; stay clearly below it. */
export const MAX_CELLS = 9_000_000;

export type SheetsError = { ok: false; code: "reconnect" | "missing" | "forbidden" | "retry" | "full" | "invalid"; detail: string };
export type SheetInfo = { sheetId: number; title: string; rowCount: number; columnCount: number };
export type SpreadsheetInfo = { id: string; title: string; sheets: SheetInfo[]; cells: number };

const enc = encodeURIComponent;
export const a1Sheet = (title: string) => `'${title.replace(/'/g, "''")}'`;
export function colLetter(n: number) {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}

export class SheetsClient {
  constructor(
    private token: string,
    private fetcher: GoogleFetch,
  ) {}

  private async call<T>(url: string, init: RequestInit): Promise<{ ok: true; body: T } | SheetsError> {
    let res: Response;
    try {
      res = await this.fetcher(url, { ...init, headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json", ...(init.headers ?? {}) }, redirect: "error", signal: AbortSignal.timeout(20_000) });
    } catch {
      return { ok: false, code: "retry", detail: "google_unreachable" };
    }
    if (res.ok) return { ok: true, body: (res.status === 204 ? {} : await res.json()) as T };
    let reason = "";
    try {
      const e = ((await res.json()) as { error?: { status?: unknown; message?: unknown } }).error;
      reason = typeof e?.status === "string" ? e.status : "";
      // Google says "exceeds grid limits" / "above the limit of 10000000 cells" for a full spreadsheet.
      if (res.status === 400 && typeof e?.message === "string" && /10000000|cell limit|exceeds grid/i.test(e.message)) return { ok: false, code: "full", detail: "cell_limit" };
    } catch {
      reason = "";
    }
    const detail = `http_${res.status}${/^[A-Z_]{1,40}$/.test(reason) ? `_${reason}` : ""}`;
    if (res.status === 401) return { ok: false, code: "reconnect", detail };
    if (res.status === 404) return { ok: false, code: "missing", detail };
    if (res.status === 403) return { ok: false, code: reason === "RESOURCE_EXHAUSTED" ? "retry" : "forbidden", detail };
    if (res.status === 429 || res.status >= 500) return { ok: false, code: "retry", detail };
    return { ok: false, code: "invalid", detail };
  }

  async info(id: string): Promise<{ ok: true; info: SpreadsheetInfo } | SheetsError> {
    const r = await this.call<{ spreadsheetId: string; properties?: { title?: string }; sheets?: { properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number; columnCount?: number } } }[] }>(
      `${SHEETS_API}/${enc(id)}?fields=${enc("spreadsheetId,properties.title,sheets.properties(sheetId,title,sheetType,gridProperties(rowCount,columnCount))")}`,
      { method: "GET" },
    );
    if (!r.ok) return r;
    const sheets = (r.body.sheets ?? []).map((s) => ({ sheetId: s.properties.sheetId, title: s.properties.title, rowCount: s.properties.gridProperties?.rowCount ?? 0, columnCount: s.properties.gridProperties?.columnCount ?? 0 }));
    return { ok: true, info: { id: r.body.spreadsheetId, title: r.body.properties?.title ?? "", sheets, cells: sheets.reduce((n, s) => n + s.rowCount * s.columnCount, 0) } };
  }

  async create(title: string, sheetTitle: string, rows: number, cols: number): Promise<{ ok: true; id: string; sheetId: number } | SheetsError> {
    const r = await this.call<{ spreadsheetId: string; sheets: { properties: { sheetId: number } }[] }>(SHEETS_API, {
      method: "POST",
      body: JSON.stringify({ properties: { title }, sheets: [{ properties: { title: sheetTitle, gridProperties: { rowCount: rows, columnCount: cols, frozenRowCount: 1 } } }] }),
    });
    return r.ok ? { ok: true, id: r.body.spreadsheetId, sheetId: r.body.sheets[0].properties.sheetId } : r;
  }

  async batchUpdate(id: string, requests: unknown[]): Promise<{ ok: true; replies: unknown[] } | SheetsError> {
    const r = await this.call<{ replies?: unknown[] }>(`${SHEETS_API}/${enc(id)}:batchUpdate`, { method: "POST", body: JSON.stringify({ requests }) });
    return r.ok ? { ok: true, replies: r.body.replies ?? [] } : r;
  }

  async addSheet(id: string, title: string, rows: number, cols: number): Promise<{ ok: true; sheetId: number } | SheetsError> {
    const r = await this.batchUpdate(id, [{ addSheet: { properties: { title, gridProperties: { rowCount: rows, columnCount: cols, frozenRowCount: 1 } } } }]);
    if (!r.ok) return r;
    const reply = r.replies[0] as { addSheet?: { properties?: { sheetId?: number } } } | undefined;
    const sheetId = reply?.addSheet?.properties?.sheetId;
    return typeof sheetId === "number" ? { ok: true, sheetId } : { ok: false, code: "invalid", detail: "no_sheet_id" };
  }

  /** Grows the grid so the fixed range fits (never shrinks it). */
  async ensureSize(id: string, sheet: SheetInfo, rows: number, cols: number) {
    const req: unknown[] = [];
    if (rows > sheet.rowCount) req.push({ appendDimension: { sheetId: sheet.sheetId, dimension: "ROWS", length: rows - sheet.rowCount } });
    if (cols > sheet.columnCount) req.push({ appendDimension: { sheetId: sheet.sheetId, dimension: "COLUMNS", length: cols - sheet.columnCount } });
    return req.length ? this.batchUpdate(id, req) : ({ ok: true, replies: [] } as const);
  }

  async write(id: string, sheetTitle: string, startRow: number, rows: (string | number | null)[][], cols: number): Promise<{ ok: true } | SheetsError> {
    if (!rows.length) return { ok: true };
    const range = `${a1Sheet(sheetTitle)}!A${startRow}:${colLetter(cols)}${startRow + rows.length - 1}`;
    const values = rows.map((r) => r.map((v) => (v === null ? "" : v)));
    const r = await this.call(`${SHEETS_API}/${enc(id)}/values/${enc(range)}?valueInputOption=RAW`, { method: "PUT", body: JSON.stringify({ range, majorDimension: "ROWS", values }) });
    return r.ok ? { ok: true } : r;
  }

  async clear(id: string, sheetTitle: string): Promise<{ ok: true } | SheetsError> {
    const r = await this.call(`${SHEETS_API}/${enc(id)}/values/${enc(a1Sheet(sheetTitle))}:clear`, { method: "POST", body: "{}" });
    return r.ok ? { ok: true } : r;
  }

  /** The last row that holds any value in the first `cols` columns (0 when the sheet is empty). */
  async lastRow(id: string, sheetTitle: string, cols: number): Promise<{ ok: true; row: number } | SheetsError> {
    const r = await this.call<{ values?: unknown[][] }>(`${SHEETS_API}/${enc(id)}/values/${enc(`${a1Sheet(sheetTitle)}!A:${colLetter(cols)}`)}?majorDimension=ROWS&fields=values`, { method: "GET" });
    if (!r.ok) return r;
    const v = r.body.values ?? [];
    let last = v.length;
    while (last > 0 && !(v[last - 1] ?? []).some((c) => c !== "" && c !== null)) last--;
    return { ok: true, row: last };
  }

  /** Bold, frozen header and column widths that fit the text. Cosmetic: failures are ignored. */
  async formatHeader(id: string, sheetId: number, headerRow: number, cols: number) {
    await this.batchUpdate(id, [
      { repeatCell: { range: { sheetId, startRowIndex: headerRow - 1, endRowIndex: headerRow, startColumnIndex: 0, endColumnIndex: cols }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: "userEnteredFormat.textFormat.bold" } },
      ...(headerRow === 1 ? [{ updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } }] : []),
      { autoResizeDimensions: { dimensions: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: cols } } },
    ]);
  }
}
