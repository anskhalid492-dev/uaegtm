// Who may get into UAEGTM at all, combined with launch controls (C-39, C-41).
// Platform access: the access list (admin grants and accepted platform invitations).
// Workspace access: a pending, unexpired invitation to, or membership of, an active workspace.
// Workspace access lets someone sign in to join or use THAT workspace only; creating new
// workspaces during private beta / invitation-only needs platform access.

import type { Db } from "@/lib/db/types";
import { normalizeEmail, type LaunchControls } from "@/lib/launch/controls";

export async function hasPlatformAccess(core: Db, email: string): Promise<boolean> {
  return Boolean(await core.prepare("SELECT 1 AS x FROM customer_access WHERE email = ?").bind(normalizeEmail(email)).first());
}

export async function hasWorkspaceAccess(core: Db, email: string, now = new Date()): Promise<boolean> {
  const e = normalizeEmail(email);
  const row = await core
    .prepare(
      `SELECT 1 AS x FROM invitations i JOIN workspaces w ON w.id = i.workspace_id
         WHERE i.email = ? AND i.kind = 'workspace' AND i.status = 'pending' AND i.expires_at > ? AND w.status = 'active'
       UNION ALL
       SELECT 1 FROM workspace_members m JOIN "user" u ON u.id = m.user_id JOIN workspaces w ON w.id = m.workspace_id
         WHERE u.email = ? AND w.status = 'active'
       UNION ALL
       SELECT 1 FROM invitations WHERE email = ? AND kind = 'platform' AND status = 'pending' AND expires_at > ?
       LIMIT 1`,
    )
    .bind(e, now.toISOString(), e, e, now.toISOString())
    .first();
  return Boolean(row);
}

/** Used by launch controls: may this address sign in / register at all? */
export async function hasAnyAccess(core: Db, email: string): Promise<boolean> {
  return (await hasPlatformAccess(core, email)) || (await hasWorkspaceAccess(core, email));
}

/** May this person create a workspace of their own? */
export async function canCreateWorkspace(core: Db, controls: LaunchControls, email: string): Promise<boolean> {
  if (!controls.customerSignIn || controls.maintenance) return false;
  if (controls.registration === "open" && !controls.privateBeta) return true;
  return hasPlatformAccess(core, email);
}
