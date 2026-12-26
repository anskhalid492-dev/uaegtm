// Keyword plan and overlap checks (C-142). Keywords are what the team chooses to target, with intent, page and
// status; no search volume, difficulty or CPC (no provider supplies them, and none are invented). Overlaps are
// worked out live from the keyword plan and the pages' own target keywords; nothing is merged, redirected or
// rewritten automatically: each pair gets a review status an admin sets.
import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db } from "@/lib/db/types";
import type { SitePageRef } from "./pages";

export const INTENTS = ["informational", "commercial", "transactional", "navigational"] as const;
export const INTENT_LABEL: Record<(typeof INTENTS)[number], string> = { informational: "Informational", commercial: "Commercial investigation", transactional: "Transactional", navigational: "Navigational" };
export const KW_STATUS = ["planned", "in_progress", "covered", "needs_update"] as const;
export const KW_STATUS_LABEL: Record<(typeof KW_STATUS)[number], string> = { planned: "Planned", in_progress: "In progress", covered: "Covered", needs_update: "Needs update" };
export type Keyword = { id: string; keyword: string; intent: (typeof INTENTS)[number]; targetPath: string | null; role: "primary" | "secondary"; related: string[]; audience: string; status: (typeof KW_STATUS)[number]; notes: string; updatedBy: string; updatedAt: string };

type Row = { id: string; keyword: string; intent: Keyword["intent"]; target_path: string | null; role: Keyword["role"]; related: string; audience: string; status: Keyword["status"]; notes: string; updated_by: string; updated_at: string };
export async function listKeywords(core: Db): Promise<Keyword[]> {
  const { results } = await core.prepare("SELECT * FROM seo_keywords ORDER BY keyword").all<Row>();
  return results.map((r) => ({ id: r.id, keyword: r.keyword, intent: r.intent, targetPath: r.target_path, role: r.role, related: JSON.parse(r.related) as string[], audience: r.audience, status: r.status, notes: r.notes, updatedBy: r.updated_by, updatedAt: r.updated_at }));
}

const s = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
export async function saveKeyword(core: Db, admin: string, id: string | null, b: Record<string, unknown>): Promise<{ ok: true; id: string } | { ok: false; status: number; error: string }> {
  const keyword = s(b.keyword, 120).toLowerCase();
  if (keyword.length < 2) return { ok: false, status: 400, error: "Type the keyword." };
  const intent = (INTENTS as readonly string[]).includes(String(b.intent)) ? (b.intent as Keyword["intent"]) : null;
  if (!intent) return { ok: false, status: 400, error: "Choose the search intent." };
  const status = (KW_STATUS as readonly string[]).includes(String(b.status)) ? String(b.status) : "planned";
  const path = (v: unknown) => { const p = s(v, 300); return /^\/[^\s]*$/.test(p) ? p : null; };
  const target = path(b.targetPath);
  const related = (Array.isArray(b.related) ? b.related : typeof b.related === "string" ? b.related.split(/[\n,]/) : []).map(path).filter((x): x is string => !!x && x !== target).slice(0, 10);
  if (await core.prepare("SELECT 1 FROM seo_keywords WHERE keyword = ? AND id <> ?").bind(keyword, id ?? "").first()) return { ok: false, status: 409, error: "That keyword is already in the plan." };
  const at = nowIso();
  const kid = id ?? newId();
  const v = [keyword, intent, target, b.role === "secondary" ? "secondary" : "primary", JSON.stringify(related), s(b.audience, 200), status, s(b.notes, 2000), admin, at];
  const stmt = id
    ? core.prepare("UPDATE seo_keywords SET keyword = ?, intent = ?, target_path = ?, role = ?, related = ?, audience = ?, status = ?, notes = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(...v, id)
    : core.prepare("INSERT INTO seo_keywords (keyword, intent, target_path, role, related, audience, status, notes, updated_by, updated_at, id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(...v, kid, at);
  const r = await core.batch([stmt, auditStatement(core, { actor: admin, action: "seo.keyword_changed", targetType: "seo_keyword", targetId: kid, detail: { created: !id } }, at)]);
  if (id && !r[0].meta.changes) return { ok: false, status: 404, error: "That keyword doesn't exist." };
  return { ok: true, id: kid };
}
export async function deleteKeyword(core: Db, admin: string, id: string) {
  const at = nowIso();
  await core.batch([core.prepare("DELETE FROM seo_keywords WHERE id = ?").bind(id), auditStatement(core, { actor: admin, action: "seo.keyword_changed", targetType: "seo_keyword", targetId: id, detail: { deleted: true } }, at)]);
  return { ok: true as const };
}

// ------------------------------------------------------------------ overlaps

const STOP = new Set(["uae", "the", "a", "an", "of", "for", "in", "and", "to", "with", "by", "vs", "list", "lists", "database", "data"]);
export const terms = (k: string) => new Set(k.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => w.replace(/(ies)$/, "y").replace(/s$/, "")));
const similar = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return 0;
  const shared = [...a].filter((x) => b.has(x)).length;
  return shared / Math.min(a.size, b.size);
};

