// The provider call (C-80): one configurable HTTP adapter, built from the admin's settings and the
// provider's documentation. It never treats an error or an unexpected response as a result:
// - HTTP 401/403 → auth_error, 429 → rate_limited, 5xx/other → provider_error, no answer in time →
//   timeout, a body without the documented status field → bad_response. None of these is stored.
// - A status value the admin didn't map becomes "unknown" (never "valid").
// Server only. The key is passed in already decrypted and never logged or returned.
import type { EvError, EvMapping, EvMethod, EvAuth, EvStatus } from "./types";
import { EV_STATUSES } from "./types";

export type Fetcher = (input: string, init: RequestInit) => Promise<Response>;
export type ProviderConfig = { endpoint: string; method: EvMethod; auth: EvAuth; authName: string; authTemplate: string; mapping: EvMapping; timeoutMs: number };
export type ProviderAnswer = { ok: true; status: EvStatus; category: string | null; cost: number | null; httpStatus: number } | { ok: false; error: EvError; httpStatus: number | null };

const MAX_BODY = 64 * 1024;
const NAME = /^[A-Za-z0-9_.-]{1,60}$/;
const PATH = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+){0,5}$/;

/** https only, a real host name (no IP literals, no localhost), no credentials in the URL. */
export function endpointProblem(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "Enter the full API address, starting with https://.";
  }
  if (u.protocol !== "https:") return "The API address must start with https://.";
  if (u.username || u.password) return "Don't put credentials in the address; use the API key field.";
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":")) return "Use the provider's public host name, not an IP address or a local host.";
  if (url.length > 300) return "That address is too long.";
  return null;
}
export const nameOk = (s: string) => NAME.test(s);
export const pathOk = (s: string) => PATH.test(s);

export function pick(o: unknown, path: string): unknown {
  let cur: unknown = o;
  for (const k of path.split(".")) {
    if (typeof cur !== "object" || cur === null || Array.isArray(cur)) return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

/** Maps a parsed provider response to UAEGTM's status, or says it's unusable. Pure. */
export function normalize(body: unknown, m: EvMapping): { status: EvStatus; category: string | null; cost: number | null } | null {
  const raw = pick(body, m.statusPath);
  if (typeof raw !== "string" && typeof raw !== "boolean" && typeof raw !== "number") return null;
  const value = String(raw).trim().toLowerCase();
  let status: EvStatus = m.values.find((v) => v.provider.trim().toLowerCase() === value)?.status ?? "unknown";
  if (!EV_STATUSES.includes(status)) status = "unknown";
  if (m.disposablePath && pick(body, m.disposablePath) === true) status = "disposable";
  const cat = m.categoryPath ? pick(body, m.categoryPath) : undefined;
  const cost = m.costPath ? pick(body, m.costPath) : undefined;
  return {
    status,
    category: typeof cat === "string" || typeof cat === "number" ? String(cat).replace(/[^\w .:-]/g, "").slice(0, 60) || null : null,
    cost: typeof cost === "number" && Number.isFinite(cost) && cost >= 0 && cost < 1e6 ? cost : null,
  };
}

/** Builds the request. The key goes only where the admin said (a header or a query parameter). */
export function buildRequest(cfg: ProviderConfig, apiKey: string, email: string): { url: string; init: RequestInit } {
  const url = new URL(cfg.endpoint);
  const headers: Record<string, string> = { accept: "application/json" };
  if (cfg.auth === "header") headers[cfg.authName] = (cfg.authTemplate || "{key}").replace("{key}", apiKey);
  else url.searchParams.set(cfg.authName, apiKey);
  let body: string | undefined;
  if (cfg.method === "GET") url.searchParams.set(cfg.mapping.emailParam, email);
  else {
    headers["content-type"] = "application/json";
    body = JSON.stringify({ [cfg.mapping.emailParam]: email });
  }
  return { url: url.toString(), init: { method: cfg.method, headers, body, redirect: "error" } };
}

export async function callProvider(cfg: ProviderConfig, apiKey: string, email: string, fetcher: Fetcher = fetch): Promise<ProviderAnswer> {
  const { url, init } = buildRequest(cfg, apiKey, email);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), cfg.timeoutMs);
  let res: Response;
  try {
    res = await fetcher(url, { ...init, signal: ctrl.signal });
  } catch {
    clearTimeout(timer);
    return { ok: false, error: ctrl.signal.aborted ? "timeout" : "provider_error", httpStatus: null };
  }
  try {
    if (res.status === 401 || res.status === 403) return { ok: false, error: "auth_error", httpStatus: res.status };
    if (res.status === 429) return { ok: false, error: "rate_limited", httpStatus: res.status };
    if (!res.ok) return { ok: false, error: "provider_error", httpStatus: res.status };
    const text = await res.text();
    if (text.length > MAX_BODY) return { ok: false, error: "bad_response", httpStatus: res.status };
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return { ok: false, error: "bad_response", httpStatus: res.status };
    }
    const n = normalize(body, cfg.mapping);
    return n ? { ok: true, ...n, httpStatus: res.status } : { ok: false, error: "bad_response", httpStatus: res.status };
  } catch {
    return { ok: false, error: ctrl.signal.aborted ? "timeout" : "provider_error", httpStatus: res.status };
  } finally {
    clearTimeout(timer);
  }
}
