// Admin password hashing: PBKDF2-SHA256 with a random 16-byte salt.
//
// Cloudflare Workers caps PBKDF2 at 100,000 iterations, so that is both the value
// we use and the maximum we accept. The stored form is self-describing:
//   pbkdf2-sha256$<iterations>$<salt b64url>$<hash b64url>
// The hash is computed in the browser on the setup page; the plain password is
// never sent anywhere.

import { b64urlDecode, b64urlEncode, bytesEqual, randomBytes, utf8 } from "./encoding";

export const PBKDF2_ITERATIONS = 100_000;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 100_000;
const KEY_BYTES = 32;
export const MIN_PASSWORD_LENGTH = 12;

type Parsed = { iterations: number; salt: Uint8Array; hash: Uint8Array };

export function parsePasswordHash(stored: string | undefined): Parsed | null {
  if (!stored) return null;
  const parts = stored.trim().split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return null;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) return null;
  const salt = b64urlDecode(parts[2]);
  const hash = b64urlDecode(parts[3]);
  if (!salt || salt.length < 16 || !hash || hash.length !== KEY_BYTES) return null;
  return { iterations, salt, hash };
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", utf8(password) as BufferSource, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, iterations);
  return `pbkdf2-sha256$${iterations}$${b64urlEncode(salt)}$${b64urlEncode(hash)}`;
}

export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  const parsed = parsePasswordHash(stored);
  if (!parsed) return false;
  const candidate = await derive(password, parsed.salt, parsed.iterations);
  return bytesEqual(candidate, parsed.hash);
}
