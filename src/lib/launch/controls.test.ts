import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import {
  classifyAuthPath,
  defaultControls,
  emailAllowed,
  gateAuthPath,
  getLaunchControls,
  grantAccess,
  hasAccess,
  isGated,
  PRESETS,
  revokeAccess,
  saveLaunchControls,
  validateControls,
  type LaunchControls,
} from "./controls";

const open: LaunchControls = { status: "public", ...PRESETS.public, googleSignIn: true, magicLinkSignIn: true, maintenance: false };
const admin = { email: "support@munchreach.com" };

describe("launch controls (C-39)", () => {
  it("production starts closed; staging and previews start open", () => {
    expect(defaultControls({ APP_ENV: "production" })).toMatchObject({ status: "prelaunch", customerSignIn: false, registration: "closed" });
    expect(defaultControls({ APP_ENV: "staging" })).toMatchObject({ customerSignIn: true, registration: "open" });
    expect(defaultControls({})).toMatchObject({ customerSignIn: true }); // unknown env = development
  });

  it("validates input and refuses having sign-in on with no method", () => {
    expect(validateControls({ ...open, status: "soon" })).toBeTypeOf("string");
    expect(validateControls({ ...open, registration: "everyone" })).toBeTypeOf("string");
    expect(validateControls({ ...open, maintenance: "yes" })).toBeTypeOf("string");
    expect(validateControls({ ...open, googleSignIn: false, magicLinkSignIn: false })).toBeTypeOf("string");
    expect(validateControls({ ...open, customerSignIn: false, googleSignIn: false, magicLinkSignIn: false })).toMatchObject({ customerSignIn: false });
  });

  it("route gate: sign-out always works; maintenance and closed block everything else; methods switch independently", () => {
    expect(gateAuthPath({ ...open, maintenance: true }, "/sign-out")).toEqual({ ok: true });
    expect(gateAuthPath({ ...open, maintenance: true }, "/get-session")).toMatchObject({ ok: false, status: 503 });
    expect(gateAuthPath({ ...open, customerSignIn: false }, "/sign-in/magic-link")).toMatchObject({ ok: false, status: 403, reason: "closed" });
    expect(gateAuthPath({ ...open, customerSignIn: false }, "/callback/google")).toMatchObject({ ok: false, reason: "closed" });
    expect(gateAuthPath({ ...open, magicLinkSignIn: false }, "/magic-link/verify")).toMatchObject({ ok: false, reason: "method_off" });
    expect(gateAuthPath({ ...open, magicLinkSignIn: false }, "/sign-in/social")).toEqual({ ok: true });
    expect(gateAuthPath({ ...open, googleSignIn: false }, "/callback/google")).toMatchObject({ ok: false, reason: "method_off" });
    expect(gateAuthPath(open, "/anything-else")).toEqual({ ok: true });
    expect(classifyAuthPath("/link-social")).toBe("google");
  });

  it("who may get in: registration modes, private beta and existing accounts", () => {
    const yes = { exists: false, hasAccess: true };
    const no = { exists: false, hasAccess: false };
    expect(emailAllowed(open, no)).toBe(true);
    expect(emailAllowed({ ...open, registration: "closed" }, no)).toBe(false);
    expect(emailAllowed({ ...open, registration: "closed" }, { exists: true, hasAccess: false })).toBe(true); // existing customers keep access
    expect(emailAllowed({ ...open, registration: "invite_only" }, no)).toBe(false);
    expect(emailAllowed({ ...open, registration: "invite_only" }, yes)).toBe(true);
    expect(emailAllowed({ ...open, privateBeta: true }, { exists: true, hasAccess: false })).toBe(false);
    expect(emailAllowed({ ...open, privateBeta: true }, { exists: true, hasAccess: true })).toBe(true);
    expect(emailAllowed({ ...open, customerSignIn: false }, { exists: true, hasAccess: true })).toBe(false);
    expect(emailAllowed({ ...open, maintenance: true }, { exists: true, hasAccess: true })).toBe(false);
    expect(isGated(open)).toBe(false);
    expect(isGated({ ...open, ...PRESETS.private_beta })).toBe(true);
  });

  it("stores controls with an audit entry; a corrupt stored value fails closed", async () => {
    const db = createTestDb("core");
    expect(await getLaunchControls(db, { APP_ENV: "staging" })).toMatchObject({ customerSignIn: true });
    await saveLaunchControls(db, { ...open, ...PRESETS.private_beta, status: "private_beta" }, admin);
    expect(await getLaunchControls(db, { APP_ENV: "staging" })).toMatchObject({ status: "private_beta", registration: "invite_only", privateBeta: true });
    expect(db.raw.prepare(`SELECT action FROM admin_audit_log`).all()).toEqual([{ action: "launch.controls_changed" }]);
    db.raw.prepare(`UPDATE app_settings SET value = '{"status":"public"}' WHERE key = 'launch_controls'`).run();
    expect(await getLaunchControls(db, { APP_ENV: "staging" })).toMatchObject({ customerSignIn: false, registration: "closed" });
  });

  it("access list: normalised emails, validated, audited, revocable", async () => {
    const db = createTestDb("core");
    expect(await grantAccess(db, "not-an-email", null, admin)).toMatchObject({ ok: false });
    expect(await grantAccess(db, "  Beta.User@Agency.AE ", "Agency pilot", admin)).toEqual({ ok: true });
    expect(await hasAccess(db, "beta.user@agency.ae")).toBe(true);
    expect(await hasAccess(db, "BETA.USER@agency.ae")).toBe(true);
    await revokeAccess(db, "beta.user@agency.ae", admin);
    expect(await hasAccess(db, "beta.user@agency.ae")).toBe(false);
    expect((db.raw.prepare(`SELECT action FROM admin_audit_log ORDER BY rowid`).all() as { action: string }[]).map((r) => r.action)).toEqual(["launch.access_granted", "launch.access_revoked"]);
  });
});
