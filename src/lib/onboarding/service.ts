// First-time setup, v2 (founder brief and approval, 2026-12-20). Five steps:
//   1 Profile (personal)  2 Workspace (create or join; plus the person's role at the company)
//   3 Target market       4 Preferences (both saved on the WORKSPACE, owners/admins only)   5 Finish
// Every step is saved on the server and the resume point only moves forward. Nobody gets a second
// workspace, and the free trial goes through the one shared, idempotent grant (maybeGrantTrial), so
// skipping, refreshing or finishing later can never grant it twice.

import { advanceOnboarding, updateProfile, write } from "@/lib/account/preferences";
import { maybeGrantTrial } from "@/lib/credits/trials";
import { hasAccepted, recordAcceptance } from "@/lib/legal/acceptance";
import type { Db } from "@/lib/db/types";
import type { LaunchControls } from "@/lib/launch/controls";
import { canCreateWorkspace } from "@/lib/workspaces/access";
import { fail, type Actor, type Fail } from "@/lib/workspaces/model";
import { saveWorkspacePreferences } from "@/lib/workspaces/preferences";
import { COMPANY_ROLES } from "@/lib/workspaces/preferences-shared";
import { createWorkspace, listMemberships, updateWorkspace, validateWorkspaceInput, type Membership } from "@/lib/workspaces/service";

/** The workspace onboarding is about: the one they own, otherwise the first they joined. */
export const setupWorkspace = (ms: Membership[]) => ms.find((m) => m.role === "owner") ?? ms[0] ?? null;
/** Owners and admins set company details and preferences; members only see them. */
export const canEditSetup = (m: Membership | null) => m?.role === "owner" || m?.role === "admin";

export function cleanCompanyRole(raw: unknown): string | Fail {
  return typeof raw === "string" && (COMPANY_ROLES as readonly string[]).includes(raw) ? raw : fail(400, "Choose your role in the company.");
}

type R = { ok: true; [k: string]: unknown } | Fail;

/** Step 1: name, job title, optional phone. The work email is the sign-in email and isn't changed here. */
export async function saveProfileStep(core: Db, actor: Actor, b: Record<string, unknown>): Promise<R> {
  // The Terms and Privacy Policy must be accepted before the profile (and so the app) is set up.
  if (!(await hasAccepted(core, actor.userId))) {
    if (b.acceptTerms !== true) return fail(400, "Accept the Terms of Service and Privacy Policy to continue.");
    await recordAcceptance(core, actor.userId, "onboarding");
  }
  const r = await updateProfile(core, actor.userId, { fullName: b.fullName, jobTitle: b.jobTitle ?? "", phone: b.phone ?? "" });
  if (!r.ok) return r;
  await advanceOnboarding(core, actor.userId, 2);
  return { ok: true };
}

/** Step 2: create a workspace only if the person belongs to none; otherwise update (owners/admins) or just move on. */
export async function saveWorkspaceStep(core: Db, actor: Actor, b: Record<string, unknown>, controls: LaunchControls): Promise<R> {
  const role = cleanCompanyRole(b.companyRole);
  if (typeof role !== "string") return role;
  const existing = setupWorkspace(await listMemberships(core, actor.userId));
  let workspaceId: string;
  let created = false;
  if (existing) {
    workspaceId = existing.workspace.id;
    // Company details: the owner only (invited admins and members just join).
    if (existing.role === "owner" && b.workspace !== undefined && b.workspace !== null) {
      const input = validateWorkspaceInput(b.workspace, { requirePrimaryUse: false });
      if ("ok" in input) return input;
      if (!input.industry) return fail(400, "Choose an industry.");
      const u = await updateWorkspace(core, actor, workspaceId, { ...input, primaryUse: null });
      if (!u.ok) return u;
    }
  } else {
    if (!(await canCreateWorkspace(core, controls, actor.email))) return fail(403, "Creating workspaces needs an invitation during the private beta.");
    const input = validateWorkspaceInput(b.workspace, { requirePrimaryUse: false });
    if ("ok" in input) return input;
    if (!input.industry) return fail(400, "Choose an industry.");
    const r = await createWorkspace(core, actor, input);
    if (!r.ok) return r;
    workspaceId = r.workspace.id;
    created = true;
    // The fix for the gap found on 2026-12-20: workspaces created here go through the same trial
    // check as every other creation path (it does nothing while trials are off).
    await maybeGrantTrial(core, workspaceId, { id: actor.userId, email: actor.email });
  }
  await write(core, actor.userId, { company_role: role }, 3);
  return { ok: true, workspaceId, created };
}

/** Steps 3 and 4: workspace preferences. Members can't change them; they just move on. */
export async function savePreferencesStep(core: Db, actor: Actor, step: 3 | 4, b: Record<string, unknown>): Promise<R> {
  const m = setupWorkspace(await listMemberships(core, actor.userId));
  if (!m) return fail(400, "Create or join a workspace first.");
  if (canEditSetup(m)) {
    if (step === 3 && (!Array.isArray(b.targetEmirates) || b.targetEmirates.length === 0)) return fail(400, "Choose All UAE or at least one emirate.");
    const r = await saveWorkspacePreferences(
      core,
      actor,
      m.workspace.id,
      step === 3 ? { targetEmirates: b.targetEmirates ?? [] } : { businessTypes: b.businessTypes ?? [], contactLevels: b.contactLevels ?? [], keywords: b.keywords ?? [] },
    );
    if (!r.ok) return r;
  }
  await advanceOnboarding(core, actor.userId, step + 1);
  return { ok: true };
}

export type TrialState = { credits: number; remaining: number; expiresAt: string | null; status: string } | null;

/** What the Finish step may say about the trial: only what the ledger shows for this workspace. */
export async function trialState(core: Db, workspaceId: string): Promise<TrialState> {
  const r = await core
    .prepare("SELECT granted, remaining, expires_at, status FROM credit_lots WHERE workspace_id = ? AND source = 'trial' ORDER BY created_at LIMIT 1")
    .bind(workspaceId)
    .first<{ granted: number; remaining: number; expires_at: string | null; status: string }>();
  return r ? { credits: r.granted, remaining: r.remaining, expiresAt: r.expires_at, status: r.status } : null;
}
