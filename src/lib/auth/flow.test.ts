import { betterAuth } from "better-auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { defaultControls, type LaunchControls } from "@/lib/launch/controls";
import { dbGate } from "@/lib/launch/gate";
import { cleanupAuth } from "./cleanup";
import { authOptions, COOKIE_PREFIX, TURNSTILE_ACTION, type MagicLinkMail } from "./options";

const BASE = "https://uaegtm.com";
let sent: MagicLinkMail[] = [];
let googleProfile: { sub: string; email: string; email_verified: boolean; name?: string } = { sub: "g-1", email: "user@example.com", email_verified: true };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** Stands in for Google's token endpoint: the id_token Better Auth reads the identity from. */
const idToken = () => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "RS256", kid: "test" })}.${b64({ iss: "https://accounts.google.com", aud: "id", iat: now, exp: now + 3600, ...googleProfile })}.sig`;
};
let dbRef: ReturnType<typeof createTestDb>;
let turnstile: { success: boolean; action?: string; hostname?: string } = { success: true, action: TURNSTILE_ACTION, hostname: "uaegtm.com" };

function makeAuth(production = true, controls?: Partial<LaunchControls>) {
  const db = createTestDb("core");
  dbRef = db;
  if (controls) {
    db.raw
      .prepare(`INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES ('launch_controls', ?, ?, 'test')`)
      .run(JSON.stringify({ ...defaultControls({ APP_ENV: "staging" }), ...controls }), new Date().toISOString());
  }
  const auth = betterAuth(
    authOptions({
      database: db.raw,
      baseURL: BASE,
      secret: "s".repeat(48),
      production,
      google: { clientId: "id", clientSecret: "secret" },
      turnstileSecret: "turnstile-secret",
      sendMagicLink: async (m) => {
        sent.push(m);
      },
      gate: dbGate(db, { APP_ENV: "staging" }), // staging defaults: sign-in and registration open
    }),
  );
  return { auth, raw: db.raw };
}

const post = (path: string, body: unknown, opts: { captcha?: string | null; ip?: string } = {}) =>
  new Request(`${BASE}/api/auth${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: BASE,
      "cf-connecting-ip": opts.ip ?? "203.0.113.7",
      ...(opts.captcha === null ? {} : { "x-captcha-response": opts.captcha ?? "token" }),
    },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  sent = [];
  turnstile = { success: true, action: TURNSTILE_ACTION, hostname: "uaegtm.com" };
  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("challenges.cloudflare.com")) return Response.json({ "error-codes": [], ...turnstile });
    if (url.includes("oauth2.googleapis.com/token"))
      return Response.json({ access_token: "google-access", id_token: idToken(), expires_in: 3600, token_type: "Bearer", scope: "openid email profile" });
    return realFetch(input, init);
  });
});
afterEach(() => vi.unstubAllGlobals());

/** Starts Google sign-in, then returns to our callback as Google's redirect would. */
async function googleSignIn(auth: ReturnType<typeof makeAuth>["auth"], ip = "203.0.113.60") {
  const start = await auth.handler(post("/sign-in/social", { provider: "google", callbackURL: "/app", errorCallbackURL: "/sign-in" }, { ip }));
  expect(start.status).toBe(200);
  const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state")!;
  const cookie = start.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return auth.handler(new Request(`${BASE}/api/auth/callback/google?code=test-code&state=${state}`, { headers: { cookie, "cf-connecting-ip": ip } }));
}

const requestLink = (auth: ReturnType<typeof makeAuth>["auth"], email: string, opts?: Parameters<typeof post>[2]) =>
  auth.handler(post("/sign-in/magic-link", { email, callbackURL: "/app", errorCallbackURL: "/sign-in" }, opts));

