// Keys for privacy hashing (ADR-0008, 2.6a).
//
// Suppressed emails, phones and LinkedIn URLs are stored only as HMAC-SHA-256 with a secret key, so
// a leaked database or backup can't be turned back into a list of people (an unsalted hash of an
// email can be reversed by guessing common addresses; a keyed one can't without the key).
//
// One Worker secret per key version: PRIVACY_HASH_KEY_1, PRIVACY_HASH_KEY_2, … (base64, at least
// 32 bytes, generated in the browser on Admin → System health). The highest version is current.
// Rotation = add the next version as a new secret. Old versions stay, because we never keep the
// original values and so can't recompute old hashes; entries move to the current key whenever the
// same identifier is seen again. Never delete a version while entries still use it (System health
// shows this). Separate secrets, not one JSON value, because the dashboard can't show a secret's
// current value, so adding a key must not require knowing the old ones.

export type PrivacyKeys = { current: number; keys: Map<number, CryptoKey> };
export type PrivacyKeyEnv = Record<string, unknown>;

function b64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.trim());
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export type KeyStatus = { ok: true; keys: PrivacyKeys; versions: number[] } | { ok: false; reason: string };

type Algorithm = { name: "HMAC"; hash: "SHA-256" } | { name: "AES-GCM" };
const USAGES: Record<Algorithm["name"], KeyUsage[]> = { HMAC: ["sign"], "AES-GCM": ["encrypt", "decrypt"] };

/**
 * Loads every version of one key family (secrets `<PREFIX>_1`, `<PREFIX>_2`…). Fails closed: a missing
 * or malformed key is an error, never a silent fallback. AES keys must be exactly 32 bytes (AES-256).
 */
export async function loadKeyFamily(env: PrivacyKeyEnv, prefix: string, algorithm: Algorithm): Promise<KeyStatus> {
  const name = new RegExp(`^${prefix}_([1-9][0-9]{0,3})$`);
  const keys = new Map<number, CryptoKey>();
  for (const [secret, value] of Object.entries(env)) {
    const m = name.exec(secret);
    if (!m) continue;
    if (typeof value !== "string" || !value.trim()) return { ok: false, reason: `Secret ${secret} is empty` };
    let raw: Uint8Array<ArrayBuffer>;
    try {
      raw = b64(value);
    } catch {
      return { ok: false, reason: `Secret ${secret} is not base64` };
    }
    if (algorithm.name === "AES-GCM" ? raw.length !== 32 : raw.length < 32) return { ok: false, reason: `Secret ${secret} must be ${algorithm.name === "AES-GCM" ? "exactly" : "at least"} 32 bytes` };
    keys.set(Number(m[1]), await crypto.subtle.importKey("raw", raw, algorithm, false, USAGES[algorithm.name]));
  }
  if (!keys.size) return { ok: false, reason: `Secret ${prefix}_1 is not set` };
  const versions = [...keys.keys()].sort((a, b) => a - b);
  return { ok: true, keys: { current: versions.at(-1)!, keys }, versions };
}

/** Suppression hashing keys (PRIVACY_HASH_KEY_n). */
export function loadPrivacyKeys(env: PrivacyKeyEnv): Promise<KeyStatus> {
  return loadKeyFamily(env, "PRIVACY_HASH_KEY", { name: "HMAC", hash: "SHA-256" });
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function hmacHex(key: CryptoKey, value: string): Promise<string> {
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

export async function sha256Hex(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Test/e2e helper: a deterministic key set. Never used with real data. */
export async function testPrivacyKeys(seed = "test"): Promise<PrivacyKeys> {
  const raw = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`uaegtm-test-key:${seed}`)));
  const k = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return { current: 1, keys: new Map([[1, k]]) };
}
