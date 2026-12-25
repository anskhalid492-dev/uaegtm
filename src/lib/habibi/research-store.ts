// Saved Habibi research (core/0038): reports and targeting profiles, private to the person who saved them
// within one workspace, separate from saved lists. Callers authorise workspace membership first; every query
// here also filters by workspace and person, so an id from another workspace or person is simply not found.
import { newId, nowIso, type Db } from "@/lib/db/types";
import type { Fail } from "@/lib/workspaces/model";
import { fail } from "@/lib/workspaces/model";
import { planSearches, validateResearch, type Audience, type Report, type Role } from "./research";
import type { Vocabulary } from "./interpret";

export type Profile = { audiences: Audience[]; emirates: string[]; roles: Role[] };
export type SavedResearch = { id: string; title: string; prompt: string; report: Report; profile: Profile | null; profileSavedAt: string | null; createdAt: string; updatedAt: string };
export const MAX_SAVED = 100;

/** Re-validates a report sent back by the browser against today's vocabulary: nothing unsupported is stored. */
export function checkReport(raw: unknown, v: Vocabulary): Report | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Report;
  const back = validateResearch(
    { kind: "report", product: r.product, purpose: r.purpose, audiences: (r.audiences ?? []).map((a) => ({ name: a?.name, why: a?.why, category: a?.category ?? "", industry: a?.industry ?? "", keywords: a?.keywords })), emirates: r.emirates, characteristics: r.characteristics, roles: (r.roles ?? []).map((x) => ({ title: x?.title, why: x?.why, seniority: x?.seniority ?? [], function: x?.function ?? "" })), next_steps: r.nextSteps, unsupported: r.unsupported },
    v,
  );
  return back?.kind === "report" ? back.report : null;
}

const title = (t: unknown, fallback: string) => (typeof t === "string" && t.trim() ? t.trim() : fallback).replace(/\s+/g, " ").slice(0, 120);
const row = (r: { id: string; title: string; prompt: string; report: string; profile: string | null; profile_saved_at: string | null; created_at: string; updated_at: string }): SavedResearch => ({
  id: r.id, title: r.title, prompt: r.prompt, report: JSON.parse(r.report) as Report, profile: r.profile ? (JSON.parse(r.profile) as Profile) : null, profileSavedAt: r.profile_saved_at, createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function listResearch(core: Db, ws: string, userId: string): Promise<SavedResearch[]> {
  const { results } = await core.prepare("SELECT * FROM habibi_research WHERE workspace_id = ? AND user_id = ? ORDER BY updated_at DESC LIMIT ?").bind(ws, userId, MAX_SAVED).all<Parameters<typeof row>[0]>();
  return results.map(row);
}

export async function getResearch(core: Db, ws: string, userId: string, id: string): Promise<SavedResearch | null> {
  const r = await core.prepare("SELECT * FROM habibi_research WHERE id = ? AND workspace_id = ? AND user_id = ?").bind(id, ws, userId).first<Parameters<typeof row>[0]>();
  return r ? row(r) : null;
}

export async function saveResearch(core: Db, v: Vocabulary, ws: string, userId: string, b: { id?: unknown; title?: unknown; prompt?: unknown; report?: unknown }): Promise<{ ok: true; id: string } | Fail> {
  const report = checkReport(b.report, v);
  const prompt = typeof b.prompt === "string" ? b.prompt.replace(/\s+/g, " ").trim().slice(0, 600) : "";
  if (!report || !prompt) return fail(400, "This research can't be saved. Run it again and save the new report.");
  const at = nowIso();
  if (typeof b.id === "string" && b.id) {
    const r = await core.prepare("UPDATE habibi_research SET title = ?, prompt = ?, report = ?, updated_at = ? WHERE id = ? AND workspace_id = ? AND user_id = ?").bind(title(b.title, report.product), prompt, JSON.stringify(report), at, b.id, ws, userId).run();
    if (!r.meta.changes) return fail(404, "That research isn't saved in this workspace.");
    return { ok: true, id: b.id };
  }
  const n = await core.prepare("SELECT COUNT(*) AS n FROM habibi_research WHERE workspace_id = ? AND user_id = ?").bind(ws, userId).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_SAVED) return fail(409, `You can keep up to ${MAX_SAVED} saved research reports. Delete an older one first.`);
  const id = newId();
  await core.prepare("INSERT INTO habibi_research (id, workspace_id, user_id, title, prompt, report, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, ws, userId, title(b.title, report.product), prompt, JSON.stringify(report), at, at).run();
  return { ok: true, id };
}

/** The customer's confirmed audience: only suggestions from the saved report, with today's supported filters. */
export async function saveProfile(core: Db, v: Vocabulary, ws: string, userId: string, id: string, raw: unknown): Promise<{ ok: true } | Fail> {
  const saved = await getResearch(core, ws, userId, id);
  if (!saved) return fail(404, "Save the research first.");
  const p = (raw ?? {}) as { audiences?: unknown; emirates?: unknown; roles?: unknown };
  const names = new Set((Array.isArray(p.audiences) ? p.audiences : []).map((a) => (a as Audience)?.name));
  const roleNames = new Set((Array.isArray(p.roles) ? p.roles : []).map((a) => (a as Role)?.title));
  const kw = new Map((Array.isArray(p.audiences) ? p.audiences : []).map((a) => [(a as Audience)?.name, (a as Audience)?.keywords]));
  // Keywords the customer edited are re-cleaned through the same validator as the model's.
  const report = checkReport({ ...saved.report, audiences: saved.report.audiences.filter((a) => names.has(a.name)).map((a) => ({ ...a, keywords: typeof kw.get(a.name) === "string" ? kw.get(a.name) : a.keywords })), roles: saved.report.roles.filter((r) => roleNames.has(r.title)), emirates: Array.isArray(p.emirates) ? p.emirates : [] }, v);
  if (!report) return fail(400, "Keep at least one audience in the profile.");
  const profile: Profile = { audiences: report.audiences, emirates: report.emirates, roles: report.roles };
  const at = nowIso();
  await core.prepare("UPDATE habibi_research SET profile = ?, profile_saved_at = ?, updated_at = ? WHERE id = ? AND workspace_id = ? AND user_id = ?").bind(JSON.stringify(profile), at, at, id, ws, userId).run();
  return { ok: true };
}

export async function deleteResearch(core: Db, ws: string, userId: string, id: string): Promise<{ ok: true } | Fail> {
  const r = await core.prepare("DELETE FROM habibi_research WHERE id = ? AND workspace_id = ? AND user_id = ?").bind(id, ws, userId).run();
  return r.meta.changes ? { ok: true } : fail(404, "That research isn't saved in this workspace.");
}

export { planSearches };
