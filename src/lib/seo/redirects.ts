// Site-wide redirects (C-142), applied by the Worker before the app on GET/HEAD of public paths. Sources and
// destinations are paths on this website (or https://uaegtm.com…); outside destinations are refused so a
// redirect can't send visitors elsewhere. Saving refuses loops and flattens nothing silently: a chain is
// reported so the admin can point the first redirect straight at the final page.
import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { isSitePath } from "./pages";

export const CODES = [301, 308, 302, 307] as const;
export type Redirect = { id: string; source: string; destination: string; code: number; enabled: boolean; note: string; hits: number; updatedBy: string; updatedAt: string; createdAt: string };
type Row = { id: string; source: string; destination: string; code: number; enabled: number; note: string; hits: number; updated_by: string; updated_at: string; created_at: string };
const row = (r: Row): Redirect => ({ id: r.id, source: r.source, destination: r.destination, code: r.code, enabled: r.enabled === 1, note: r.note, hits: r.hits, updatedBy: r.updated_by, updatedAt: r.updated_at, createdAt: r.created_at });

/** A path on this site, without trailing slash, query or fragment (sources), or with a query (destinations). */
export function normalisePath(v: string, allowQuery = false): string | null {
  let p = v.trim();
  const own = p.match(/^https:\/\/(?:www\.)?uaegtm\.com(\/.*)?$/i);
  if (own) p = own[1] ?? "/";
  if (!p.startsWith("/") || p.startsWith("//") || /\s|\\/.test(p)) return null;
  const [path, query] = p.split("?");
  const clean = (path.replace(/\/+$/, "") || "/").replace(/\/{2,}/g, "/");
  if (!isSitePath(clean)) return null;
  return allowQuery && query ? `${clean}?${query}` : clean;
}

export async function listRedirects(core: Db): Promise<Redirect[]> {
  const { results } = await core.prepare("SELECT * FROM seo_redirects ORDER BY source").all<Row>();
  return results.map(row);
}

/** Where `start` ends up after following enabled redirects, with the hops; loop = true if it comes back. */
export function follow(map: Map<string, string>, start: string, max = 10): { hops: string[]; loop: boolean } {
  const hops = [start];
  let cur = start;
  for (let i = 0; i < max; i++) {
    const next = map.get(cur.split("?")[0]);
    if (!next) return { hops, loop: false };
    if (hops.includes(next.split("?")[0])) return { hops: [...hops, next], loop: true };
    hops.push(next);
    cur = next;
  }
  return { hops, loop: true };
}

/** Problems across the whole set: chains (more than one hop) and loops. */
export function redirectProblems(list: Pick<Redirect, "source" | "destination" | "enabled">[]) {
  const map = new Map(list.filter((r) => r.enabled).map((r) => [r.source, r.destination]));
  return list.filter((r) => r.enabled).flatMap((r): { source: string; kind: "loop" | "chain"; hops: string[] }[] => {
    const f = follow(map, r.source);
    if (f.loop) return [{ source: r.source, kind: "loop", hops: f.hops }];
    if (f.hops.length > 2) return [{ source: r.source, kind: "chain", hops: f.hops }];
    return [];
  });
}

