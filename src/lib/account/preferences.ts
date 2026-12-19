// Personal profile extras, preferences and first-time setup progress (migration core/0025).
// Personal only: one row per customer, never readable by other workspace members. Workspace facts
// (name, website, industry, size, logo) stay on the workspace. Onboarding answers are preferences
// for suggestions, never access restrictions.

import { parsePhoneNumberFromString } from "libphonenumber-js/min";
import type { Db } from "@/lib/db/types";
import { fail, type Fail } from "@/lib/workspaces/model";
import { setFullName } from "@/lib/workspaces/service";

import { ALL_UAE, DATE_FORMATS, DEFAULT_SEARCHES, DEFAULT_TIME, OBJECTIVES, PAGE_SIZE_CHOICES, TIMEZONES, type DateFormat, type DefaultSearch, type Objective, type TimeFormat, type TimePrefs, type Timezone } from "./preferences-shared";
export { ALL_UAE, DEFAULT_SEARCHES, OBJECTIVES, PAGE_SIZE_CHOICES, type DefaultSearch, type Objective } from "./preferences-shared";

export const ONBOARDING_STEPS = 5;

export type Preferences = {
  jobTitle: string | null;
  phone: string | null;
  hasAvatar: boolean;
  defaultSearch: DefaultSearch | null;
  pageSize: number | null;
  objectives: Objective[];
  /** ["ALL"] for all of the UAE, emirate codes otherwise, [] when skipped. */
  targetEmirates: string[];
  onboardingStep: number;
  onboardingCompletedAt: string | null;
  notify: { lowCredits: boolean; team: boolean; purchases: boolean };
  time: TimePrefs;
};

type Row = {
  job_title: string | null;
  phone: string | null;
  avatar_key: string | null;
  default_search: DefaultSearch | null;
  page_size: number | null;
  objectives: string | null;
  target_emirates: string | null;
  onboarding_step: number;
  onboarding_completed_at: string | null;
  notify_low_credits: number;
  notify_team: number;
  notify_purchases: number;
  timezone: string | null;
  date_format: string | null;
  time_format: string | null;
};

