// Workspace preferences (onboarding v2, migration core/0030): target market, business types, contact
// levels and keywords. They belong to the workspace, are edited by owners and admins
// (`workspace.update`) and only shape suggestions: they NEVER restrict search or data access.

import type { Db } from "@/lib/db/types";
import { ALL_UAE } from "@/lib/account/preferences-shared";
import { CONTACT_LEVELS } from "./preferences-shared";
import { fail, INDUSTRIES, type Actor, type Fail } from "./model";
import { authorize, eventStatement } from "./service";

export type WorkspacePreferences = { targetEmirates: string[]; businessTypes: string[]; contactLevels: string[]; keywords: string[]; updatedAt: string | null };
export const EMPTY_WORKSPACE_PREFS: WorkspacePreferences = { targetEmirates: [], businessTypes: [], contactLevels: [], keywords: [], updatedAt: null };

const arr = (v: string | null): string[] => {
  try {
    const p = v ? (JSON.parse(v) as unknown) : [];
    return Array.isArray(p) ? p.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/** Read by any member of the workspace (the caller checks membership). */
export async function getWorkspacePreferences(core: Db, workspaceId: string): Promise<WorkspacePreferences> {
  const r = await core
    .prepare("SELECT target_emirates, business_types, contact_levels, keywords, updated_at FROM workspace_preferences WHERE workspace_id = ?")
    .bind(workspaceId)
    .first<{ target_emirates: string | null; business_types: string | null; contact_levels: string | null; keywords: string | null; updated_at: string }>();
  if (!r) return EMPTY_WORKSPACE_PREFS;
  return { targetEmirates: arr(r.target_emirates), businessTypes: arr(r.business_types), contactLevels: arr(r.contact_levels), keywords: arr(r.keywords), updatedAt: r.updated_at };
}

// ---------- validation (pure) ----------

const list = (raw: unknown, allowed: readonly string[], what: string): string[] | Fail => {
  if (!Array.isArray(raw) || raw.length > allowed.length + 1) return fail(400, `Choose ${what} from the list.`);
  const set = [...new Set(raw)];
  return set.every((x) => typeof x === "string" && allowed.includes(x)) ? (set as string[]) : fail(400, `Choose ${what} from the list.`);
};

/** "All UAE" and single emirates exclude each other; all UAE wins. */
export function cleanMarkets(raw: unknown, known: string[]): string[] | Fail {
  const l = list(raw, [ALL_UAE, ...known], "emirates");
  if (!Array.isArray(l)) return l;
  return l.includes(ALL_UAE) ? [ALL_UAE] : l;
}

export const cleanBusinessTypes = (raw: unknown) => list(raw, INDUSTRIES, "business types");
export const cleanContactLevels = (raw: unknown) =>
  list(
    raw,
    CONTACT_LEVELS.map((c) => c.id),
    "contact levels",
  );

/** Up to 20 keywords of 2 to 40 characters; spaces collapsed, duplicates (any case) dropped. */
export function cleanKeywords(raw: unknown): string[] | Fail {
  if (!Array.isArray(raw)) return fail(400, "Invalid keywords.");
  const out: string[] = [];
  for (const k of raw) {
    if (typeof k !== "string") return fail(400, "Invalid keywords.");
    const v = k.trim().replace(/\s+/g, " ");
    if (!v) continue;
    if (v.length < 2 || v.length > 40) return fail(400, "Keep each keyword between 2 and 40 characters.");
    if (/[<>{}]/.test(v)) return fail(400, "Keywords can't contain < > { or }.");
    if (!out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v);
  }
  return out.length <= 20 ? out : fail(400, "Add up to 20 keywords.");
}

const emirateCodes = async (core: Db) => (await core.prepare("SELECT code FROM emirates").all<{ code: string }>()).results.map((r) => r.code);

// ---------- writing ----------

type Patch = { targetEmirates?: unknown; businessTypes?: unknown; contactLevels?: unknown; keywords?: unknown };

/** Owners and admins only. Fields left out keep their saved value. One activity entry per change. */
export async function saveWorkspacePreferences(core: Db, actor: Actor, workspaceId: string, p: Patch): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, workspaceId, "workspace.update");
  if (!a.ok) return a;
  const cols: Record<string, string | null> = {};
  const enc = (v: string[]) => (v.length ? JSON.stringify(v) : null);
  if (p.targetEmirates !== undefined) {
    const v = cleanMarkets(p.targetEmirates, await emirateCodes(core));
    if (!Array.isArray(v)) return v;
    cols.target_emirates = enc(v);
  }
  if (p.businessTypes !== undefined) {
    const v = cleanBusinessTypes(p.businessTypes);
    if (!Array.isArray(v)) return v;
    cols.business_types = enc(v);
  }
  if (p.contactLevels !== undefined) {
    const v = cleanContactLevels(p.contactLevels);
    if (!Array.isArray(v)) return v;
    cols.contact_levels = enc(v);
  }
  if (p.keywords !== undefined) {
    const v = cleanKeywords(p.keywords);
    if (!Array.isArray(v)) return v;
    cols.keywords = enc(v);
  }
  const keys = Object.keys(cols);
  if (!keys.length) return { ok: true };
  const at = new Date().toISOString();
  // Column names come from the fixed set above, never from input.
  await core.batch([
    core
      .prepare(
        `INSERT INTO workspace_preferences (workspace_id, ${keys.join(", ")}, updated_by, updated_at) VALUES (?, ${keys.map(() => "?").join(", ")}, ?, ?)
         ON CONFLICT (workspace_id) DO UPDATE SET ${keys.map((k) => `${k} = excluded.${k}`).join(", ")}, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      )
      .bind(workspaceId, ...keys.map((k) => cols[k]), actor.userId, at),
    eventStatement(core, workspaceId, actor.userId, "workspace.preferences_changed", null, { fields: keys }, at),
  ]);
  return { ok: true };
}
