// Runs an SEO audit (C-142) on the background queue: each queue message renders the next few pages through the
// Worker's own app (what a crawler gets, overrides and redirects included), stores what it saw, and queues the
// next step. When every listed page, the sitemap and every internal link target have been seen, findings are
// worked out and merged into seo_issues: new ones open, ones not seen again become "fixed" (verified by the run),
// and ones an admin ignored stay ignored. Nothing on the website is ever changed by an audit.
import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import type { JobMessage } from "@/lib/jobs/types";
import { analyze, sitemapLocs, type Facts } from "./analyze";
import { pageFindings, siteFindings, toPath, type Finding } from "./checks";
import { allPages } from "./pages";
import { blockedBy, getSeoSettings } from "./settings";

export type Rendered = { status: number; location: string | null; robotsHeader: string | null; html: string; ms: number };
export type Render = (path: string) => Promise<Rendered>;
type Item = { p: string; k: string };
type Env = { DB: Db; JOBS?: { send(m: JobMessage): Promise<unknown> } };
const STEP = 8;
const MAX_EXTRAS = 150;

export async function startAudit(env: Env, admin: string, trigger: "manual" | "schedule"): Promise<{ ok: true; id: string } | { ok: false; status: number; error: string }> {
  const busy = await env.DB.prepare("SELECT id FROM seo_audit_runs WHERE status IN ('queued', 'running') AND created_at > ?").bind(new Date(Date.now() - 30 * 60_000).toISOString()).first<{ id: string }>();
  if (busy) return { ok: false, status: 409, error: "An audit is already running. Its results appear here when it finishes." };
  if (!env.JOBS) return { ok: false, status: 503, error: "The background queue isn't available in this environment, so audits can't run here." };
  const pages = await allPages(env.DB);
  const queue: Item[] = [{ p: "/sitemap.xml", k: "sitemap" }, ...pages.map((x) => ({ p: x.path, k: x.kind }))];
  const id = newId();
  const at = nowIso();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO seo_audit_runs (id, status, trigger, started_by, pages_total, queue, created_at) VALUES (?, 'queued', ?, ?, ?, ?, ?)").bind(id, trigger, admin, pages.length, JSON.stringify(queue), at),
    auditStatement(env.DB, { actor: admin, action: "seo.audit_started", targetType: "seo_audit", targetId: id, detail: { trigger, pages: pages.length } }, at),
  ]);
  await env.JOBS.send({ type: "seo.audit", runId: id });
  return { ok: true, id };
}

/** The weekly run (nightly cron, once a week), when switched on. */
export async function startScheduledAudit(env: Env) {
  if (!(await getSeoSettings(env.DB)).weeklyAudit) return null;
  return startAudit(env, "system", "schedule");
}

export async function runAuditStep(env: Env, runId: string, render: Render) {
  const db = env.DB;
  const run = await db.prepare("SELECT status, queue FROM seo_audit_runs WHERE id = ?").bind(runId).first<{ status: string; queue: string }>();
  if (!run || run.status === "done" || run.status === "failed") return;
  let queue = JSON.parse(run.queue) as Item[];
  const now = queue.splice(0, STEP);
  const stmts: DbStatement[] = [];
  for (const it of now) {
    let facts: Facts | { sitemap: string[] | null };
    try {
      const r = await render(it.p);
      if (it.k === "sitemap") facts = { sitemap: r.status === 200 ? sitemapLocs(r.html) : null };
      else facts = { ...analyze(r), ...(it.k === "extra" ? { extra: true } : {}), kind: it.k } as Facts;
    } catch (e) {
      facts = { ...analyze({ status: 599, location: null, robotsHeader: null, html: "", ms: 0 }), kind: it.k, error: String(e).slice(0, 200) } as Facts;
    }
    stmts.push(db.prepare("INSERT OR REPLACE INTO seo_page_facts (run_id, path, facts) VALUES (?, ?, ?)").bind(runId, it.p, JSON.stringify(facts)));
  }
  const done = now.filter((x) => x.k !== "sitemap" && x.k !== "extra").length;
  if (!queue.length) queue = await linkTargets(db, runId, stmts.length ? now : []);
  stmts.push(db.prepare("UPDATE seo_audit_runs SET status = 'running', queue = ?, pages_done = pages_done + ? WHERE id = ?").bind(JSON.stringify(queue), done, runId));
  await db.batch(stmts);
  if (queue.length) await env.JOBS?.send({ type: "seo.audit", runId });
  else await finish(db, runId);
}

