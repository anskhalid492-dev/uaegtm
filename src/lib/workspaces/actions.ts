// Customer workspace actions (C-41): one validated entry point behind POST /api/app/actions.
// The route handles the session, same-origin and launch controls; this module validates the body
// and calls the service, which re-checks membership, role and workspace status every time.

import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { actionAllowed, connectSlack, disconnectSlack, getPolicy, policyMessage, testSlack, updatePolicy, type Poster } from "./policies";
import { createSavedSearch, deleteSavedSearch, listSavedSearches, renameSavedSearch, setSavedSearchVisibility, updateSavedSearch, type SavedSearchProduct } from "@/lib/searches/saved";
import type { Db } from "@/lib/db/types";
import type { LaunchControls } from "@/lib/launch/controls";
import { addNote, applyToRecords, deleteNote, editNote, getLead, trackLeads, untrackLeads, updateLeads, type LeadChange } from "@/lib/leads/service";
import { maybeGrantTrial } from "@/lib/credits/trials";
import type { BillingDeps } from "@/lib/billing/core";
import { startCheckout, type Limiter } from "@/lib/billing/orders";
import { canCreateWorkspace } from "./access";
import { savePreferencesStep, saveProfileStep, saveWorkspaceStep } from "@/lib/onboarding/service";
import { saveWorkspacePreferences } from "./preferences";
import { restrictionMessage } from "./restrictions";
import { completeOnboarding, skipOnboarding, updateNotifications, updatePreferences, updateProfile, updateTimePrefs } from "@/lib/account/preferences";
import { memberLimitValid } from "@/lib/credits/ledger";
import { setMemberSpending, setOwnerLimit } from "@/lib/credits/spending-limits";
import type { Vocabulary } from "@/lib/habibi/interpret";
import { deleteResearch, saveProfile, saveResearch } from "@/lib/habibi/research-store";
import { confirmExport, previewExport, type ExportDeps } from "@/lib/b2b/exports";
import { confirmSheetsExport, disconnectSheets, pickedSpreadsheet, retrySheetsExport, sheetsStatus, type SheetsServiceDeps } from "@/lib/integrations/google/service";
import { creditFail } from "@/lib/credits/model";
import { confirmReveal, contactFieldViews, previewReveal, REF as REVEAL_REF, type RevealDeps } from "@/lib/b2b/reveals";
import { addItems, createList, deleteList, removeItems, renameList, setListVisibility, setSaved, type Exists } from "@/lib/lists/service";
import { acceptInvitation, inviteToWorkspace, resendWorkspaceInvitation, revokeWorkspaceInvitation, type InvitationRow } from "./invitations";
import { fail, ROLES, type Actor, type Fail, type Role } from "./model";
import {
  authorize,
  changeRole,
  createWorkspace,
  deleteWorkspace,
  getMembership,
  leaveWorkspace,
  removeMember,
  setFullName,
  switchWorkspace,
  transferOwnership,
  updateWorkspace,
  validateWorkspaceInput,
} from "./service";

export type ActionDeps = {
  controls: LaunchControls;
  sessionCreatedAt: Date | string;
  /** Sends the invitation email (or records it in the local test outbox). */
  sendInvitation: (invitation: InvitationRow, token: string, workspaceName: string, inviterName: string | null) => Promise<void>;
  /** Lists: which records are available to add (published, visible, not suppressed). Built lazily by the route. */
  listsExists?: () => Promise<Exists>;
  /** Reveals: product databases, contact keys and the privacy service. Built lazily by the route; fails closed. */
  revealDeps?: () => Promise<RevealDeps>;
  /** Export dependencies: reveal deps plus local business data, whole-result search and snapshots. */
  exportDeps?: () => Promise<ExportDeps>;
  /** Google Sheets (C-91): this environment's OAuth client, queue and KV. */
  sheets?: () => Promise<SheetsServiceDeps>;
  /** Billing (Phase 4.1, test mode only): providers from Worker secrets and the request origin. */
  billing?: () => Promise<{ deps: BillingDeps & { checkoutLimiter?: Limiter }; origin: string }>;
  /** Integrations (C-81): the Worker secrets that encrypt a Slack address, and the HTTP client. */
  integrations?: () => Promise<{ env: PrivacyKeyEnv; fetcher?: Poster }>;
  /** Habibi research (2026-12-24): the values the searches accept, to re-check saved suggestions. */
  vocabulary?: () => Promise<Vocabulary>;
};