describe("customer magic-link sign-in (C-38)", () => {
  it("needs a valid Turnstile token for the expected action", async () => {
    const { auth } = makeAuth();
    expect((await requestLink(auth, "a@example.com", { captcha: null })).status).toBeGreaterThanOrEqual(400);
    turnstile = { success: true, action: "admin-login", hostname: "uaegtm.com" };
    expect((await requestLink(auth, "a@example.com")).status).toBeGreaterThanOrEqual(400);
    turnstile = { success: true, action: TURNSTILE_ACTION, hostname: "evil.example" };
    expect((await requestLink(auth, "a@example.com")).status).toBeGreaterThanOrEqual(400);
    expect(sent).toHaveLength(0);
  });

  it("staging accepts Cloudflare test-key answers (no action, hostname example.com); production doesn't", async () => {
    turnstile = { success: true, hostname: "example.com" }; // exactly what the test secret returns
    expect((await requestLink(makeAuth(false).auth, "staging@example.com")).status).toBe(200);
    expect((await requestLink(makeAuth(true).auth, "prod@example.com")).status).toBeGreaterThanOrEqual(400);
    turnstile = { success: false, hostname: "example.com" };
    expect((await requestLink(makeAuth(false).auth, "staging2@example.com")).status).toBeGreaterThanOrEqual(400);
  });

  it("emails a single-use link on our domain and signs in with a secure session cookie", async () => {
    const { auth, raw } = makeAuth();
    const res = await requestLink(auth, "Founder@Example.com");
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    const link = new URL(sent[0].url);
    expect(link.origin).toBe(BASE);
    const token = link.searchParams.get("token")!;
    // Stored hashed: the raw token is not in the database.
    const stored = raw.prepare(`select identifier, value from verification`).all() as { identifier: string; value: string }[];
    expect(JSON.stringify(stored)).not.toContain(token);

    const open = await auth.handler(new Request(link, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    expect(open.status).toBe(302);
    expect(open.headers.get("location")).toMatch(/\/app$/);
    const cookie = open.headers.getSetCookie().find((c) => c.includes(`${COOKIE_PREFIX}.session_token`))!;
    expect(cookie).toMatch(/^__Secure-uaegtm\.session_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const users = raw.prepare(`select email, emailVerified from "user"`).all();
    expect(users).toEqual([{ email: "founder@example.com", emailVerified: 1 }]);
    expect(raw.prepare(`select count(*) n from session`).get()).toEqual({ n: 1 });

    // The same link never works twice.
    const again = await auth.handler(new Request(link, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    expect(again.headers.get("location") ?? "").toContain("error");
    expect(raw.prepare(`select count(*) n from session`).get()).toEqual({ n: 1 });
  });

  it("answers the same way for every address (no account discovery)", async () => {
    const { auth } = makeAuth();
    const a = await requestLink(auth, "known@example.com", { ip: "203.0.113.1" });
    const b = await requestLink(auth, "someone-else@example.com", { ip: "203.0.113.2" });
    expect([a.status, await a.text()]).toEqual([b.status, await b.text()]);
  });

  it("limits link requests per client IP", async () => {
    const { auth } = makeAuth();
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await requestLink(auth, `p${i}@example.com`, { ip: "198.51.100.9" })).status);
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true);
    expect(codes[10]).toBe(429);
    expect((await requestLink(auth, "other@example.com", { ip: "198.51.100.10" })).status).toBe(200); // other IPs unaffected
  });

  it("an expired link doesn't sign in", async () => {
    const { auth, raw } = makeAuth();
    await requestLink(auth, "late@example.com");
    raw.prepare(`update verification set expiresAt = ?`).run(new Date(Date.now() - 1000).toISOString());
    const open = await auth.handler(new Request(sent[0].url));
    expect(open.headers.get("location") ?? "").toContain("error");
    expect(raw.prepare(`select count(*) n from session`).get()).toEqual({ n: 0 });
  });

  it("Google sign-in also needs Turnstile and redirects to Google with PKCE and state", async () => {
    const { auth } = makeAuth();
    expect((await auth.handler(post("/sign-in/social", { provider: "google", callbackURL: "/app" }, { captcha: null }))).status).toBeGreaterThanOrEqual(400);
    const res = await auth.handler(post("/sign-in/social", { provider: "google", callbackURL: "/app" }));
    expect(res.status).toBe(200);
    const { url } = (await res.json()) as { url: string };
    const g = new URL(url);
    expect(g.host).toBe("accounts.google.com");
    expect(g.searchParams.get("redirect_uri")).toBe(`${BASE}/api/auth/callback/google`);
    expect(g.searchParams.get("state")).toBeTruthy();
    expect(g.searchParams.get("code_challenge_method")).toBe("S256");
    expect([...new Set(g.searchParams.get("scope")?.split(" "))].sort()).toEqual(["email", "openid", "profile"]);
  });

  it("never redirects to another site after sign-in (no open redirect)", async () => {
    const { auth } = makeAuth();
    for (const cb of ["https://evil.example/", "//evil.example/x", "https://uaegtm.com.evil.example/"]) {
      const res = await auth.handler(post("/sign-in/magic-link", { email: "x@example.com", callbackURL: cb }));
      expect(res.status, cb).toBeGreaterThanOrEqual(400);
    }
    expect(sent).toHaveLength(0);
  });

  it("refuses requests from other sites", async () => {
    const { auth } = makeAuth();
    const req = post("/sign-in/magic-link", { email: "x@example.com", callbackURL: "https://evil.example/" });
    expect((await auth.handler(req)).status).toBeGreaterThanOrEqual(400);
    const foreign = new Request(`${BASE}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example", "x-captcha-response": "t", cookie: "a=b" },
      body: JSON.stringify({ email: "x@example.com" }),
    });
    expect((await auth.handler(foreign)).status).toBeGreaterThanOrEqual(400);
    expect(sent).toHaveLength(0);
  });
});

describe("nightly auth cleanup", () => {
  it("removes only what has expired, in the format the library stores", async () => {
    const { auth, raw } = makeAuth();
    await requestLink(auth, "keep@example.com");
    await auth.handler(new Request(sent[0].url, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    await requestLink(auth, "pending@example.com", { ip: "203.0.113.8" });
    const count = (t: string) => (raw.prepare(`select count(*) n from "${t}"`).get() as { n: number }).n;
    expect([count("session"), count("verification")]).toEqual([1, 1]);

    expect(await cleanupAuth(dbRef)).toMatchObject({ sessions: 0, verifications: 0 });
    expect([count("session"), count("verification")]).toEqual([1, 1]);

    const later = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
    const res = await cleanupAuth(dbRef, later);
    expect(res).toMatchObject({ sessions: 1, verifications: 1 });
    expect(res.rateLimits).toBeGreaterThan(0);
    expect([count("session"), count("verification"), count("rateLimit")]).toEqual([0, 0, 0]);
  });
});

const counts = (raw: ReturnType<typeof makeAuth>["raw"]) => ({
  users: (raw.prepare(`select count(*) n from "user"`).get() as { n: number }).n,
  google: (raw.prepare(`select count(*) n from account where providerId = 'google'`).get() as { n: number }).n,
  sessions: (raw.prepare(`select count(*) n from session`).get() as { n: number }).n,
});

describe("Google sign-in and account linking (C-38)", () => {
  it("registers a new customer with a Google-verified address", async () => {
    const { auth, raw } = makeAuth();
    googleProfile = { sub: "g-new", email: "New.Person@Gmail.com", email_verified: true, name: "New Person" };
    const res = await googleSignIn(auth);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toMatch(/\/app$/);
    expect(raw.prepare(`select email, emailVerified, name from "user"`).all()).toEqual([{ email: "new.person@gmail.com", emailVerified: 1, name: "New Person" }]);
    expect(counts(raw)).toEqual({ users: 1, google: 1, sessions: 1 });
    // Tokens Google returned are encrypted at rest.
    const acc = raw.prepare(`select accessToken from account where providerId = 'google'`).get() as { accessToken: string };
    expect(acc.accessToken).not.toBe("google-access");
  });

  it("magic link first, then Google with the same verified address: one account", async () => {
    const { auth, raw } = makeAuth();
    await requestLink(auth, "same@example.com");
    await auth.handler(new Request(sent[0].url, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    const userId = (raw.prepare(`select id from "user"`).get() as { id: string }).id;
    googleProfile = { sub: "g-same", email: "same@example.com", email_verified: true };
    const res = await googleSignIn(auth);
    expect(res.headers.get("location")).toMatch(/\/app$/);
    expect(counts(raw)).toMatchObject({ users: 1, google: 1, sessions: 2 });
    expect(raw.prepare(`select userId from account where providerId = 'google'`).get()).toEqual({ userId });
  });

  it("Google first, then a magic link to the same address: the same account", async () => {
    const { auth, raw } = makeAuth();
    googleProfile = { sub: "g-first", email: "first@example.com", email_verified: true };
    await googleSignIn(auth);
    await requestLink(auth, "first@example.com");
    const open = await auth.handler(new Request(sent[0].url, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    expect(open.headers.get("location")).toMatch(/\/app$/);
    expect(counts(raw)).toMatchObject({ users: 1, sessions: 2 });
  });

  it("refuses to link when Google hasn't verified the address, and refuses unverified new accounts", async () => {
    const { auth, raw } = makeAuth();
    await requestLink(auth, "victim@example.com");
    await auth.handler(new Request(sent[0].url, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    googleProfile = { sub: "g-attacker", email: "victim@example.com", email_verified: false };
    const res = await googleSignIn(auth);
    expect(res.headers.get("location")).toMatch(/\/sign-in\?error=/);
    expect(counts(raw)).toMatchObject({ users: 1, google: 0, sessions: 1 });

    googleProfile = { sub: "g-unverified", email: "unverified@example.com", email_verified: false };
    const res2 = await googleSignIn(auth, "203.0.113.61");
    expect(res2.headers.get("location")).toMatch(/\/sign-in\?error=email_not_verified/);
    expect(counts(raw)).toMatchObject({ users: 1, google: 0 });
  });

  it("the same Google account can't be attached to two customers", async () => {
    const { auth, raw } = makeAuth();
    googleProfile = { sub: "g-shared", email: "one@example.com", email_verified: true };
    await googleSignIn(auth);
    googleProfile = { sub: "g-shared", email: "two@example.com", email_verified: true }; // address changed at Google
    const res = await googleSignIn(auth, "203.0.113.62");
    expect(counts(raw)).toMatchObject({ users: 1, google: 1 });
    expect(res.headers.get("location") ?? "").not.toContain("two@example.com");
  });
});

describe("launch controls are enforced inside the auth library, not just in the UI (C-39)", () => {
  const verify = (auth: ReturnType<typeof makeAuth>["auth"], url: string) => auth.handler(new Request(url, { headers: { "cf-connecting-ip": "203.0.113.7" } }));

  it("closed registration: no new accounts by magic link or Google; existing customers still sign in", async () => {
    const { auth, raw } = makeAuth(true, { registration: "closed" });
    await requestLink(auth, "new@example.com");
    expect((await verify(auth, sent[0].url)).headers.get("location")).toMatch(/error=/);
    googleProfile = { sub: "g-closed", email: "newg@example.com", email_verified: true };
    expect((await googleSignIn(auth)).headers.get("location")).toMatch(/\/sign-in\?error=access_denied/);
    expect(counts(raw)).toMatchObject({ users: 0, sessions: 0 });

    const now = new Date().toISOString();
    raw.prepare(`insert into "user" (id, name, email, emailVerified, createdAt, updatedAt) values ('u-old','','old@example.com',1,?,?)`).run(now, now);
    await requestLink(auth, "old@example.com", { ip: "203.0.113.8" });
    expect((await verify(auth, sent[1].url)).headers.get("location")).toMatch(/\/app$/);
  });

  it("invitation-only: only addresses on the access list can register", async () => {
    const { auth, raw } = makeAuth(true, { registration: "invite_only" });
    raw.prepare(`insert into customer_access (email, source, granted_at, granted_by) values ('invited@example.com','admin',?, 'test')`).run(new Date().toISOString());
    await requestLink(auth, "invited@example.com");
    expect((await verify(auth, sent[0].url)).headers.get("location")).toMatch(/\/app$/);
    await requestLink(auth, "uninvited@example.com", { ip: "203.0.113.9" });
    expect((await verify(auth, sent[1].url)).headers.get("location")).toMatch(/error=/);
    expect(counts(raw).users).toBe(1);
  });

  it("private beta: an existing account without access can't start a session", async () => {
    const { auth, raw } = makeAuth(true, { privateBeta: true, registration: "invite_only" });
    const now = new Date().toISOString();
    raw.prepare(`insert into "user" (id, name, email, emailVerified, createdAt, updatedAt) values ('u-1','','member@example.com',1,?,?)`).run(now, now);
    await requestLink(auth, "member@example.com");
    expect((await verify(auth, sent[0].url)).headers.get("location")).toMatch(/error=/);
    expect(counts(raw).sessions).toBe(0);
  });

  it("customer sign-in off or Google off: no session even if the route gate were skipped", async () => {
    const off = makeAuth(true, { customerSignIn: false });
    await requestLink(off.auth, "a@example.com");
    expect((await verify(off.auth, sent[0].url)).headers.get("location")).toMatch(/error=/);
    expect(counts(off.raw).sessions).toBe(0);

    const noGoogle = makeAuth(true, { googleSignIn: false });
    googleProfile = { sub: "g-off", email: "g@example.com", email_verified: true };
    expect((await googleSignIn(noGoogle.auth)).headers.get("location")).toMatch(/error=access_denied/);
    expect(counts(noGoogle.raw).users).toBe(0);
  });
});
