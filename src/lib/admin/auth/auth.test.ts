import { describe, expect, it } from "vitest";
import { missingPasswordSecrets, passwordConfigFromEnv, type AdminAuthEnv } from "./config";
import { base32Decode, base32Encode, b64urlDecode, b64urlEncode, utf8 } from "./encoding";
import { attemptLogin, LOGIN_LIMITS, type KVLike } from "./login";
import { hashPassword, parsePasswordHash, verifyPassword } from "./password";
import { credentialVersion, readCookie, SESSION_COOKIE, signSession, verifySession } from "./session";
import { generateTotpSecret, isValidTotpSecret, totpCode, totpUri, verifyTotp } from "./totp";
import { isSameOrigin, resolveAdmin } from "./verify";

// RFC 6238 Appendix B test secret (SHA-1): ASCII "12345678901234567890".
const RFC_KEY = utf8("12345678901234567890");
const RFC_SECRET = base32Encode(RFC_KEY);

describe("encoding", () => {
  it("round-trips base32 and base64url", () => {
    const bytes = Uint8Array.from([0, 1, 2, 250, 251, 255, 17]);
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes);
    expect(b64urlDecode(b64urlEncode(bytes))).toEqual(bytes);
    expect(base32Decode("not base32!")).toBeNull();
    expect(b64urlDecode("a+b")).toBeNull();
  });
});

describe("totp", () => {
  it("matches the RFC 6238 test vectors (last 6 digits)", async () => {
    expect(await totpCode(RFC_KEY, Math.floor(59 / 30))).toBe("287082");
    expect(await totpCode(RFC_KEY, Math.floor(1111111109 / 30))).toBe("081804");
    expect(await totpCode(RFC_KEY, Math.floor(1234567890 / 30))).toBe("005924");
  });

  it("accepts the current code and one step either side, nothing further", async () => {
    const now = 1_234_567_890_000;
    const step = Math.floor(now / 30_000);
    for (const d of [-1, 0, 1]) {
      const r = await verifyTotp(RFC_SECRET, await totpCode(RFC_KEY, step + d), now);
      expect(r).toEqual({ ok: true, counter: step + d });
    }
    expect((await verifyTotp(RFC_SECRET, await totpCode(RFC_KEY, step + 2), now)).ok).toBe(false);
    expect((await verifyTotp(RFC_SECRET, await totpCode(RFC_KEY, step - 2), now)).ok).toBe(false);
  });

  it("refuses a code that was already used, and malformed input", async () => {
    const now = 1_234_567_890_000;
    const step = Math.floor(now / 30_000);
    const code = await totpCode(RFC_KEY, step);
    expect((await verifyTotp(RFC_SECRET, code, now, step)).ok).toBe(false);
    expect((await verifyTotp(RFC_SECRET, "12345", now)).ok).toBe(false);
    expect((await verifyTotp("short", code, now)).ok).toBe(false);
  });

  it("generates 160-bit secrets and a standard otpauth link", () => {
    const s = generateTotpSecret();
    expect(base32Decode(s)?.length).toBe(20);
    expect(isValidTotpSecret(s)).toBe(true);
    expect(isValidTotpSecret("ABC")).toBe(false);
    const uri = totpUri(s, "support@munchreach.com");
    expect(uri).toMatch(/^otpauth:\/\/totp\/UAEGTM%3Asupport%40munchreach\.com\?/);
    expect(uri).toContain(`secret=${s}`);
    expect(uri).toContain("issuer=UAEGTM");
  });
});

describe("password", () => {
  it("verifies the right password only", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(parsePasswordHash(stored)).not.toBeNull();
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterY", stored)).toBe(false);
  });

  it("uses a fresh salt each time", async () => {
    expect(await hashPassword("same password here")).not.toBe(await hashPassword("same password here"));
  });

  it("rejects malformed or weakened hashes", async () => {
    const stored = await hashPassword("correct horse battery");
    const [, , salt, hash] = stored.split("$");
    expect(parsePasswordHash(`pbkdf2-sha256$1000$${salt}$${hash}`)).toBeNull();
    expect(parsePasswordHash(`bcrypt$100000$${salt}$${hash}`)).toBeNull();
    expect(parsePasswordHash("")).toBeNull();
    expect(await verifyPassword("anything", undefined)).toBe(false);
  });
});

