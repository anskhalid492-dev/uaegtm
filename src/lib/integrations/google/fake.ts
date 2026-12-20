// An in-memory stand-in for Google's token and Sheets endpoints, used ONLY by local end-to-end tests
// (client.ts switches to it only when e2eLocal() is true, which can't happen in a deployment). It
// answers like Google for the calls this integration makes, so the whole flow can be tested without
// real credentials, real accounts or network access. Synthetic data only.

import type { GoogleFetch } from "./oauth";

type Sheet = { sheetId: number; title: string; rowCount: number; columnCount: number; cells: Map<string, unknown> };
type Book = { id: string; title: string; sheets: Sheet[] };
// On globalThis, not module scope: the app routes and the queue consumer are bundled separately but
// run in the same local isolate, so both must see the same fake Google.
const g = globalThis as unknown as { __uaegtmFakeGoogle?: { books: Map<string, Book>; seq: number; failNext: number } };
const state = (g.__uaegtmFakeGoogle ??= { books: new Map(), seq: 0, failNext: 0 });
const books: Map<string, Book> = state.books;
/** Test switch, set through the fake consent route's setup hook. */
const flags = state;

const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "");
const idToken = (sub: string, email: string) => `${b64({ alg: "none" })}.${b64({ sub, email, email_verified: true })}.`;

export function fakeSetFailures(n: number) {
  flags.failNext = n;
}
export function fakeBooks() {
  return [...books.values()].map((b) => ({ id: b.id, title: b.title, sheets: b.sheets.map((s) => ({ title: s.title, rows: rowsOf(s) })) }));
}
/** A spreadsheet that "already exists" in the member's Drive, for the picker and append tests. */
export function fakeExisting(title: string, rows: string[][]) {
  const id = `fake-existing-${++state.seq}`;
  const sh: Sheet = { sheetId: 0, title: "Sheet1", rowCount: 1000, columnCount: 26, cells: new Map() };
  rows.forEach((r, i) => r.forEach((v, j) => sh.cells.set(`${i + 1}:${j + 1}`, v)));
  books.set(id, { id, title, sheets: [sh] });
  return id;
}
function rowsOf(s: Sheet): unknown[][] {
  let maxR = 0;
  let maxC = 0;
  for (const k of s.cells.keys()) {
    const [r, c] = k.split(":").map(Number);
    maxR = Math.max(maxR, r);
    maxC = Math.max(maxC, c);
  }
  return Array.from({ length: maxR }, (_, i) => Array.from({ length: maxC }, (_, j) => s.cells.get(`${i + 1}:${j + 1}`) ?? ""));
}
const colNum = (l: string) => [...l].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
function parseRange(a1: string) {
  const m = /^'((?:[^']|'')+)'(?:!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?)?$/.exec(a1);
  if (!m) return null;
  return { sheet: m[1].replace(/''/g, "'"), c1: m[2] ? colNum(m[2]) : 1, r1: m[3] ? Number(m[3]) : 1, c2: m[4] ? colNum(m[4]) : 0, r2: m[5] ? Number(m[5]) : 0 };
}

