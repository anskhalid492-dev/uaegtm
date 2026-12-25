// Admin reads for System Emails (C-140): real counts from the email log, never estimates. Recipients are
// already masked in the log; nothing here reads message content.
import type { Db } from "@/lib/db/types";
import { loadAll } from "./store";

export type LogRow = { id: string; template_id: string; recipient: string; status: string; reason: string | null; provider_id: string | null; attempts: number; test: number; created_at: string; sent_at: string | null };

export async function overview(core: Db) {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [all, counts, last, byTemplate] = await Promise.all([
    loadAll(core),
    core.prepare("SELECT status, COUNT(*) AS n FROM email_log WHERE created_at >= ? AND test = 0 GROUP BY status").bind(since).all<{ status: string; n: number }>(),
    core.prepare("SELECT MAX(created_at) AS at FROM email_log").first<{ at: string | null }>(),
    core.prepare("SELECT template_id, MAX(CASE WHEN status = 'sent' THEN sent_at END) AS last_sent, SUM(CASE WHEN status = 'sent' AND created_at >= ? THEN 1 ELSE 0 END) AS sent, SUM(CASE WHEN status = 'failed' AND created_at >= ? THEN 1 ELSE 0 END) AS failed FROM email_log WHERE test = 0 GROUP BY template_id").bind(since, since).all<{ template_id: string; last_sent: string | null; sent: number; failed: number }>(),
  ]);
  const c = Object.fromEntries(counts.results.map((r) => [r.status, r.n])) as Record<string, number>;
  const per = new Map(byTemplate.results.map((r) => [r.template_id, r]));
  return {
    templates: all.map((e) => ({ ...e, stats: per.get(e.template.id) ?? { last_sent: null, sent: 0, failed: 0 } })),
    total: all.length,
    active: all.filter((e) => e.enabled).length,
    disabled: all.filter((e) => !e.enabled).length,
    sent30: c.sent ?? 0,
    failed30: c.failed ?? 0,
    skipped30: (c.skipped ?? 0) + (c.disabled ?? 0),
    lastActivity: last?.at ?? null,
  };
}

export async function activity(core: Db, o: { template?: string; status?: string; limit?: number } = {}): Promise<LogRow[]> {
  const { results } = await core
    .prepare("SELECT id, template_id, recipient, status, reason, provider_id, attempts, test, created_at, sent_at FROM email_log WHERE (?1 IS NULL OR template_id = ?1) AND (?2 IS NULL OR status = ?2) ORDER BY created_at DESC LIMIT ?3")
    .bind(o.template ?? null, o.status ?? null, Math.min(o.limit ?? 50, 200))
    .all<LogRow>();
  return results;
}