describe("session", () => {
  const secret = "s".repeat(40);
  const now = 1_800_000_000;

  it("accepts a valid token and rejects tampering, expiry and changed credentials", async () => {
    const cv = await credentialVersion("hash-a", "totp-a");
    const token = await signSession({ sub: "a@b.com", iat: now, exp: now + 100, cv }, secret);
    expect((await verifySession(token, secret, now + 10, cv))?.sub).toBe("a@b.com");

    expect(await verifySession(token, secret, now + 100, cv)).toBeNull(); // expired
    expect(await verifySession(token, "x".repeat(40), now, cv)).toBeNull(); // other secret
    expect(await verifySession(token, secret, now, await credentialVersion("hash-b", "totp-a"))).toBeNull();

    const [body, sig] = token.split(".");
    const forged = b64urlEncode(utf8(JSON.stringify({ sub: "evil@x.com", iat: now, exp: now + 100, cv })));
    expect(await verifySession(`${forged}.${sig}`, secret, now, cv)).toBeNull();
    expect(await verifySession(`${body}.${sig}.x`, secret, now, cv)).toBeNull();
    expect(await verifySession("", secret, now, cv)).toBeNull();
  });

  it("reads cookies by exact name", () => {
    expect(readCookie(`a=1; ${SESSION_COOKIE}=tok; b=2`, SESSION_COOKIE)).toBe("tok");
    expect(readCookie(`x${SESSION_COOKIE}=tok`, SESSION_COOKIE)).toBeNull();
    expect(readCookie(null, SESSION_COOKIE)).toBeNull();
  });
});

// In-memory stand-in for Workers KV (TTL ignored).
function memoryKV(): KVLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: async (k) => data.get(k) ?? null,
    put: async (k, v) => void data.set(k, v),
    delete: async (k) => void data.delete(k),
  };
}

async function setup() {
  const passwordHash = await hashPassword("a long admin password");
  const env: AdminAuthEnv = {
    ADMIN_AUTH_MODE: "password",
    ADMIN_EMAILS: "Support@MunchReach.com",
    ADMIN_PASSWORD_HASH: passwordHash,
    ADMIN_TOTP_SECRET: RFC_SECRET,
    ADMIN_SESSION_SECRET: "q".repeat(43),
  };
  const config = passwordConfigFromEnv(env)!;
  return { env, config };
}

describe("config", () => {
  it("is ready only with one admin email and all three valid secrets", async () => {
    const { env } = await setup();
    expect(passwordConfigFromEnv(env)?.email).toBe("support@munchreach.com");
    expect(passwordConfigFromEnv({ ...env, ADMIN_AUTH_MODE: "access" })).toBeNull();
    expect(passwordConfigFromEnv({ ...env, ADMIN_EMAILS: "a@b.com,c@d.com" })).toBeNull();
    expect(missingPasswordSecrets({ ...env, ADMIN_SESSION_SECRET: "short" })).toEqual(["ADMIN_SESSION_SECRET"]);
    expect(missingPasswordSecrets({})).toEqual(["ADMIN_PASSWORD_HASH", "ADMIN_TOTP_SECRET", "ADMIN_SESSION_SECRET"]);
  });
});