const now = () => new Date().toISOString();
const arr = (v: string | null): string[] => {
  try {
    const p = v ? (JSON.parse(v) as unknown) : [];
    return Array.isArray(p) ? p.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

export async function getPreferences(core: Db, userId: string): Promise<Preferences> {
  const r = await core
    .prepare("SELECT job_title, phone, avatar_key, default_search, page_size, objectives, target_emirates, onboarding_step, onboarding_completed_at, notify_low_credits, notify_team, notify_purchases, timezone, date_format, time_format FROM user_preferences WHERE user_id = ?")
    .bind(userId)
    .first<Row>();
  return {
    jobTitle: r?.job_title ?? null,
    phone: r?.phone ?? null,
    hasAvatar: Boolean(r?.avatar_key),
    defaultSearch: r?.default_search ?? null,
    pageSize: r?.page_size ?? null,
    objectives: arr(r?.objectives ?? null).filter((o): o is Objective => o in OBJECTIVES),
    targetEmirates: arr(r?.target_emirates ?? null),
    onboardingStep: r?.onboarding_step ?? 1,
    onboardingCompletedAt: r?.onboarding_completed_at ?? null,
    // Notifications are on unless the person switched them off.
    notify: { lowCredits: r ? r.notify_low_credits !== 0 : true, team: r ? r.notify_team !== 0 : true, purchases: r ? r.notify_purchases !== 0 : true },
    time: {
      timezone: TIMEZONES.some(([z]) => z === r?.timezone) ? (r!.timezone as Timezone) : DEFAULT_TIME.timezone,
      dateFormat: r?.date_format && r.date_format in DATE_FORMATS ? (r.date_format as DateFormat) : DEFAULT_TIME.dateFormat,
      timeFormat: r?.time_format === "12h" ? "12h" : "24h",
    },
  };
}

/** Notification choices (C-81): each switch is used by the notification job, nothing else. */
export async function updateNotifications(core: Db, userId: string, b: { lowCredits: unknown; team: unknown; purchases: unknown }): Promise<{ ok: true } | Fail> {
  if (typeof b.lowCredits !== "boolean" || typeof b.team !== "boolean" || typeof b.purchases !== "boolean") return fail(400, "Invalid request.");
  await write(core, userId, { notify_low_credits: b.lowCredits ? 1 : 0, notify_team: b.team ? 1 : 0, notify_purchases: b.purchases ? 1 : 0 });
  return { ok: true };
}

/** Time zone and date/time format for how this person sees times (C-81). */
export async function updateTimePrefs(core: Db, userId: string, b: { timezone: unknown; dateFormat: unknown; timeFormat: unknown }): Promise<{ ok: true } | Fail> {
  if (!TIMEZONES.some(([z]) => z === b.timezone)) return fail(400, "Choose a time zone from the list.");
  if (typeof b.dateFormat !== "string" || !(b.dateFormat in DATE_FORMATS)) return fail(400, "Choose a date format.");
  if (b.timeFormat !== "24h" && b.timeFormat !== "12h") return fail(400, "Choose 24-hour or 12-hour time.");
  await write(core, userId, { timezone: b.timezone as string, date_format: b.dateFormat, time_format: b.timeFormat as TimeFormat });
  return { ok: true };
}

export async function avatarKeyOf(core: Db, userId: string): Promise<string | null> {
  const r = await core.prepare("SELECT avatar_key FROM user_preferences WHERE user_id = ?").bind(userId).first<{ avatar_key: string | null }>();
  return r?.avatar_key ?? null;
}

/** Writes some columns of the caller's own row (created on first write). Column names are fixed here, never from input. */
async function write(core: Db, userId: string, cols: Partial<Record<"job_title" | "phone" | "avatar_key" | "default_search" | "page_size" | "objectives" | "target_emirates" | "notify_low_credits" | "notify_team" | "notify_purchases" | "timezone" | "date_format" | "time_format", string | number | null>>, step?: number) {
  const at = now();
  const keys = Object.keys(cols) as (keyof typeof cols)[];
  const values = keys.map((k) => cols[k] ?? null);
  const stepSql = step ? ", onboarding_step = max(user_preferences.onboarding_step, excluded.onboarding_step)" : "";
  await core
    .prepare(
      `INSERT INTO user_preferences (user_id, ${keys.map((k) => `${k}, `).join("")}onboarding_step, created_at, updated_at) VALUES (?, ${keys.map(() => "?, ").join("")}?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET ${keys.map((k) => `${k} = excluded.${k}, `).join("")}updated_at = excluded.updated_at${stepSql}`,
    )
    .bind(userId, ...values, step ?? 1, at, at)
    .run();
}

// ---------- validation (pure) ----------

export function cleanJobTitle(raw: unknown): string | null | Fail {
  if (raw === undefined || raw === null) return null;
  const v = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : null;
  if (v === null) return fail(400, "Enter a job title.");
  if (!v) return null;
  return v.length <= 80 ? v : fail(400, "Keep the job title under 80 characters.");
}

/** A phone number in international form (E.164), e.g. +971 50 123 4567. Empty clears it. */
export function cleanPhone(raw: unknown): string | null | Fail {
  if (raw === undefined || raw === null || (typeof raw === "string" && !raw.trim())) return null;
  if (typeof raw !== "string" || raw.length > 40) return fail(400, "Enter a phone number like +971 50 123 4567.");
  const p = parsePhoneNumberFromString(raw.trim(), "AE");
  return p?.isValid() ? p.number : fail(400, "Enter a phone number like +971 50 123 4567.");
}

export function cleanObjectives(raw: unknown): Objective[] | Fail {
  if (!Array.isArray(raw) || raw.length > Object.keys(OBJECTIVES).length) return fail(400, "Choose from the list.");
  const set = [...new Set(raw)];
  return set.every((o) => typeof o === "string" && o in OBJECTIVES) ? (set as Objective[]) : fail(400, "Choose from the list.");
}

/** "All UAE" and single emirates exclude each other; all UAE wins if both are sent. */
export function cleanEmirates(raw: unknown, known: string[]): string[] | Fail {
  if (!Array.isArray(raw) || raw.length > known.length + 1) return fail(400, "Choose from the list.");
  const set = [...new Set(raw)];
  if (!set.every((e) => typeof e === "string" && (e === ALL_UAE || known.includes(e)))) return fail(400, "Choose from the list.");
  return set.includes(ALL_UAE) ? [ALL_UAE] : (set as string[]);
}

const emirateCodes = async (core: Db) => (await core.prepare("SELECT code FROM emirates").all<{ code: string }>()).results.map((r) => r.code);

// ---------- profile and preferences ----------

export async function updateProfile(core: Db, userId: string, b: { fullName: unknown; jobTitle: unknown; phone: unknown }): Promise<{ ok: true } | Fail> {
  const job = cleanJobTitle(b.jobTitle);
  if (job && typeof job === "object") return job;
  const phone = cleanPhone(b.phone);
  if (phone && typeof phone === "object") return phone;
  const n = await setFullName(core, userId, b.fullName);
  if (!n.ok) return n;
  // Fields left out of the request (undefined) keep their saved value.
  const cols: Parameters<typeof write>[2] = {};
  if (b.jobTitle !== undefined) cols.job_title = job as string | null;
  if (b.phone !== undefined) cols.phone = phone as string | null;
  await write(core, userId, cols);
  return { ok: true };
}

export async function updatePreferences(core: Db, userId: string, b: { defaultSearch: unknown; pageSize: unknown; targetEmirates: unknown }): Promise<{ ok: true } | Fail> {
  const ds = b.defaultSearch === null || b.defaultSearch === "" ? null : (DEFAULT_SEARCHES as readonly unknown[]).includes(b.defaultSearch) ? (b.defaultSearch as DefaultSearch) : undefined;
  if (ds === undefined) return fail(400, "Choose a search page.");
  const ps = b.pageSize === null || b.pageSize === "" ? null : (PAGE_SIZE_CHOICES as readonly unknown[]).includes(Number(b.pageSize)) ? Number(b.pageSize) : undefined;
  if (ps === undefined) return fail(400, "Choose 10, 25, 50 or 100 rows.");
  const em = cleanEmirates(b.targetEmirates ?? [], await emirateCodes(core));
  if (!Array.isArray(em)) return em;
  await write(core, userId, { default_search: ds, page_size: ps, target_emirates: em.length ? JSON.stringify(em) : null });
  return { ok: true };
}

export async function setAvatarKey(core: Db, userId: string, key: string | null) {
  await write(core, userId, { avatar_key: key });
}

// ---------- first-time setup (5 steps) ----------

/** Saves one step's answers and moves the resume point forward (never back). Workspace facts (step 2) go through the workspace service. */
export async function saveOnboardingStep(core: Db, userId: string, step: number, b: Record<string, unknown>): Promise<{ ok: true } | Fail> {
  if (step === 1) {
    const r = await updateProfile(core, userId, { fullName: b.fullName, jobTitle: b.jobTitle, phone: undefined });
    if (!r.ok) return r;
    await write(core, userId, {}, 2);
    return { ok: true };
  }
  if (step === 2) {
    await write(core, userId, {}, 3);
    return { ok: true };
  }
  if (step === 3) {
    const o = b.skip ? [] : cleanObjectives(b.objectives);
    if (!Array.isArray(o)) return o;
    await write(core, userId, { objectives: o.length ? JSON.stringify(o) : null }, 4);
    return { ok: true };
  }
  if (step === 4) {
    const e = b.skip ? [] : cleanEmirates(b.targetEmirates, await emirateCodes(core));
    if (!Array.isArray(e)) return e;
    await write(core, userId, { target_emirates: e.length ? JSON.stringify(e) : null }, 5);
    return { ok: true };
  }
  return fail(400, "Unknown step.");
}

/** Finishing needs a name and a workspace (created or joined in step 2). */
export async function completeOnboarding(core: Db, userId: string): Promise<{ ok: true } | Fail> {
  const ready = await core
    .prepare(`SELECT (SELECT length(trim(name)) >= 2 FROM "user" WHERE id = ?1) AS named, (SELECT COUNT(*) FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ?1 AND w.status <> 'deleted') AS spaces`)
    .bind(userId)
    .first<{ named: number; spaces: number }>();
  if (!ready?.named) return fail(400, "Add your name first.");
  if (!ready.spaces) return fail(400, "Create or join a workspace first.");
  const at = now();
  await core
    .prepare(
      "INSERT INTO user_preferences (user_id, onboarding_step, onboarding_completed_at, created_at, updated_at) VALUES (?, 5, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET onboarding_step = 5, onboarding_completed_at = coalesce(user_preferences.onboarding_completed_at, excluded.onboarding_completed_at), updated_at = excluded.updated_at",
    )
    .bind(userId, at, at, at)
    .run();
  return { ok: true };
}
