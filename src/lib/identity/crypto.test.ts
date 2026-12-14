import { describe, expect, it } from "vitest";
import { decryptValue, dedupCandidates, dedupKey, encryptValue, loadContactKeys, testContactKeys } from "./crypto";

const b64 = (n: number) => btoa(String.fromCharCode(...new Uint8Array(n).fill(7)));

describe("contact value protection", () => {
  it("fails closed without both key families, and checks key sizes", async () => {
    expect(await loadContactKeys({})).toEqual({ ok: false, reason: "Secret PRIVACY_DEDUP_KEY_1 is not set" });
    expect(await loadContactKeys({ PRIVACY_DEDUP_KEY_1: b64(32) })).toEqual({ ok: false, reason: "Secret PRIVACY_ENC_KEY_1 is not set" });
    expect(await loadContactKeys({ PRIVACY_DEDUP_KEY_1: b64(32), PRIVACY_ENC_KEY_1: b64(16) })).toEqual({ ok: false, reason: "Secret PRIVACY_ENC_KEY_1 must be exactly 32 bytes" });
    const ok = await loadContactKeys({ PRIVACY_DEDUP_KEY_1: b64(32), PRIVACY_ENC_KEY_1: b64(32), PRIVACY_ENC_KEY_2: b64(32), PRIVACY_HASH_KEY_1: b64(32) });
    expect(ok.ok && [ok.dedupVersions, ok.encVersions]).toEqual([[1], [1, 2]]);
  });

  it("the same value gives the same dedup key; kinds and keys keep them apart", async () => {
    const k = await testContactKeys();
    const a = await dedupKey(k, "phone", "+971501234567");
    expect(a.key).toMatch(/^[0-9a-f]{64}$/);
    expect((await dedupKey(k, "phone", "+971501234567")).key).toBe(a.key);
    expect((await dedupKey(k, "whatsapp", "+971501234567")).key).not.toBe(a.key);
    expect((await dedupKey(await testContactKeys("other"), "phone", "+971501234567")).key).not.toBe(a.key);
  });

  it("after a rotation, lookups still find rows written with the old key", async () => {
    const before = await dedupKey(await testContactKeys("s", [1]), "email", "info@gym.example");
    const after = await testContactKeys("s", [1, 2]);
    const c = await dedupCandidates(after, "email", "info@gym.example");
    expect(c).toHaveLength(2);
    expect(c[1]).toBe(before.key);
    expect((await dedupKey(after, "email", "info@gym.example")).version).toBe(2);
  });

  it("encrypts with a fresh IV, decrypts, and rejects tampering or a different kind", async () => {
    const k = await testContactKeys();
    const a = await encryptValue(k, "email", "info@gym.example");
    const b = await encryptValue(k, "email", "info@gym.example");
    expect(a.enc).not.toBe(b.enc);
    expect(a.enc).not.toContain("gym");
    expect(await decryptValue(k, "email", a.enc, a.version)).toBe("info@gym.example");
    await expect(decryptValue(k, "phone", a.enc, a.version)).rejects.toThrow();
    const raw = Uint8Array.from(atob(a.enc), (c) => c.charCodeAt(0));
    raw[20] ^= 1;
    await expect(decryptValue(k, "email", btoa(String.fromCharCode(...raw)), a.version)).rejects.toThrow();
    await expect(decryptValue(k, "email", a.enc, 9)).rejects.toThrow(/version 9/);
  });
});
