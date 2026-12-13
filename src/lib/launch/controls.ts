// Launch controls (C-39): one place that decides who may register, sign in and use the customer app.
// Stored in core app_settings, edited in Admin → System → Launch controls, enforced on the server:
// the /api/auth gate, Better Auth database hooks and the customer session reader all call this module.

import { isProduction } from "@/lib/app-env";
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export const REGISTRATION = ["closed", "invite_only", "open"] as const;
export type Registration = (typeof REGISTRATION)[number];
export const LAUNCH_STATUS = ["prelaunch", "private_beta", "public"] as const;
export type LaunchStatus = (typeof LAUNCH_STATUS)[number];

export type LaunchControls = {
  /** Shown to admins; choosing one applies its preset below. */
  status: LaunchStatus;
  /** Master switch: customers can sign in and use existing sessions. */
  customerSignIn: boolean;
  /** Who can create a new account. */
  registration: Registration;
  googleSignIn: boolean;
  magicLinkSignIn: boolean;
  /** Even existing accounts need an entry in the access list. */
  privateBeta: boolean;
  /** Customer app and sign-in show a maintenance message; admin keeps working. */
  maintenance: boolean;
};

export const PRESETS: Record<LaunchStatus, Pick<LaunchControls, "customerSignIn" | "registration" | "privateBeta">> = {
  prelaunch: { customerSignIn: false, registration: "closed", privateBeta: false },
  private_beta: { customerSignIn: true, registration: "invite_only", privateBeta: true },
  public: { customerSignIn: true, registration: "open", privateBeta: false },
};

const KEY = "launch_controls";

/** Used until an admin saves controls: production starts closed, staging/previews open for testing. */
export function defaultControls(env: { APP_ENV?: string }): LaunchControls {
  const base = { googleSignIn: true, magicLinkSignIn: true, maintenance: false };
  return isProduction(env)
    ? { status: "prelaunch", ...PRESETS.prelaunch, ...base }
    : { status: "public", ...PRESETS.public, ...base };
}

export function validateControls(raw: unknown): LaunchControls | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (!LAUNCH_STATUS.includes(r.status as LaunchStatus)) return "Choose a launch status.";
  if (!REGISTRATION.includes(r.registration as Registration)) return "Choose who can register.";
  for (const k of ["customerSignIn", "googleSignIn", "magicLinkSignIn", "privateBeta", "maintenance"] as const) {
    if (typeof r[k] !== "boolean") return `Missing setting: ${k}.`;
  }
  if (r.customerSignIn === true && r.googleSignIn === false && r.magicLinkSignIn === false) return "Turn on at least one sign-in method, or turn customer sign-in off.";
  return {
    status: r.status as LaunchStatus,
    customerSignIn: r.customerSignIn as boolean,
    registration: r.registration as Registration,
    googleSignIn: r.googleSignIn as boolean,
    magicLinkSignIn: r.magicLinkSignIn as boolean,
    privateBeta: r.privateBeta as boolean,
    maintenance: r.maintenance as boolean,
  };
}

export async function getLaunchControls(core: Db, env: { APP_ENV?: string }): Promise<LaunchControls> {
  const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!row) return defaultControls(env);
  const v = validateControls(JSON.parse(row.value));
  // A stored value that no longer validates fails closed, never open.
  return typeof v === "string" ? { ...defaultControls({ APP_ENV: "production" }) } : v;
}

export async function saveLaunchControls(core: Db, c: LaunchControls, actor: { email: string; ip?: string | null }) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(c), at, actor.email),
    auditStatement(core, { actor: actor.email, action: "launch.controls_changed", targetType: "settings", targetId: KEY, ip: actor.ip, detail: { ...c } }, at),
  ]);
}

// ---------- decisions (pure) ----------

export type AuthPathKind = "magic_link" | "google" | "sign_out" | "session" | "other";

/** Classifies a Better Auth path (after /api/auth). */
export function classifyAuthPath(path: string): AuthPathKind {
  if (path === "/sign-in/magic-link" || path === "/magic-link/verify") return "magic_link";
  if (path === "/sign-in/social" || path.startsWith("/callback/google") || path === "/link-social") return "google";
  if (path === "/sign-out") return "sign_out";
  if (["/get-session", "/list-sessions", "/revoke-session", "/revoke-sessions", "/revoke-other-sessions"].includes(path)) return "session";
  return "other";
}

export type GateResult = { ok: true } | { ok: false; status: 403 | 503; reason: "maintenance" | "closed" | "method_off" };

/** Route-level gate for /api/auth/*. Signing out always works, so nobody gets stuck signed in. */
export function gateAuthPath(c: LaunchControls, path: string): GateResult {
  const kind = classifyAuthPath(path);
  if (kind === "sign_out") return { ok: true };
  if (c.maintenance) return { ok: false, status: 503, reason: "maintenance" };
  if (!c.customerSignIn) return { ok: false, status: 403, reason: "closed" };
  if (kind === "magic_link" && !c.magicLinkSignIn) return { ok: false, status: 403, reason: "method_off" };
  if (kind === "google" && !c.googleSignIn) return { ok: false, status: 403, reason: "method_off" };
  return { ok: true };
}

/** May this address get an account / keep using one? `exists`: an account already exists. */
export function emailAllowed(c: LaunchControls, a: { exists: boolean; hasAccess: boolean }): boolean {
  if (!c.customerSignIn || c.maintenance) return false;
  if (c.privateBeta && !a.hasAccess) return false;
  if (a.exists) return true;
  return c.registration === "open" || (c.registration === "invite_only" && a.hasAccess);
}

/** True when some addresses can't get in, so the sign-in page shouldn't promise an email. */
export const isGated = (c: LaunchControls) => c.privateBeta || c.registration !== "open";

// ---------- access list ----------

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function hasAccess(core: Db, email: string): Promise<boolean> {
  return Boolean(await core.prepare("SELECT 1 AS x FROM customer_access WHERE email = ?").bind(normalizeEmail(email)).first());
}

export type AccessRow = { email: string; source: "admin" | "invitation"; note: string | null; granted_at: string; granted_by: string };

export async function listAccess(core: Db): Promise<AccessRow[]> {
  const { results } = await core.prepare("SELECT email, source, note, granted_at, granted_by FROM customer_access ORDER BY granted_at DESC").all<AccessRow>();
  return results;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function grantAccess(core: Db, rawEmail: string, note: string | null, actor: { email: string; ip?: string | null }): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  if (!EMAIL.test(email) || email.length > 254) return { ok: false, error: "Enter a valid email address." };
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO customer_access (email, source, note, granted_at, granted_by) VALUES (?, 'admin', ?, ?, ?) ON CONFLICT (email) DO UPDATE SET note = excluded.note").bind(email, note?.trim().slice(0, 200) || null, at, actor.email),
    auditStatement(core, { actor: actor.email, action: "launch.access_granted", targetType: "customer_access", targetId: email, ip: actor.ip, detail: {} }, at),
  ]);
  return { ok: true };
}

export async function revokeAccess(core: Db, rawEmail: string, actor: { email: string; ip?: string | null }) {
  const email = normalizeEmail(rawEmail);
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM customer_access WHERE email = ?").bind(email),
    auditStatement(core, { actor: actor.email, action: "launch.access_revoked", targetType: "customer_access", targetId: email, ip: actor.ip, detail: {} }, at),
  ]);
}
