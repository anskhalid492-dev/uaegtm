// Google OAuth for Sheets exports (C-91): authorization code + PKCE, server side only. Scopes are
// fixed to drive.file (files this app creates or the customer picks), openid and email. Tokens never
// reach the browser or logs; access tokens are never stored; the refresh token is stored encrypted
// (connections.ts). Plain fetch to Google's documented endpoints: the MCP OAuth library is for our
// own server and is not used here.

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
export const DRIVE_FILE = "https://www.googleapis.com/auth/drive.file";
export const SCOPES = [DRIVE_FILE, "openid", "email"] as const;
export const CALLBACK_PATH = "/api/integrations/google-sheets/callback";

/** Talks to Google. Real fetch in deployed environments; a fake in local end-to-end tests only. */
export type GoogleFetch = (url: string, init: RequestInit) => Promise<Response>;

export type OAuthClient = { clientId: string; clientSecret: string; redirectUri: string; fetch: GoogleFetch; /** Local e2e only: a fake consent page. */ authUrl?: string };

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const randomToken = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
export async function pkceChallenge(verifier: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/** Where to send the member to connect: consent every time, so Google returns a refresh token. */
export function connectUrl(c: OAuthClient, state: string, challenge: string, loginHint?: string | null) {
  const u = new URL(c.authUrl ?? GOOGLE_AUTH_URL);
  u.search = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: c.redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    ...(loginHint ? { login_hint: loginHint } : {}),
  }).toString();
  return u.toString();
}

/**
 * Google's redirect-based file picker: the member chooses one spreadsheet, which grants this app
 * drive.file access to that file only. The returned code is exchanged once and its tokens discarded:
 * the member's stored connection then reaches the picked file. Testing first on staging (C-91).
 */
export function pickerUrl(c: OAuthClient, state: string, challenge: string, loginHint: string | null) {
  const u = new URL(c.authUrl ?? GOOGLE_AUTH_URL);
  u.search = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: c.redirectUri,
    response_type: "code",
    scope: DRIVE_FILE,
    prompt: "consent",
    trigger_onepick: "true",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    ...(loginHint ? { login_hint: loginHint } : {}),
  }).toString();
  return u.toString();
}

export type GoogleError = { ok: false; code: "reconnect" | "retry" | "denied" | "invalid"; detail: string };
type TokenSet = { access_token: string; refresh_token?: string; scope?: string; id_token?: string; expires_in?: number };

async function tokenCall(c: OAuthClient, body: Record<string, string>): Promise<{ ok: true; t: TokenSet } | GoogleError> {
  let res: Response;
  try {
    res = await c.fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, ...body }).toString(),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { ok: false, code: "retry", detail: "google_unreachable" };
  }
  if (res.ok) return { ok: true, t: (await res.json()) as TokenSet };
  // Only Google's short error code is kept (never the body, which could echo request data).
  let err = "";
  try {
    err = String(((await res.json()) as { error?: unknown }).error ?? "");
  } catch {
    err = "";
  }
  if (err === "invalid_grant" || err === "unauthorized_client") return { ok: false, code: "reconnect", detail: err };
  if (res.status >= 500 || res.status === 429) return { ok: false, code: "retry", detail: `http_${res.status}` };
  return { ok: false, code: "invalid", detail: /^[a-z_]{1,40}$/.test(err) ? err : `http_${res.status}` };
}

/** The claims we use from Google's id_token. It comes straight from Google's token endpoint over TLS. */
function idClaims(idToken: string | undefined): { sub: string; email: string | null } | null {
  if (!idToken) return null;
  try {
    const p = idToken.split(".")[1];
    const json = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: unknown; email?: unknown; email_verified?: unknown };
    if (typeof json.sub !== "string" || !/^[0-9A-Za-z_-]{1,255}$/.test(json.sub)) return null;
    return { sub: json.sub, email: typeof json.email === "string" && json.email_verified === true ? json.email.slice(0, 320) : null };
  } catch {
    return null;
  }
}

export type Exchanged = { ok: true; refreshToken: string; accessToken: string; sub: string; email: string | null; scopes: string[] };

/** Exchanges a connect code. Refuses if Google didn't grant drive.file or didn't return a refresh token. */
export async function exchangeConnect(c: OAuthClient, code: string, verifier: string): Promise<Exchanged | GoogleError> {
  const r = await tokenCall(c, { grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: c.redirectUri });
  if (!r.ok) return r;
  const scopes = (r.t.scope ?? "").split(/\s+/).filter(Boolean);
  if (!scopes.includes(DRIVE_FILE)) {
    await revoke(c, r.t.refresh_token ?? r.t.access_token);
    return { ok: false, code: "denied", detail: "drive_file_not_granted" };
  }
  const who = idClaims(r.t.id_token);
  if (!r.t.refresh_token || !who) {
    if (r.t.refresh_token) await revoke(c, r.t.refresh_token);
    return { ok: false, code: "invalid", detail: who ? "no_refresh_token" : "no_identity" };
  }
  return { ok: true, refreshToken: r.t.refresh_token, accessToken: r.t.access_token, sub: who.sub, email: who.email, scopes };
}

/** Exchanges a picker code only to complete Google's flow; the tokens are discarded, never stored. */
export async function exchangePicker(c: OAuthClient, code: string, verifier: string): Promise<{ ok: true } | GoogleError> {
  const r = await tokenCall(c, { grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: c.redirectUri });
  return r.ok ? { ok: true } : r;
}

/** A short-lived access token from the stored refresh token. */
export async function accessToken(c: OAuthClient, refreshToken: string): Promise<{ ok: true; token: string } | GoogleError> {
  const r = await tokenCall(c, { grant_type: "refresh_token", refresh_token: refreshToken });
  return r.ok ? { ok: true, token: r.t.access_token } : r;
}

/** Revokes at Google (best effort: a failure here never blocks disconnecting on our side). */
export async function revoke(c: OAuthClient, token: string): Promise<boolean> {
  try {
    const res = await c.fetch(GOOGLE_REVOKE_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }).toString(), redirect: "error", signal: AbortSignal.timeout(8_000) });
    return res.ok;
  } catch {
    return false;
  }
}
