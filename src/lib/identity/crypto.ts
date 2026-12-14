// Protection of contact values in the identity database (ADR-0009, P3-D3).
//
// - dedup_key: HMAC-SHA-256 of "<kind>:<normalised value>" with PRIVACY_DEDUP_KEY_n. Finds the same
//   email/phone again without storing it in readable form. A separate key from suppression hashing
//   (PRIVACY_HASH_KEY_n), so one leaked key can't link the two tables.
// - value_enc: AES-256-GCM with PRIVACY_ENC_KEY_n, random 12-byte IV, the kind as associated data (a
//   ciphertext moved to a row of another kind fails to decrypt). Only decrypted for a permitted reveal
//   or export (Phase 3.4+), never for search, matching or admin lists.
//
// Both families rotate like the suppression keys: add the next version as a new secret, keep the old
// ones. Lookups try every dedup version; values are re-encrypted with the current key when touched.

import { hmacHex, loadKeyFamily, type PrivacyKeyEnv, type PrivacyKeys } from "@/lib/privacy/keys";

export type ContactKind = "email" | "phone" | "whatsapp";
export type ContactKeys = { dedup: PrivacyKeys; enc: PrivacyKeys };
export type ContactKeyStatus = { ok: true; keys: ContactKeys; dedupVersions: number[]; encVersions: number[] } | { ok: false; reason: string };

export const DEDUP_PREFIX = "PRIVACY_DEDUP_KEY";
export const ENC_PREFIX = "PRIVACY_ENC_KEY";

/** Fails closed: identity writes stop when either key family is missing or malformed. */
export async function loadContactKeys(env: PrivacyKeyEnv): Promise<ContactKeyStatus> {
  const dedup = await loadKeyFamily(env, DEDUP_PREFIX, { name: "HMAC", hash: "SHA-256" });
  if (!dedup.ok) return dedup;
  const enc = await loadKeyFamily(env, ENC_PREFIX, { name: "AES-GCM" });
  if (!enc.ok) return enc;
  return { ok: true, keys: { dedup: dedup.keys, enc: enc.keys }, dedupVersions: dedup.versions, encVersions: enc.versions };
}

const input = (kind: ContactKind, value: string) => `${kind}:${value}`;

/** The current dedup key for a normalised value. */
export async function dedupKey(keys: ContactKeys, kind: ContactKind, value: string): Promise<{ key: string; version: number }> {
  return { key: await hmacHex(keys.dedup.keys.get(keys.dedup.current)!, input(kind, value)), version: keys.dedup.current };
}

/** The value's dedup key under every key version, newest first: finds rows written before a rotation. */
export async function dedupCandidates(keys: ContactKeys, kind: ContactKind, value: string): Promise<string[]> {
  const versions = [...keys.dedup.keys.keys()].sort((a, b) => b - a);
  return Promise.all(versions.map((v) => hmacHex(keys.dedup.keys.get(v)!, input(kind, value))));
}

const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encryptValue(keys: ContactKeys, kind: ContactKind, value: string): Promise<{ enc: string; version: number }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(kind) }, keys.enc.keys.get(keys.enc.current)!, new TextEncoder().encode(value)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return { enc: toB64(out), version: keys.enc.current };
}

/** Throws when the key version is missing or the ciphertext was altered or moved to another kind. */
export async function decryptValue(keys: ContactKeys, kind: ContactKind, enc: string, version: number): Promise<string> {
  const key = keys.enc.keys.get(version);
  if (!key) throw new Error(`Encryption key version ${version} is not available`);
  const raw = fromB64(enc);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: new TextEncoder().encode(kind) }, key, raw.slice(12));
  return new TextDecoder().decode(pt);
}

/** Test/e2e helper: deterministic keys. Never used with real data. */
export async function testContactKeys(seed = "test", versions = [1]): Promise<ContactKeys> {
  const raw = async (v: number, family: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`uaegtm-test-${family}:${seed}:${v}`)));
  const dedup = new Map<number, CryptoKey>();
  const enc = new Map<number, CryptoKey>();
  for (const v of versions) {
    dedup.set(v, await crypto.subtle.importKey("raw", await raw(v, "dedup"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]));
    enc.set(v, await crypto.subtle.importKey("raw", await raw(v, "enc"), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]));
  }
  const current = Math.max(...versions);
  return { dedup: { current, keys: dedup }, enc: { current, keys: enc } };
}
