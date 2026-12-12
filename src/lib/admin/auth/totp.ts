// Time-based one-time codes (RFC 6238), the 6-digit codes shown by Authy,
// Google Authenticator, 1Password and similar apps. HMAC-SHA1, 30-second steps.

import { base32Decode, base32Encode, randomBytes } from "./encoding";

export const TOTP_STEP_SECONDS = 30;
export const TOTP_DIGITS = 6;
/** Accept the previous and next step too, to tolerate small clock drift. */
export const TOTP_WINDOW = 1;

/** 20 random bytes (160 bits), the size RFC 4226 recommends, as base32. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/** A secret is usable if it decodes and carries at least 128 bits. */
export function isValidTotpSecret(secret: string | undefined): boolean {
  if (!secret) return false;
  const bytes = base32Decode(secret);
  return bytes !== null && bytes.length >= 16;
}

export async function totpCode(key: Uint8Array, counter: number, digits = TOTP_DIGITS): Promise<string> {
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const k = await crypto.subtle.importKey("raw", key as BufferSource, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, msg));
  const offset = mac[mac.length - 1] & 0x0f;
  const bin =
    ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export type TotpCheck = { ok: true; counter: number } | { ok: false };

/**
 * Checks a code against the secret at `nowMs`. `lastCounter` is the step of the
 * last accepted code: anything at or before it is refused, so a code can't be reused.
 */
export async function verifyTotp(
  secret: string,
  code: string,
  nowMs: number,
  lastCounter: number | null = null,
): Promise<TotpCheck> {
  const key = base32Decode(secret);
  const clean = code.replace(/\s/g, "");
  if (!key || key.length < 16 || !/^\d{6}$/.test(clean)) return { ok: false };

  const current = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  let matched: number | null = null;
  // Check every step in the window (no early exit) so timing doesn't reveal which matched.
  for (let d = -TOTP_WINDOW; d <= TOTP_WINDOW; d++) {
    const counter = current + d;
    if ((await totpCode(key, counter)) === clean && matched === null) matched = counter;
  }
  if (matched === null) return { ok: false };
  if (lastCounter !== null && matched <= lastCounter) return { ok: false };
  return { ok: true, counter: matched };
}

/** otpauth:// link encoded in the QR code that authenticator apps scan. */
export function totpUri(secret: string, account: string, issuer = "UAEGTM"): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
