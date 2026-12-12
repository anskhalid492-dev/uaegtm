import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type JWK } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { accessConfigFromEnv, accessTokenFrom, verifyAdminAccess, type AccessConfig } from "./access";

const TEAM = "uaegtm-test.cloudflareaccess.com";
const AUD = "aud-staging-123";

let sign: (claims: Record<string, unknown>, opts?: { iss?: string; aud?: string; exp?: string }) => Promise<string>;
let getKey: ReturnType<typeof createLocalJWKSet>;
let otherKeySign: (claims: Record<string, unknown>) => Promise<string>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = (await exportJWK(publicKey)) as JWK;
  jwk.kid = "k1";
  getKey = createLocalJWKSet({ keys: [jwk] });
  sign = (claims, opts = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(opts.iss ?? `https://${TEAM}`)
      .setAudience(opts.aud ?? AUD)
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? "5m")
      .sign(privateKey);
  const other = await generateKeyPair("RS256");
  otherKeySign = (claims) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(`https://${TEAM}`)
      .setAudience(AUD)
      .setExpirationTime("5m")
      .sign(other.privateKey);
});

const config: AccessConfig = accessConfigFromEnv({
  ACCESS_TEAM_DOMAIN: TEAM,
  ACCESS_AUD: `${AUD}, aud-other`,
  ADMIN_EMAILS: "Founder@UAEGTM.com",
});

describe("accessConfigFromEnv", () => {
  it("parses lists and lower-cases emails", () => {
    expect(config).toEqual({
      teamDomain: TEAM,
      audiences: [AUD, "aud-other"],
      adminEmails: ["founder@uaegtm.com"],
    });
  });
});

describe("verifyAdminAccess (fail closed)", () => {
  it("denies everything when Access is not configured", async () => {
    const token = await sign({ email: "founder@uaegtm.com" });
    for (const env of [{}, { ACCESS_TEAM_DOMAIN: TEAM }, { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD }]) {
      const res = await verifyAdminAccess(token, accessConfigFromEnv(env), getKey);
      expect(res).toEqual({ ok: false, reason: "not_configured" });
    }
  });

  it("denies a missing token", async () => {
    expect(await verifyAdminAccess(null, config, getKey)).toEqual({ ok: false, reason: "missing_token" });
  });

  it("accepts a valid token for an allowed email (case-insensitive)", async () => {
    const res = await verifyAdminAccess(await sign({ email: "FOUNDER@uaegtm.com" }), config, getKey);
    expect(res).toEqual({ ok: true, admin: { email: "founder@uaegtm.com" } });
  });

  it("rejects an email that is not on the allow-list even with a valid token", async () => {
    const res = await verifyAdminAccess(await sign({ email: "Someone@else.com" }), config, getKey);
    expect(res).toEqual({ ok: false, reason: "email_not_allowed", email: "someone@else.com" });
  });

  it("denies a valid token that carries no email", async () => {
    const res = await verifyAdminAccess(await sign({ sub: "service" }), config, getKey);
    expect(res).toEqual({ ok: false, reason: "email_not_allowed" });
  });

  it("rejects tokens from another Access application (audience)", async () => {
    const res = await verifyAdminAccess(await sign({ email: "founder@uaegtm.com" }, { aud: "evil-app" }), config, getKey);
    expect(res).toEqual({ ok: false, reason: "invalid_token" });
  });

  it("rejects tokens from another team (issuer)", async () => {
    const res = await verifyAdminAccess(
      await sign({ email: "founder@uaegtm.com" }, { iss: "https://evil.cloudflareaccess.com" }),
      config,
      getKey,
    );
    expect(res).toEqual({ ok: false, reason: "invalid_token" });
  });

  it("rejects expired tokens", async () => {
    const res = await verifyAdminAccess(await sign({ email: "founder@uaegtm.com" }, { exp: "-1m" }), config, getKey);
    expect(res).toEqual({ ok: false, reason: "invalid_token" });
  });

  it("rejects tokens signed with a different key", async () => {
    const res = await verifyAdminAccess(await otherKeySign({ email: "founder@uaegtm.com" }), config, getKey);
    expect(res).toEqual({ ok: false, reason: "invalid_token" });
  });

  it("rejects garbage", async () => {
    expect(await verifyAdminAccess("not.a.jwt", config, getKey)).toEqual({ ok: false, reason: "invalid_token" });
  });
});

describe("accessTokenFrom", () => {
  it("reads the Cf-Access-Jwt-Assertion header", () => {
    expect(accessTokenFrom(new Headers({ "Cf-Access-Jwt-Assertion": "abc" }))).toBe("abc");
    expect(accessTokenFrom(new Headers())).toBeNull();
  });
});
