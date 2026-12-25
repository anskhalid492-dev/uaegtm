// The one place that decides what each workspace role may do (C-41, ADR-0006).
// Code asks for a permission, never compares role names. New roles or granular, per-workspace
// permissions later change only this module.

import type { Role } from "./model";

export const PERMISSIONS = [
  "workspace.view",
  "workspace.update",
  "workspace.delete",
  "members.view",
  "members.invite",
  "members.remove",
  "members.change_role",
  "ownership.transfer",
  // Reserved for later phases; granted now so the matrix is decided once.
  "billing.manage",
  "credits.use",
  "credits.view", // shared balance + your own usage
  "credits.view_team", // usage by every member
  "credits.manage_limits", // per-member spending controls (foundation, C-43)
  "usage.export", // download the team usage report as CSV (founder, 2026-12-24): owners and admins
  "lists.manage",
  "exports.create",
  "api_keys.manage",
  "policies.manage", // security policies and integrations (C-81): owners only
  "support.view_all", // every support request of the workspace (members see their own)
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = new Set<Permission>(PERMISSIONS);
const MATRIX: Record<Role, ReadonlySet<Permission>> = {
  owner: ALL,
  admin: new Set<Permission>(["workspace.view", "workspace.update", "members.view", "members.invite", "members.remove", "members.change_role", "credits.use", "credits.view", "credits.view_team", "usage.export", "lists.manage", "exports.create", "api_keys.manage", "support.view_all"]),
  member: new Set<Permission>(["workspace.view", "members.view", "credits.use", "credits.view", "lists.manage", "exports.create"]),
};

/** Authority level: a role may only act on, or grant, roles at or below its own (and owners only by owners). */
const RANK: Record<Role, number> = { member: 1, admin: 2, owner: 3 };

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return Boolean(role && MATRIX[role].has(permission));
}

export function permissionsOf(role: Role): Permission[] {
  return PERMISSIONS.filter((p) => MATRIX[role].has(p));
}

/**
 * May `actor` change `target`'s role to `next`? Owners are never changed or created this way
 * (ownership moves only by transfer), and nobody grants above their own authority.
 */
export function canChangeRole(actor: Role, target: Role, next: Role): boolean {
  if (!can(actor, "members.change_role")) return false;
  if (target === "owner" || next === "owner") return false;
  return RANK[next] <= RANK[actor] && RANK[target] <= RANK[actor];
}

/** May `actor` remove a member with role `target`? Owners can't be removed by others. */
export function canRemove(actor: Role, target: Role): boolean {
  return can(actor, "members.remove") && target !== "owner" && RANK[target] <= RANK[actor];
}

/** Which roles may `actor` give in an invitation? Never owner. */
export function invitableRoles(actor: Role): Role[] {
  if (!can(actor, "members.invite")) return [];
  return (["admin", "member"] as const).filter((r) => RANK[r] <= RANK[actor]);
}

/** Sensitive actions (ownership transfer, workspace deletion) need a recent sign-in. */
export const FRESH_SESSION_MS = 10 * 60 * 1000;
export function isFreshSession(sessionCreatedAt: Date | string, now = new Date()): boolean {
  return now.getTime() - new Date(sessionCreatedAt).getTime() <= FRESH_SESSION_MS;
}