export type ActionResult = { ok: true; [k: string]: unknown } | Fail;

const str = (v: unknown, max = 200) => (typeof v === "string" && v.length <= max ? v : "");
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : "");
const role = (v: unknown): Role | null => ((ROLES as readonly string[]).includes(v as string) ? (v as Role) : null);

export async function runAction(core: Db, actor: Actor, raw: unknown, deps: ActionDeps): Promise<ActionResult> {
  if (!raw || typeof raw !== "object") return fail(400, "Invalid request.");
  const b = raw as Record<string, unknown>;
  const ws = id(b.workspaceId);

  switch (b.action) {
    case "onboard": {
      // Name always; a workspace only when this person may create one (invited people join instead).
      const n = await setFullName(core, actor.userId, b.fullName);
      if (!n.ok) return n;
      if (b.workspace === undefined || b.workspace === null) return { ok: true };
      if (!(await canCreateWorkspace(core, deps.controls, actor.email))) return fail(403, "Creating workspaces needs an invitation during the private beta.");
      const input = validateWorkspaceInput(b.workspace, { requirePrimaryUse: true });
      if ("ok" in input) return input;
      const r = await createWorkspace(core, actor, input);
      if (r.ok) await maybeGrantTrial(core, r.workspace.id, { id: actor.userId, email: actor.email }); // off until enabled (C-43)
      return r.ok ? { ok: true, workspaceId: r.workspace.id } : r;
    }
    // ---------- personal profile, preferences and first-time setup (core/0025) ----------
    case "profile.update":
      return updateProfile(core, actor.userId, { fullName: b.fullName, jobTitle: b.jobTitle, phone: b.phone });
    case "notifications.update":
      return updateNotifications(core, actor.userId, { lowCredits: b.lowCredits, team: b.team, purchases: b.purchases, spending: b.spending });
    case "time.update":
      return updateTimePrefs(core, actor.userId, { timezone: b.timezone, dateFormat: b.dateFormat, timeFormat: b.timeFormat });
    case "policy.update":
      return updatePolicy(core, actor, ws, { inviteDomains: b.inviteDomains, exportsAdminsOnly: b.exportsAdminsOnly, revealsAdminsOnly: b.revealsAdminsOnly, lowCreditThreshold: b.lowCreditThreshold });
    case "slack.connect":
    case "slack.test": {
      if (!deps.integrations) return fail(400, "Integrations aren't available here.");
      const { env, fetcher } = await deps.integrations();
      return b.action === "slack.connect" ? connectSlack(core, env, actor, ws, b.url, b.events) : testSlack(core, env, actor, ws, fetcher);
    }
    case "slack.disconnect":
      return disconnectSlack(core, actor, ws);
    case "preferences.update":
      return updatePreferences(core, actor.userId, { defaultSearch: b.defaultSearch, pageSize: b.pageSize });
    // ---------- first-time setup v2 (src/lib/onboarding) ----------
    case "onboarding.profile":
      return saveProfileStep(core, actor, b);
    case "onboarding.workspace":
      return saveWorkspaceStep(core, actor, b, deps.controls);
    case "onboarding.market":
      return savePreferencesStep(core, actor, 3, b);
    case "onboarding.preferences":
      return savePreferencesStep(core, actor, 4, b);
    case "onboarding.skip":
      return skipOnboarding(core, actor.userId);
    case "workspace_preferences.update":
      return saveWorkspacePreferences(core, actor, ws, { targetEmirates: b.targetEmirates, businessTypes: b.businessTypes, contactLevels: b.contactLevels, keywords: b.keywords });
    case "onboarding.complete":
      return completeOnboarding(core, actor.userId);
    // ---------- member spending limits (owners; credits.manage_limits) ----------
    case "credits.set_member_limit": {
      const a = await authorize(core, actor, ws, "credits.manage_limits");
      if (!a.ok) return a;
      const target = await getMembership(core, id(b.userId), ws);
      if (!target) return fail(404, "That person isn't in this workspace.");
      const v = { spendingEnabled: b.spendingEnabled === true, monthlyLimit: b.monthlyLimit === null || b.monthlyLimit === "" || b.monthlyLimit === undefined ? null : Number(b.monthlyLimit) };
      if (!memberLimitValid(v)) return fail(400, "Enter a whole number of credits, or leave it empty for no limit.");
      // Limit, history row and workspace activity in one batch (spending-limits.ts).
      return setMemberSpending(core, ws, id(b.userId), actor.userId, v);
    }
    // ---------- Habibi research (saved reports and targeting profiles; private to their author) ----------
    case "research.save":
    case "research.save_profile":
    case "research.delete": {
      const a = await authorize(core, actor, ws, "workspace.view");
      if (!a.ok) return a;
      if (b.action === "research.delete") return deleteResearch(core, ws, actor.userId, id(b.researchId));
      if (!deps.vocabulary) return fail(400, "Research isn't available here.");
      const v = await deps.vocabulary();
      if (b.action === "research.save") return saveResearch(core, v, ws, actor.userId, { id: b.researchId ? id(b.researchId) : undefined, title: str(b.title, 200), prompt: str(b.prompt, 600), report: b.report });
      return saveProfile(core, v, ws, actor.userId, id(b.researchId), b.profile);
    }
    // ---------- workspace monthly limit (the owner's own, beside the UAEGTM admin cap) ----------
    case "credits.set_workspace_limit": {
      const a = await authorize(core, actor, ws, "credits.manage_limits");
      if (!a.ok) return a;
      return setOwnerLimit(core, ws, actor.userId, b.monthlyLimit);
    }
    case "create_workspace": {
      if (!(await canCreateWorkspace(core, deps.controls, actor.email))) return fail(403, "Creating workspaces needs an invitation during the private beta.");
      const input = validateWorkspaceInput(b.workspace, { requirePrimaryUse: true });
      if ("ok" in input) return input;
      const r = await createWorkspace(core, actor, input);
      if (r.ok) await maybeGrantTrial(core, r.workspace.id, { id: actor.userId, email: actor.email }); // off until enabled (C-43)
      return r.ok ? { ok: true, workspaceId: r.workspace.id } : r;
    }
    case "switch_workspace":
      return switchWorkspace(core, actor, ws);
    case "update_workspace": {
      const input = validateWorkspaceInput(b.workspace, { requirePrimaryUse: false });
      if ("ok" in input) return input;
      return updateWorkspace(core, actor, ws, input);
    }
    case "delete_workspace":
      return deleteWorkspace(core, actor, ws, str(b.confirmName, 100), deps.sessionCreatedAt);
    case "invite": {
      const r = role(b.role);
      if (!r || r === "owner") return fail(400, "Choose Admin or Member.");
      const res = await inviteToWorkspace(core, actor, ws, str(b.email, 254), r);
      if (!res.ok) return res;
      const m = await getMembership(core, actor.userId, ws);
      await deps.sendInvitation(res.invitation, res.token, m!.workspace.name, await inviterName(core, actor.userId));
      return { ok: true, invitationId: res.invitation.id };
    }
    case "resend_invitation": {
      const res = await resendWorkspaceInvitation(core, actor, ws, id(b.invitationId));
      if (!res.ok) return res;
      const m = await getMembership(core, actor.userId, ws);
      await deps.sendInvitation(res.invitation, res.token, m!.workspace.name, await inviterName(core, actor.userId));
      return { ok: true };
    }
    case "revoke_invitation":
      return revokeWorkspaceInvitation(core, actor, ws, id(b.invitationId));
    case "change_role": {
      const r = role(b.role);
      if (!r) return fail(400, "Choose a role.");
      return changeRole(core, actor, ws, id(b.userId), r);
    }
    case "remove_member":
      return removeMember(core, actor, ws, id(b.userId));
    case "leave_workspace":
      return leaveWorkspace(core, actor, ws);
    case "transfer_ownership":
      return transferOwnership(core, actor, ws, id(b.userId), b.confirm === true, deps.sessionCreatedAt);
    case "accept_invitation": {
      const token = str(b.token, 100);
      const invitationId = id(b.invitationId);
      if (!token && !invitationId) return fail(400, "Invalid invitation.");
      const r = await acceptInvitation(core, actor, token ? { token } : { id: invitationId });
      return r.ok ? { ok: true, workspaceId: r.workspaceId } : r;
    }
    // ---------- saved items and lists (src/lib/lists) ----------
    case "list.create":
      return createList(core, actor, ws, { name: b.name, kind: b.kind, visibility: b.visibility });
    case "list.rename":
      return renameList(core, actor, ws, id(b.listId), b.name);
    case "list.set_visibility":
      return setListVisibility(core, actor, ws, id(b.listId), b.visibility);
    case "list.delete":
      return deleteList(core, actor, ws, id(b.listId));
    case "list.add": {
      if (!deps.listsExists) return fail(400, "Lists aren't available here.");
      return addItems(core, actor, ws, id(b.listId), b.refs, await deps.listsExists());
    }
    // Lead management (P-22): changes go through the lead service, which re-checks access per lead.
    case "lead.track":
      return trackLeads(core, actor, ws, b.refs);
    case "lead.untrack":
      return untrackLeads(core, actor, ws, b.leadIds);
    case "lead.update": {
      const change: LeadChange = {};
      if ("status" in b) change.status = b.status;
      if ("ownerId" in b) change.ownerId = b.ownerId;
      if ("followUpOn" in b) change.followUpOn = b.followUpOn;
      const versions = b.versions && typeof b.versions === "object" ? (b.versions as Record<string, number>) : undefined;
      return updateLeads(core, actor, ws, b.leadIds, change, versions);
    }
    case "lead.apply": {
      const change: LeadChange = {};
      if ("status" in b) change.status = b.status;
      if ("ownerId" in b) change.ownerId = b.ownerId;
      if ("followUpOn" in b) change.followUpOn = b.followUpOn;
      return applyToRecords(core, actor, ws, b.refs, change);
    }
    case "lead.get":
      return getLead(core, actor, ws, id(b.leadId));
    case "lead.note_add":
      return addNote(core, actor, ws, id(b.leadId), b.body);
    case "lead.note_edit":
      return editNote(core, actor, ws, id(b.noteId), b.body);
    case "lead.note_delete":
      return deleteNote(core, actor, ws, id(b.noteId));
    case "list.remove":
      return removeItems(core, actor, ws, id(b.listId), b.refs);
    case "item.save":
    case "item.unsave": {
      if (!deps.listsExists) return fail(400, "Lists aren't available here.");
      return setSaved(core, actor, ws, b.ref, b.action === "item.save", await deps.listsExists());
    }
    // ---------- saved searches (src/lib/searches/saved.ts, C-71) ----------
    case "saved_search.list":
      return listSavedSearches(core, actor, ws, b.product === undefined ? undefined : (b.product as SavedSearchProduct));
    case "saved_search.create":
      return createSavedSearch(core, actor, ws, { name: b.name, product: b.product, params: b.params, sort: b.sort, visibility: b.visibility });
    case "saved_search.rename":
      return renameSavedSearch(core, actor, ws, id(b.searchId), b.name);
    case "saved_search.update":
      return updateSavedSearch(core, actor, ws, id(b.searchId), { params: b.params, sort: b.sort });
    case "saved_search.set_visibility":
      return setSavedSearchVisibility(core, actor, ws, id(b.searchId), b.visibility);
    case "saved_search.delete":
      return deleteSavedSearch(core, actor, ws, id(b.searchId));
    // ---------- contact reveals (src/lib/b2b/reveals.ts) ----------
    case "reveal.preview":
    case "reveal.confirm": {
      const a = await authorize(core, actor, ws, "credits.use");
      if (!a.ok) return a;
      // Security policy (C-81): the workspace may limit reveals to owners and admins.
      if (!actionAllowed(await getPolicy(core, ws), a.context.role, "reveal")) return fail(403, policyMessage("reveal"));
      // Restricted workspaces (core/0032): no new reveals; already unlocked values stay viewable (reveal.values).
      if (a.context.workspace.restricted_at) return fail(403, restrictionMessage("reveal"));
      if (!deps.revealDeps) return fail(400, "Reveals aren't available here.");
      const rd = await deps.revealDeps();
      const sel = { refs: b.refs, fields: b.fields };
      const r = b.action === "reveal.preview" ? await previewReveal(rd, ws, sel) : await confirmReveal(rd, ws, actor.userId, sel, b.token, b.idempotencyKey);
      if (!r.ok) return { ok: false, status: (r.status === 402 ? 409 : r.status) as Fail["status"], error: r.message, code: r.code, ...("quote" in r && r.quote ? { quote: r.quote } : {}) } as Fail;
      return r as ActionResult;
    }
    case "reveal.values": {
      // Full values of the contact fields this workspace has already unlocked, for the rows on screen.
      // Read only: nothing is charged or unlocked here, locked fields are never returned (not even
      // masked), and the same suppression check as a profile runs per record (fails closed).
      const a = await authorize(core, actor, ws, "workspace.view");
      if (!a.ok) return a;
      if (!deps.revealDeps) return fail(400, "Reveals aren't available here.");
      const refs = Array.isArray(b.refs) ? [...new Set(b.refs.filter((r): r is string => typeof r === "string" && REVEAL_REF.test(r)))] : [];
      if (refs.length === 0 || refs.length > 100) return fail(400, "Choose between 1 and 100 records.");
      const rd = await deps.revealDeps();
      const values: Record<string, { email?: string; phone?: string; emailStatus?: string }> = {};
      try {
        const views = await Promise.all(refs.map((r) => contactFieldViews(rd, ws, r)));
        refs.forEach((r, i) => {
          for (const v of views[i])
            if (v.state === "unlocked") {
              (values[r] ??= {})[v.field] = v.value;
              if (v.field === "email" && v.verification) values[r].emailStatus = v.verification;
            }
        });
      } catch {
        return fail(409, "Contact details are temporarily unavailable. Try again shortly.");
      }
      return { ok: true, values };
    }
    case "export.preview":
    case "export.confirm": {
      // Membership, the exports.create permission, switches, limits and suppression are all checked
      // inside the export service (src/lib/b2b/exports.ts).
      if (!deps.exportDeps) return fail(400, "Exports aren't available here.");
      const rd = await deps.exportDeps();
      const sel = { kind: b.kind, fields: b.fields, listId: b.listId, refs: b.refs, search: b.search, snapshot: b.snapshot };
      const r = b.action === "export.preview" ? await previewExport(rd, actor, ws, sel) : await confirmExport(rd, actor, ws, sel, b.token, b.idempotencyKey);
      if (!r.ok) return { ok: false, status: (r.status === 402 ? 409 : r.status === 410 ? 409 : r.status) as Fail["status"], error: r.message, code: r.code, ...("quote" in r && r.quote ? { quote: r.quote } : {}) } as Fail;
      return r as ActionResult;
    }
    case "sheets.status": {
      if (!deps.sheets) return { ok: true, available: false, reason: "Google Sheets isn't available here.", connection: { connected: false, email: null, since: null, problem: null } };
      const r = await sheetsStatus(await deps.sheets(), actor, ws);
      if (!r.ok) return { ok: false, status: r.status as Fail["status"], error: r.message, code: r.code } as Fail;
      return r as ActionResult;
    }
    case "sheets.export.confirm":
    case "sheets.retry":
    case "sheets.disconnect":
    case "sheets.picked": {
      if (!deps.sheets) return fail(400, "Google Sheets isn't available here.");
      const sd = await deps.sheets();
      const r =
        b.action === "sheets.export.confirm"
          ? deps.exportDeps
            ? await confirmSheetsExport(sd, await deps.exportDeps(), actor, ws, b)
            : creditFail("invalid", "Exports aren't available here.")
          : b.action === "sheets.retry"
            ? await retrySheetsExport(sd, actor, ws, b.exportId)
            : b.action === "sheets.disconnect"
              ? await disconnectSheets(sd, actor, ws)
              : await pickedSpreadsheet(sd, actor, ws, b.pickId);
      if (!r.ok) return { ok: false, status: (r.status === 402 || r.status === 410 ? 409 : r.status === 503 ? 409 : r.status) as Fail["status"], error: r.message, code: r.code, ...("quote" in r && r.quote ? { quote: r.quote } : {}) } as Fail;
      return r as ActionResult;
    }
    case "billing.checkout": {
      // Owner-only (billing.manage), gated, rate limited and test mode only: all inside startCheckout.
      if (!deps.billing) return fail(400, "Payments aren't available here.");
      const bd = await deps.billing();
      const r = await startCheckout(bd.deps, { actor }, ws, { packId: b.packId, addonPackId: b.addonPackId, idempotencyKey: b.idempotencyKey }, bd.origin);
      if (!r.ok) return { ok: false, status: r.status as Fail["status"], error: r.error, code: r.code } as Fail;
      // The customer sees only "redirecting to payment"; credits appear after verification (P4-1).
      return { ok: true, orderId: r.orderId, url: r.url };
    }
    default:
      return fail(400, "Unknown action.");
  }
}

async function inviterName(core: Db, userId: string): Promise<string | null> {
  const u = await core.prepare(`SELECT name FROM "user" WHERE id = ?`).bind(userId).first<{ name: string }>();
  return u?.name?.trim() || null;
}
