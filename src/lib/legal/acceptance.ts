// Terms of Service and Privacy Policy acceptance (founder, 2026-12-28). The version is the published date of the
// legal texts (LEGAL_UPDATED), so a new text needs a new acceptance. Recorded only for the signed-in person,
// on the server: from the sign-up form's checkbox (the link it sends returns new accounts to setup with the
// version) or from the first setup step. Nobody saves their profile, and so nobody uses the app, without it.
import type { Db } from "@/lib/db/types";
import { LEGAL_UPDATED } from "./details";

export const TERMS_VERSION = LEGAL_UPDATED;
export type AcceptanceMethod = "sign_up" | "onboarding";

export async function hasAccepted(core: Db, userId: string, version = TERMS_VERSION): Promise<boolean> {
  const r = await core.prepare("SELECT 1 AS y FROM terms_acceptances WHERE user_id = ? AND version = ?").bind(userId, version).first<{ y: number }>();
  return Boolean(r);
}

/** Idempotent: a second acceptance of the same version keeps the first record. */
export async function recordAcceptance(core: Db, userId: string, method: AcceptanceMethod, at = new Date(), version = TERMS_VERSION): Promise<void> {
  await core
    .prepare("INSERT INTO terms_acceptances (user_id, version, accepted_at, method) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, version) DO NOTHING")
    .bind(userId, version, at.toISOString(), method)
    .run();
}

/** The version a sign-up link carries back (`?terms=`), accepted only when it is exactly the current one. */
export const acceptedFromSignUp = (raw: unknown) => (Array.isArray(raw) ? raw.at(-1) : raw) === TERMS_VERSION;