/** Internal link targets and sitemap entries nobody has rendered yet (rendered once, as "extra" pages). */
async function linkTargets(db: Db, runId: string, justDone: Item[]): Promise<Item[]> {
  const { results } = await db.prepare("SELECT path, facts FROM seo_page_facts WHERE run_id = ?").bind(runId).all<{ path: string; facts: string }>();
  const seen = new Set(results.map((r) => r.path));
  for (const it of justDone) seen.add(it.p);
  const extras = results.filter((r) => (JSON.parse(r.facts) as { extra?: boolean }).extra).length;
  if (extras >= MAX_EXTRAS) return [];
  const want = new Set<string>();
  for (const r of results) {
    const f = JSON.parse(r.facts) as Partial<Facts> & { sitemap?: string[] | null };
    for (const l of f.links ?? []) want.add(toPath(l.href));
    for (const u of f.sitemap ?? []) want.add(toPath(u));
    for (const c of f.canonical ?? []) want.add(toPath(c));
  }
  return [...want].filter((p) => !seen.has(p) && /^\/[^\s]*$/.test(p) && !/^\/(app|admin|api)(\/|$)/.test(p)).slice(0, MAX_EXTRAS - extras).map((p) => ({ p, k: "extra" }));
}

async function finish(db: Db, runId: string) {
  const { results } = await db.prepare("SELECT path, facts FROM seo_page_facts WHERE run_id = ?").bind(runId).all<{ path: string; facts: string }>();
  const pages = new Map<string, Facts & { kind: string }>();
  const extras = new Map<string, Facts>();
  let sitemap: string[] | null = null;
  for (const r of results) {
    const f = JSON.parse(r.facts) as Facts & { kind: string; sitemap?: string[] | null };
    if (f.sitemap !== undefined) sitemap = f.sitemap;
    else if (f.extra) extras.set(r.path, f);
    else pages.set(r.path, f);
  }
  const settings = await getSeoSettings(db);
  const findings: Finding[] = [...[...pages].flatMap(([p, f]) => pageFindings(p, f, f.kind)), ...siteFindings(pages, extras, sitemap, (p) => blockedBy(settings, p))];
  const summary = await mergeIssues(db, runId, findings);
  await db.prepare("UPDATE seo_audit_runs SET status = 'done', queue = '[]', finished_at = ?, summary = ? WHERE id = ?").bind(nowIso(), JSON.stringify({ ...summary, sitemap: sitemap?.length ?? null, extras: extras.size }), runId).run();
  // Keep the facts of the last five runs only.
  await db.prepare("DELETE FROM seo_page_facts WHERE run_id NOT IN (SELECT id FROM seo_audit_runs ORDER BY created_at DESC LIMIT 5)").run();
}

/** Merges a run's findings into the issue list; returns counts for the run summary and notifications. */
export async function mergeIssues(db: Db, runId: string, findings: Finding[], at = nowIso()) {
  const { results } = await db.prepare("SELECT id, path, code, status FROM seo_issues").all<{ id: string; path: string; code: string; status: string }>();
  const existing = new Map(results.map((r) => [`${r.path}|${r.code}`, r]));
  const stmts: DbStatement[] = [];
  let fresh = 0, freshSerious = 0;
  const seen = new Set<string>();
  for (const f of findings) {
    const key = `${f.path}|${f.code}`;
    seen.add(key);
    const cur = existing.get(key);
    if (!cur || cur.status === "fixed") { fresh++; if (f.severity === "critical" || f.severity === "high") freshSerious++; }
    stmts.push(
      cur
        ? db.prepare("UPDATE seo_issues SET severity = ?, detail = ?, last_seen = ?, last_run = ?, status = CASE WHEN status = 'ignored' THEN 'ignored' ELSE 'open' END, resolved_by = CASE WHEN status = 'ignored' THEN resolved_by ELSE NULL END, resolved_at = CASE WHEN status = 'ignored' THEN resolved_at ELSE NULL END WHERE id = ?").bind(f.severity, f.detail.slice(0, 1000), at, runId, cur.id)
        : db.prepare("INSERT INTO seo_issues (id, path, code, severity, detail, status, first_seen, last_seen, last_run) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?)").bind(newId(), f.path, f.code, f.severity, f.detail.slice(0, 1000), at, at, runId),
    );
  }
  for (const [key, r] of existing) if (!seen.has(key) && (r.status === "open" || r.status === "resolved")) stmts.push(db.prepare("UPDATE seo_issues SET status = 'fixed', resolved_by = COALESCE(resolved_by, 'audit'), resolved_at = ?, last_run = ? WHERE id = ?").bind(at, runId, r.id));
  for (let i = 0; i < stmts.length; i += 80) await db.batch(stmts.slice(i, i + 80));
  const by = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) by[f.severity]++;
  return { ...by, total: findings.length, fresh, freshSerious, pages: new Set(findings.map((f) => f.path)).size };
}