type Fail = { ok: false; status: number; error: string };
const history = (core: Db, id: string, change: string, snap: object, admin: string, at: string): DbStatement =>
  core.prepare("INSERT INTO seo_redirect_history (id, redirect_id, change, snapshot, changed_by, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), id, change, JSON.stringify(snap), admin, at);

export async function saveRedirect(core: Db, admin: string, id: string | null, b: Record<string, unknown>): Promise<{ ok: true; id: string; warning: string | null } | Fail> {
  const source = normalisePath(String(b.source ?? ""));
  const destination = normalisePath(String(b.destination ?? ""), true);
  const code = Number(b.code);
  if (!source) return { ok: false, status: 400, error: "The old address must be a public page path on this site, such as /old-page." };
  if (!destination) return { ok: false, status: 400, error: "The new address must be a page on this site (a path, or https://uaegtm.com/…). Outside destinations aren't allowed." };
  if (!(CODES as readonly number[]).includes(code)) return { ok: false, status: 400, error: "Choose 301, 308, 302 or 307." };
  if (destination.split("?")[0] === source) return { ok: false, status: 400, error: "A page can't redirect to itself." };
  const all = await listRedirects(core);
  if (all.some((r) => r.source === source && r.id !== id)) return { ok: false, status: 409, error: "There is already a redirect from that address. Edit it instead." };
  const enabled = b.enabled !== false;
  const next = [...all.filter((r) => r.id !== id), { source, destination, enabled }];
  const map = new Map(next.filter((r) => r.enabled).map((r) => [r.source, r.destination]));
  const f = follow(map, source);
  if (enabled && f.loop) return { ok: false, status: 400, error: `That would make a loop: ${f.hops.join(" → ")}.` };
  const into = next.filter((r) => r.enabled && r.destination.split("?")[0] === source).map((r) => r.source);
  const warning = f.hops.length > 2 ? `This makes a chain (${f.hops.join(" → ")}). Point it straight at ${f.hops[f.hops.length - 1]} to save a hop.` : into.length ? `${into.join(", ")} already redirect here, so they now take two hops. Point them at ${destination} directly.` : null;
  const at = nowIso();
  const rid = id ?? newId();
  const note = String(b.note ?? "").slice(0, 300);
  const snap = { source, destination, code, enabled, note };
  const stmt = id
    ? core.prepare("UPDATE seo_redirects SET source = ?, destination = ?, code = ?, enabled = ?, note = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(source, destination, code, enabled ? 1 : 0, note, admin, at, id)
    : core.prepare("INSERT INTO seo_redirects (id, source, destination, code, enabled, note, created_by, created_at, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(rid, source, destination, code, enabled ? 1 : 0, note, admin, at, admin, at);
  const r = await core.batch([stmt, history(core, rid, id ? "edited" : "created", snap, admin, at), auditStatement(core, { actor: admin, action: "seo.redirect_changed", targetType: "seo_redirect", targetId: rid, detail: { ...snap, created: !id } }, at)]);
  if (id && !r[0].meta.changes) return { ok: false, status: 404, error: "That redirect doesn't exist." };
  return { ok: true, id: rid, warning };
}

export async function setRedirectEnabled(core: Db, admin: string, id: string, enabled: boolean): Promise<{ ok: true } | Fail> {
  const cur = (await listRedirects(core)).find((r) => r.id === id);
  if (!cur) return { ok: false, status: 404, error: "That redirect doesn't exist." };
  if (enabled) {
    const map = new Map((await listRedirects(core)).filter((r) => r.enabled || r.id === id).map((r) => [r.source, r.destination]));
    const f = follow(map, cur.source);
    if (f.loop) return { ok: false, status: 400, error: `Switching it on would make a loop: ${f.hops.join(" → ")}.` };
  }
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE seo_redirects SET enabled = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(enabled ? 1 : 0, admin, at, id),
    history(core, id, enabled ? "enabled" : "disabled", { source: cur.source, destination: cur.destination }, admin, at),
    auditStatement(core, { actor: admin, action: "seo.redirect_changed", targetType: "seo_redirect", targetId: id, detail: { enabled } }, at),
  ]);
  return { ok: true };
}
export async function deleteRedirect(core: Db, admin: string, id: string): Promise<{ ok: true } | Fail> {
  const cur = (await listRedirects(core)).find((r) => r.id === id);
  if (!cur) return { ok: false, status: 404, error: "That redirect doesn't exist." };
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM seo_redirects WHERE id = ?").bind(id),
    history(core, id, "deleted", { source: cur.source, destination: cur.destination, code: cur.code }, admin, at),
    auditStatement(core, { actor: admin, action: "seo.redirect_changed", targetType: "seo_redirect", targetId: id, detail: { deleted: true, source: cur.source } }, at),
  ]);
  return { ok: true };
}
export async function redirectHistory(core: Db, limit = 100) {
  const { results } = await core.prepare("SELECT * FROM seo_redirect_history ORDER BY created_at DESC LIMIT ?").bind(limit).all<{ id: string; redirect_id: string; change: string; snapshot: string; changed_by: string; created_at: string }>();
  return results.map((r) => ({ ...r, snapshot: JSON.parse(r.snapshot) as Record<string, unknown> }));
}
