// Technical limits against abuse (not commercial seat limits, which wait for pricing: O-03).
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export type WorkspaceLimits = {
  workspacesPerPerson: number;
  membersPerWorkspace: number;
  pendingInvitationsPerWorkspace: number;
  invitationsPerHourPerWorkspace: number;
  workspacesCreatedPerDayPerPerson: number;
  resendCooldownSeconds: number;
};

export const DEFAULT_LIMITS: WorkspaceLimits = {
  workspacesPerPerson: 20,
  membersPerWorkspace: 200,
  pendingInvitationsPerWorkspace: 50,
  invitationsPerHourPerWorkspace: 30,
  workspacesCreatedPerDayPerPerson: 5,
  resendCooldownSeconds: 60,
};

const BOUNDS: Record<keyof WorkspaceLimits, [number, number]> = {
  workspacesPerPerson: [1, 1000],
  membersPerWorkspace: [1, 100000],
  pendingInvitationsPerWorkspace: [1, 10000],
  invitationsPerHourPerWorkspace: [1, 10000],
  workspacesCreatedPerDayPerPerson: [1, 1000],
  resendCooldownSeconds: [0, 86400],
};
const KEY = "workspace_limits";

export async function getLimits(core: Db): Promise<WorkspaceLimits> {
  const r = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!r) return DEFAULT_LIMITS;
  const v = validateLimits(JSON.parse(r.value));
  return typeof v === "string" ? DEFAULT_LIMITS : v;
}

export function validateLimits(raw: unknown): WorkspaceLimits | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out = {} as WorkspaceLimits;
  for (const k of Object.keys(DEFAULT_LIMITS) as (keyof WorkspaceLimits)[]) {
    const n = r[k];
    const [lo, hi] = BOUNDS[k];
    if (typeof n !== "number" || !Number.isInteger(n) || n < lo || n > hi) return `${k} must be a whole number from ${lo} to ${hi}.`;
    out[k] = n;
  }
  return out;
}

export async function saveLimits(core: Db, l: WorkspaceLimits, actor: { email: string; ip?: string | null }) {
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(KEY, JSON.stringify(l), at, actor.email),
    auditStatement(core, { actor: actor.email, action: "workspace.limits_changed", targetType: "settings", targetId: KEY, ip: actor.ip, detail: { ...l } }, at),
  ]);
}