export function fakeGoogleFetch(): GoogleFetch {
  return async (url, init) => {
    const u = new URL(url);
    const body = typeof init.body === "string" ? init.body : "";
    if (u.host === "oauth2.googleapis.com" && u.pathname === "/token") {
      const p = new URLSearchParams(body);
      if (p.get("grant_type") === "refresh_token") return p.get("refresh_token")?.startsWith("fake-refresh-") ? json({ access_token: "fake-access", expires_in: 3600 }) : json({ error: "invalid_grant" }, 400);
      const code = p.get("code") ?? "";
      if (code.startsWith("fake-pick-")) return json({ access_token: "fake-pick-access", scope: "https://www.googleapis.com/auth/drive.file" });
      if (!code.startsWith("fake-code-")) return json({ error: "invalid_grant" }, 400);
      return json({ access_token: "fake-access", refresh_token: `fake-refresh-${code.slice(10)}`, scope: "https://www.googleapis.com/auth/drive.file openid https://www.googleapis.com/auth/userinfo.email", id_token: idToken("fake-sub-1", "e2e.sheets@example.com") });
    }
    if (u.host === "oauth2.googleapis.com" && u.pathname === "/revoke") return new Response(null, { status: 200 });
    if (u.host !== "sheets.googleapis.com") return new Response("fake google: unknown host", { status: 404 });
    if (flags.failNext > 0) {
      flags.failNext--;
      return json({ error: { status: "UNAVAILABLE" } }, 503);
    }
    const path = decodeURIComponent(u.pathname.replace(/^\/v4\/spreadsheets\/?/, ""));
    const method = init.method ?? "GET";
    if (!path && method === "POST") {
      const b = JSON.parse(body) as { properties: { title: string }; sheets: { properties: { title: string; gridProperties: { rowCount: number; columnCount: number } } }[] };
      const id = `fake-sheet-${++state.seq}`;
      const sp = b.sheets[0].properties;
      books.set(id, { id, title: b.properties.title, sheets: [{ sheetId: 0, title: sp.title, rowCount: sp.gridProperties.rowCount, columnCount: sp.gridProperties.columnCount, cells: new Map() }] });
      return json({ spreadsheetId: id, sheets: [{ properties: { sheetId: 0 } }] });
    }
    const [idPart, rest] = path.split("/values/");
    const [id, op] = idPart.split(":");
    const book = books.get(id);
    if (!book) return json({ error: { status: "NOT_FOUND" } }, 404);
    if (!rest && !op && method === "GET")
      return json({ spreadsheetId: id, properties: { title: book.title }, sheets: book.sheets.map((s) => ({ properties: { sheetId: s.sheetId, title: s.title, gridProperties: { rowCount: s.rowCount, columnCount: s.columnCount } } })) });
    if (op === "batchUpdate") {
      const replies: unknown[] = [];
      for (const r of (JSON.parse(body) as { requests: Record<string, Record<string, unknown>>[] }).requests) {
        if (r.addSheet) {
          const p = r.addSheet.properties as { title: string; gridProperties: { rowCount: number; columnCount: number } };
          if (book.sheets.some((s) => s.title === p.title)) return json({ error: { status: "INVALID_ARGUMENT" } }, 400);
          const sheetId = book.sheets.length + 100;
          book.sheets.push({ sheetId, title: p.title, rowCount: p.gridProperties.rowCount, columnCount: p.gridProperties.columnCount, cells: new Map() });
          replies.push({ addSheet: { properties: { sheetId } } });
        } else if (r.appendDimension) {
          const a = r.appendDimension as { sheetId: number; dimension: string; length: number };
          const s = book.sheets.find((x) => x.sheetId === a.sheetId);
          if (s) {
            if (a.dimension === "ROWS") s.rowCount += a.length;
            else s.columnCount += a.length;
          }
          replies.push({});
        } else replies.push({});
      }
      return json({ replies });
    }
    const range = rest ? parseRange(rest.split(":clear")[0]) : null;
    const sheet = range && book.sheets.find((s) => s.title === range.sheet);
    if (!range || !sheet) return json({ error: { status: "INVALID_ARGUMENT" } }, 400);
    if (rest.endsWith(":clear")) {
      sheet.cells.clear();
      return json({});
    }
    if (method === "PUT") {
      const values = (JSON.parse(body) as { values: unknown[][] }).values;
      if (range.r1 + values.length - 1 > sheet.rowCount) return json({ error: { status: "INVALID_ARGUMENT", message: "exceeds grid limits" } }, 400);
      values.forEach((row, i) => row.forEach((v, j) => sheet.cells.set(`${range.r1 + i}:${range.c1 + j}`, v)));
      return json({ updatedRows: values.length });
    }
    return json({ values: rowsOf(sheet) });
  };
}

/** The fake consent page: answers straight back to our callback, as Google would after "Allow". */
export function fakeConsent(origin: string, url: URL): string {
  const state = url.searchParams.get("state") ?? "";
  const back = new URL(url.searchParams.get("redirect_uri") ?? `${origin}/`);
  if (url.searchParams.get("trigger_onepick") === "true") {
    const picked = [...books.keys()].find((k) => k.startsWith("fake-existing-")) ?? "";
    back.search = new URLSearchParams({ state, code: `fake-pick-${crypto.randomUUID()}`, picked_file_ids: picked }).toString();
  } else back.search = new URLSearchParams({ state, code: `fake-code-${crypto.randomUUID()}`, scope: "email openid https://www.googleapis.com/auth/drive.file" }).toString();
  return back.toString();
}
