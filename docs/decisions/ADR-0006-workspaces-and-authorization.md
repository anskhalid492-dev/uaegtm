# ADR-0006: Workspaces, roles and authorization

Status: **Confirmed** (founder, 2026-12-13; C-41) · Phase 2.3 · Builds on C-38 (customer auth), C-39 (launch controls), C-40 (account linking)

## Context
Customers work in teams. Credits, subscriptions, saved lists and searches, unlocked contacts, exports, usage, billing details, preferences and (later) API credentials must belong to a **workspace**, not to a person, so a company keeps its data when people come and go. The founder approved: our own workspace system (not Better Auth's organization plugin), multi-workspace membership, a required workspace at first sign-in, and no seat limits until pricing is decided.

## Decision
1. **Workspace is the tenant.** Core D1 tables `workspaces`, `workspace_members`, `invitations`, `customer_profiles`, `workspace_events`, `admin_notes` (migration 0008). Every future customer-owned table carries `workspace_id` (CLAUDE.md §7) and is reached only through the workspace context below.
2. **One authorization layer** (`src/lib/workspaces/authz.ts`): roles map to named permissions (`members.invite`, `ownership.transfer`, `billing.manage`…); code asks `can(role, permission)` and `canAssign(actor, target, newRole)`, never compares role names. Future granular or custom roles change only this module.
3. **Rules:** owner > admin > member. Admins can't change, remove or create owners and can't grant beyond their own level. Ownership transfer needs a typed confirmation **and** a session started in the last 10 minutes. Deleting a workspace needs the owner, the typed name and a fresh session.
4. **Last-owner rule in the database:** triggers abort any delete or role change that would leave an active workspace without an owner, so concurrent requests can't bypass it.
5. **Workspace context per request:** the server resolves the active workspace from the customer's remembered choice (`customer_profiles.last_workspace_id`), then **re-checks membership and workspace status on every request**. Workspace ids sent by the browser are only hints; switching validates membership. Removed members, suspended and deleted workspaces lose access on the next request.
6. **Invitations share one table** with `kind`: `workspace` (join a workspace with a role) or `platform` (private-beta access, sent by admins). Both are single-use (hashed token, conditional update), expire after 7 days, are rate-limited, and can only be accepted by a signed-in customer whose **verified** email equals the invited address.
7. **Launch controls always win.** Customer sign-in off or maintenance blocks everything. In private beta / invitation-only, a pending or accepted workspace invitation lets that person sign in **only to join that workspace**: creating new workspaces needs platform access (the access list) or open registration. A workspace invitation never grants platform-wide access.
8. **Technical limits** (configurable in admin, not commercial seat limits): workspaces per person, members per workspace, pending invitations per workspace, invitations per hour, resend cool-down.
9. **Admin:** Customers and Workspaces sections; suspension blocks the workspace in the backend context resolver; internal notes; every admin action audit-logged; no impersonation.

## Consequences
- More code than the plugin, all covered by tests (permission matrix, invitation lifecycle, last-owner under concurrency, cross-workspace isolation).
- Better Auth stays responsible only for identity and sessions.
