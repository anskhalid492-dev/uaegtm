// Admin session cookie: a small signed token (HMAC-SHA256), no server-side store.
//
//   <payload b64url>.<signature b64url>
//
// The payload carries a "credential version" derived from the current password
// hash and authenticator secret. Changing either one signs everybody out.
// Rotating ADMIN_SESSION_SECRET also signs everybody out.

import { b64urlDecode, b64urlEncode, bytesEqual, utf8 } from "./encoding";

/** `__Host-` prefix: browser only accepts it over HTTPS, on this exact host, path "/". */
export const SESSION_COOKIE = "__Host-uaegtm_admin";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
export const MIN_SESSION_SECRET_LENGTH = 32;

export type SessionPayload = {
  /** Admin email. */
  sub: string;
  /** Issued at / expires at, seconds since epoch. */
  iat: number;
  exp: number;
  /** Credential version (see credentialVersion). */
  cv: string;
};

async function hmac(secret: string, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", utf8(secret) as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, data as BufferSource));
}

export async function credentialVersion(passwordHash: string, totpSecret: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", utf8(`${passwordHash.trim()}|${totpSecret.trim()}`)));
  return b64urlEncode(digest.slice(0, 12));
}

export async function signSession(payload: SessionPayload, secret: string): Promise<string> {
  const body = b64urlEncode(utf8(JSON.stringify(payload)));
  const sig = b64urlEncode(await hmac(secret, utf8(body)));
  return `${body}.${sig}`;
}

export async function verifySession(
  token: string | undefined | null,
  secret: string,
  nowSeconds: number,
  expectedCv: string,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;

  const given = b64urlDecode(sig);
  if (!given || !bytesEqual(given, await hmac(secret, utf8(body)))) return null;

  const raw = b64urlDecode(body);
  if (!raw) return null;
  let p: unknown;
  try {
    p = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return null;
  }
  if (!p || typeof p !== "object") return null;
  const s = p as Partial<SessionPayload>;
  if (typeof s.sub !== "string" || typeof s.iat !== "number" || typeof s.exp !== "number" || typeof s.cv !== "string") return null;
  if (s.exp <= nowSeconds || s.iat > nowSeconds + 60) return null;
  if (s.cv !== expectedCv) return null;
  return s as SessionPayload;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