describe("login", () => {
  const now = 1_234_567_890_000;
  const code = () => totpCode(RFC_KEY, Math.floor(now / 30_000));

  it("signs in with the right email, password and code, and the code can't be reused", async () => {
    const { config } = await setup();
    const kv = memoryKV();
    const input = { email: " SUPPORT@munchreach.com", password: "a long admin password", code: await code(), ip: "1.1.1.1" };
    const first = await attemptLogin(input, { config, kv, nowMs: now });
    expect(first.ok).toBe(true);
    const again = await attemptLogin(input, { config, kv, nowMs: now });
    expect(again).toEqual({ ok: false, reason: "invalid" });
  });

  it("fails if any one of the three is wrong", async () => {
    const { config } = await setup();
    const good = { email: "support@munchreach.com", password: "a long admin password", code: await code(), ip: "1.1.1.1" };
    for (const bad of [{ email: "other@x.com" }, { password: "wrong password!!" }, { code: "000000" }]) {
      expect((await attemptLogin({ ...good, ...bad }, { config, kv: memoryKV(), nowMs: now })).ok).toBe(false);
    }
  });

  it("locks an IP after repeated failures, even with correct details", async () => {
    const { config } = await setup();
    const kv = memoryKV();
    const bad = { email: "support@munchreach.com", password: "wrong password!!", code: "000000", ip: "2.2.2.2" };
    for (let i = 0; i < LOGIN_LIMITS.perIp; i++) await attemptLogin(bad, { config, kv, nowMs: now });
    const res = await attemptLogin({ ...bad, password: "a long admin password", code: await code() }, { config, kv, nowMs: now });
    expect(res).toEqual({ ok: false, reason: "locked" });
    // Another IP is unaffected.
    const other = await attemptLogin(
      { ...bad, ip: "3.3.3.3", password: "a long admin password", code: await code() },
      { config, kv, nowMs: now },
    );
    expect(other.ok).toBe(true);
  });

  it("pauses all sign-ins after too many failures in total", async () => {
    const { config } = await setup();
    const kv = memoryKV();
    kv.data.set("admin:login:fail:total", String(LOGIN_LIMITS.total));
    const res = await attemptLogin(
      { email: "support@munchreach.com", password: "a long admin password", code: await code(), ip: "4.4.4.4" },
      { config, kv, nowMs: now },
    );
    expect(res).toEqual({ ok: false, reason: "locked" });
  });
});

describe("resolveAdmin (password mode)", () => {
  const now = 1_234_567_890_000;

  it("admits a valid session cookie and nothing else", async () => {
    const { env, config } = await setup();
    const login = await attemptLogin(
      { email: "support@munchreach.com", password: "a long admin password", code: await totpCode(RFC_KEY, Math.floor(now / 30_000)), ip: "1.1.1.1" },
      { config, kv: memoryKV(), nowMs: now },
    );
    if (!login.ok) throw new Error("login failed");

    const withCookie = new Headers({ cookie: `${SESSION_COOKIE}=${login.token}` });
    expect(await resolveAdmin(env, withCookie, now)).toEqual({ ok: true, admin: { email: "support@munchreach.com" } });
    expect(await resolveAdmin(env, new Headers(), now)).toEqual({ ok: false, reason: "signed_out" });
    // Changing the password signs everyone out.
    const rotated = { ...env, ADMIN_PASSWORD_HASH: await hashPassword("a different password") };
    expect(await resolveAdmin(rotated, withCookie, now)).toEqual({ ok: false, reason: "signed_out" });
    // A forged Access header means nothing in password mode.
    expect(await resolveAdmin(env, new Headers({ "cf-access-jwt-assertion": "x.y.z" }), now)).toEqual({ ok: false, reason: "signed_out" });
  });

  it("stays locked until set up", async () => {
    expect(await resolveAdmin({ ADMIN_AUTH_MODE: "password", ADMIN_EMAILS: "a@b.com" }, new Headers())).toEqual({
      ok: false,
      reason: "setup_required",
      missing: ["ADMIN_PASSWORD_HASH", "ADMIN_TOTP_SECRET", "ADMIN_SESSION_SECRET"],
    });
    expect(await resolveAdmin({ ADMIN_AUTH_MODE: "password" }, new Headers())).toEqual({ ok: false, reason: "not_configured" });
  });

  it("ignores session cookies in Access mode", async () => {
    const res = await resolveAdmin({ ADMIN_AUTH_MODE: "access" }, new Headers({ cookie: `${SESSION_COOKIE}=anything` }));
    expect(res).toEqual({ ok: false, reason: "not_configured" });
  });
});

describe("isSameOrigin", () => {
  it("requires an Origin matching the Host", () => {
    expect(isSameOrigin(new Headers({ origin: "https://uaegtm.com", host: "uaegtm.com" }))).toBe(true);
    expect(isSameOrigin(new Headers({ origin: "https://evil.com", host: "uaegtm.com" }))).toBe(false);
    expect(isSameOrigin(new Headers({ host: "uaegtm.com" }))).toBe(false);
  });
});