export type Overlap = { key: string; a: SitePageRef; b: SitePageRef; shared: string[]; source: "plan" | "pages"; recommendation: string; status: string; note: string };

function advise(a: SitePageRef, b: SitePageRef): string {
  const blog = (p: SitePageRef) => p.kind === "blog-article";
  if (blog(a) !== blog(b)) return "Keep the article informational and link it to the product page; give the product page the commercial keyword.";
  if (a.kind === b.kind && a.kind === "comparison") return "Differentiate: each comparison should target its own competitor's name, not a shared 'alternative' phrase.";
  if (a.kind === b.kind) return "Differentiate the intent in titles and headings, or consolidate if the pages answer the same need.";
  return "Retain both if their intent differs; make the difference clear in each title and link them to each other.";
}

/** Page pairs that may compete for the same search: shared plan keywords, or very similar target keywords. */
export async function overlaps(core: Db, pages: SitePageRef[], plan: Keyword[]): Promise<Overlap[]> {
  const byPath = new Map(pages.map((p) => [p.path, p]));
  const pairs = new Map<string, Omit<Overlap, "status" | "note">>();
  const add = (x: string, y: string, kw: string, source: Overlap["source"]) => {
    const [p, q] = [x, y].sort();
    const a = byPath.get(p), b = byPath.get(q);
    if (!a || !b || p === q) return;
    const key = `${p}|${q}`;
    const cur = pairs.get(key);
    if (cur) { if (!cur.shared.includes(kw)) cur.shared.push(kw); return; }
    pairs.set(key, { key, a, b, shared: [kw], source, recommendation: advise(a, b) });
  };
  // The plan: one keyword aimed at several pages as primary, or primary on one page and covered by another.
  const primaries = new Map<string, string[]>();
  for (const k of plan) if (k.targetPath) {
    for (const r of k.related) add(k.targetPath, r, k.keyword, "plan");
    if (k.role === "primary") primaries.set(k.keyword, [...(primaries.get(k.keyword) ?? []), k.targetPath]);
  }
  for (const k of plan) for (const other of plan) if (k.id < other.id && k.role === "primary" && other.role === "primary" && k.targetPath && other.targetPath && k.targetPath !== other.targetPath && similar(terms(k.keyword), terms(other.keyword)) >= 1) add(k.targetPath, other.targetPath, `${k.keyword} / ${other.keyword}`, "plan");
  // The pages' own target keywords (copy inventory and Blog focus keywords).
  const withKw = pages.filter((p) => p.keyword);
  for (let i = 0; i < withKw.length; i++) for (let j = i + 1; j < withKw.length; j++) {
    const a = withKw[i], b = withKw[j];
    const ta = terms(a.keyword!), tb = terms(b.keyword!);
    if (similar(ta, tb) >= 0.66 && [...ta].filter((x) => tb.has(x)).length >= 2) add(a.path, b.path, a.keyword === b.keyword ? a.keyword! : `${a.keyword} / ${b.keyword}`, "pages");
  }
  const { results } = await core.prepare("SELECT pair_key, status, note FROM seo_overlap_reviews").all<{ pair_key: string; status: string; note: string }>();
  const rev = new Map(results.map((r) => [r.pair_key, r]));
  return [...pairs.values()].map((p) => ({ ...p, status: rev.get(p.key)?.status ?? "open", note: rev.get(p.key)?.note ?? "" }));
}

export async function reviewOverlap(core: Db, admin: string, key: string, status: string, note: string) {
  if (!["open", "keep_separate", "action_planned", "done"].includes(status) || !/^\/\S*\|\/\S*$/.test(key)) return { ok: false as const, status: 400, error: "Choose a review status." };
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO seo_overlap_reviews (pair_key, status, note, updated_by, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (pair_key) DO UPDATE SET status = excluded.status, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(key, status, note.slice(0, 1000), admin, at),
    auditStatement(core, { actor: admin, action: "seo.overlap_reviewed", targetType: "seo_overlap", targetId: key, detail: { status } }, at),
  ]);
  return { ok: true as const };
}
