// Restricted workspaces (core/0032, founder approval 2026-12-20). A restricted workspace stays usable
// for sign-in, search, profiles, lists and existing data, but these actions are refused on the server:
// contact reveals, every export (including free re-downloads), credit purchases and new invitations.
// Checked at each action's service boundary; the credit ledger and a database trigger refuse customer
// charges as well, so no path can spend credits while restricted. Suspended stays the stronger state.

import type { Db } from "@/lib/db/types";

export type RestrictedAction = "reveal" | "export" | "purchase" | "invite";

const MESSAGES: Record<RestrictedAction, string> = {
  reveal: "This workspace is restricted, so contact reveals are paused. Contact UAEGTM support.",
  export: "This workspace is restricted, so exports and downloads are paused. Contact UAEGTM support.",
  purchase: "This workspace is restricted, so buying credits is paused. Contact UAEGTM support.",
  invite: "This workspace is restricted, so inviting people is paused. Contact UAEGTM support.",
};

export const restrictionMessage = (a: RestrictedAction) => MESSAGES[a];

/** Reads the restriction fresh from the database (never from the browser). Null when the action may go ahead. */
export async function restrictionBlock(core: Db, workspaceId: string, action: RestrictedAction): Promise<string | null> {
  const r = await core.prepare("SELECT restricted_at FROM workspaces WHERE id = ?").bind(workspaceId).first<{ restricted_at: string | null }>();
  return r?.restricted_at ? MESSAGES[action] : null;
}
