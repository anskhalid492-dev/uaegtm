// Team Usage Reports (founder brief, 2026-12-24). Read-only views of who consumed credits, on what and when,
// built only from the append-only credit ledger (ADR-0007): no second accounting, no estimates.
//
// Rules, so every figure reconciles with the ledger:
// - Consumption = SUM(charged) of ledger entries. Each entry is counted once (by its own row).
// - Charges are spends and settled reservations, attributed to the member who started them (the ledger
//   already records a settle under that member). A refund is a negative charge, attributed to the member
//   of the charge it corrects (related_entry_id) and dated when it was refunded.
// - Reservations (holds) are not consumption: they are shown apart, as "reserved now", from live holds.
//   Releases and expired reservations charge nothing and never appear as usage.
// - Failed attempts never reach the ledger, so they are never counted.
// - Dates are UAE dates (Asia/Dubai, UTC+4, no DST); buckets are UAE days, ISO weeks (Monday) and months.
// - Contact values are never read: the ledger holds ids, actions and amounts only.
import type { Db } from "@/lib/db/types";

export type Bucket = "day" | "week" | "month";
export type UsageFilter = { from: string; to: string; userId?: string | null; role?: string | null; action?: string | null };
export type ActionKind = "email" | "phone" | "other";

/** "b2b.email_reveal" → email; "b2b.phone_reveal" → phone; anything else → other. */
export const actionKind = (key: string | null): ActionKind => (key && /email_reveal$/.test(key) ? "email" : key && /phone_reveal$/.test(key) ? "phone" : "other");

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** A UAE calendar date as the UTC instant its day starts. */
export const uaeDayStart = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 4 * 3600_000).toISOString();
export const uaeToday = (now = new Date()) => new Date(now.getTime() + 4 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Validates a requested period (UAE dates, inclusive) and turns it into UTC bounds. Defaults: the last 30 days. */
export function periodOf(fromRaw: unknown, toRaw: unknown, now = new Date()): { from: string; to: string; fromDate: string; toDate: string } {
  const today = uaeToday(now);
  let toDate = typeof toRaw === "string" && DATE.test(toRaw) ? toRaw : today;
  let fromDate = typeof fromRaw === "string" && DATE.test(fromRaw) ? fromRaw : addDays(toDate, -29);
  if (toDate > today) toDate = today;
  if (fromDate > toDate) fromDate = toDate;
  if (Date.parse(toDate) - Date.parse(fromDate) > 731 * 86_400_000) fromDate = addDays(toDate, -731); // at most two years per view
  return { from: uaeDayStart(fromDate), to: uaeDayStart(addDays(toDate, 1)), fromDate, toDate };
}

// Charged entries with the member they belong to. Refunds take the member and action of the charge they correct.
const CHARGES = `
  SELECT e.id, e.seq, e.type, e.charged, e.created_at,
         CASE WHEN e.type = 'refund' THEN o.actor_id ELSE e.actor_id END AS member,
         CASE WHEN e.type = 'refund' THEN o.actor_type ELSE e.actor_type END AS member_type,
         CASE WHEN e.type = 'refund' THEN COALESCE(o.action, e.action) ELSE e.action END AS act,
         e.related_entry_id
    FROM credit_ledger e LEFT JOIN credit_ledger o ON e.type = 'refund' AND o.id = e.related_entry_id
   WHERE e.workspace_id = ?1 AND e.charged <> 0`;

/** The WHERE for a filter over CHARGES rows (aliased c); binds start at ?2. */
function filterSql(f: UsageFilter): { sql: string; args: unknown[] } {
  const parts = ["c.member_type = 'customer'", "c.created_at >= ?2", "c.created_at < ?3"];
  const args: unknown[] = [f.from, f.to];
  if (f.userId) { parts.push(`c.member = ?${args.length + 2}`); args.push(f.userId); }
  if (f.action) { parts.push(`c.act = ?${args.length + 2}`); args.push(f.action); }
  if (f.role) { parts.push(`c.member IN (SELECT user_id FROM workspace_members WHERE workspace_id = ?1 AND role = ?${args.length + 2})`); args.push(f.role); }
  return { sql: parts.join(" AND "), args };
}

export type MemberUsage = { userId: string; name: string | null; email: string | null; role: string | null; total: number; email_: number; phone: number; other: number; share: number | null; lastActivity: string | null; reserved: number };

export type UsageReport = {
  period: { from: string; to: string };
  totals: { consumed: number; email: number; phone: number; other: number; charges: number; refunds: number };
  allTime: number;
  reservedNow: number;
  members: MemberUsage[];
  activeMembers: number;
  memberCount: number;
  actions: { key: string; name: string; credits: number; kind: ActionKind }[];
  series: { bucket: string; credits: number }[];
};

const bucketSql: Record<Bucket, string> = {
  day: "date(c.created_at, '+4 hours')",
  week: "date(c.created_at, '+4 hours', '-6 days', 'weekday 1')", // the Monday on or before
  month: "strftime('%Y-%m', c.created_at, '+4 hours')",
};

export async function usageReport(core: Db, ws: string, f: UsageFilter, bucket: Bucket): Promise<UsageReport> {
  const { sql, args } = filterSql(f);
  const base = [ws, ...args];
  const [rows, acts, series, all, held, members] = await Promise.all([
    core
      .prepare(
        `WITH c AS (${CHARGES})
         SELECT c.member AS userId, SUM(c.charged) AS total,
                SUM(CASE WHEN c.act LIKE '%email\\_reveal' ESCAPE '\\' THEN c.charged ELSE 0 END) AS email,
                SUM(CASE WHEN c.act LIKE '%phone\\_reveal' ESCAPE '\\' THEN c.charged ELSE 0 END) AS phone,
                MAX(CASE WHEN c.charged > 0 THEN c.created_at END) AS lastActivity,
                SUM(CASE WHEN c.charged > 0 THEN 1 ELSE 0 END) AS charges, SUM(CASE WHEN c.charged < 0 THEN 1 ELSE 0 END) AS refunds
           FROM c WHERE ${sql} GROUP BY c.member`,
      )
      .bind(...base)
      .all<{ userId: string; total: number; email: number; phone: number; lastActivity: string | null; charges: number; refunds: number }>(),
    core
      .prepare(`WITH c AS (${CHARGES}) SELECT c.act AS key, COALESCE(a.name, c.act) AS name, SUM(c.charged) AS credits FROM c LEFT JOIN credit_actions a ON a.key = c.act WHERE ${sql} GROUP BY c.act HAVING SUM(c.charged) <> 0 ORDER BY credits DESC`)
      .bind(...base)
      .all<{ key: string; name: string; credits: number }>(),
    core
      .prepare(`WITH c AS (${CHARGES}) SELECT ${bucketSql[bucket]} AS bucket, SUM(c.charged) AS credits FROM c WHERE ${sql} GROUP BY bucket ORDER BY bucket`)
      .bind(...base)
      .all<{ bucket: string; credits: number }>(),
    core
      .prepare(`WITH c AS (${CHARGES}) SELECT COALESCE(SUM(c.charged), 0) AS n FROM c WHERE c.member_type = 'customer' ${f.userId ? "AND c.member = ?2" : ""}`)
      .bind(...(f.userId ? [ws, f.userId] : [ws]))
      .first<{ n: number }>(),
    core
      .prepare(`SELECT actor_id AS userId, SUM(amount) AS n FROM credit_holds WHERE workspace_id = ? AND status = 'held' ${f.userId ? "AND actor_id = ?" : ""} GROUP BY actor_id`)
      .bind(...(f.userId ? [ws, f.userId] : [ws]))
      .all<{ userId: string | null; n: number }>(),
    core
      .prepare(`SELECT m.user_id AS userId, u.name, u.email, m.role FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? ${f.userId ? "AND m.user_id = ?" : ""} ${f.role ? "AND m.role = ?" : ""}`)
      .bind(...[ws, ...(f.userId ? [f.userId] : []), ...(f.role ? [f.role] : [])])
      .all<{ userId: string; name: string | null; email: string | null; role: string }>(),
  ]);

  const byUser = new Map(rows.results.map((r) => [r.userId, r]));
  const reserved = new Map(held.results.map((h) => [h.userId ?? "", h.n]));
  const consumed = rows.results.reduce((s, r) => s + r.total, 0);
  const known = new Set(members.results.map((m) => m.userId));
  // Former members keep their history: their usage stays in the report under their stored name.
  const former = rows.results.filter((r) => !known.has(r.userId)).map((r) => r.userId);
  const formerNames = former.length
    ? (await core.prepare(`SELECT id AS userId, name, email FROM "user" WHERE id IN (${former.map(() => "?").join(",")})`).bind(...former).all<{ userId: string; name: string | null; email: string | null }>()).results
    : [];
  const people = [...members.results, ...former.map((id) => { const f = formerNames.find((x) => x.userId === id); return { userId: id, role: null, name: f?.name ?? null, email: f?.email ?? null }; })];
  const out: MemberUsage[] = people.map((p) => {
    const r = byUser.get(p.userId);
    const total = r?.total ?? 0;
    return {
      userId: p.userId, name: p.name, email: p.email, role: p.role,
      total, email_: r?.email ?? 0, phone: r?.phone ?? 0, other: total - (r?.email ?? 0) - (r?.phone ?? 0),
      share: consumed > 0 ? Math.round((total / consumed) * 1000) / 10 : null,
      lastActivity: r?.lastActivity ?? null, reserved: reserved.get(p.userId) ?? 0,
    };
  });
  const email = rows.results.reduce((s, r) => s + r.email, 0);
  const phone = rows.results.reduce((s, r) => s + r.phone, 0);
  return {
    period: { from: f.from, to: f.to },
    totals: { consumed, email, phone, other: consumed - email - phone, charges: rows.results.reduce((s, r) => s + r.charges, 0), refunds: rows.results.reduce((s, r) => s + r.refunds, 0) },
    allTime: all?.n ?? 0,
    reservedNow: held.results.reduce((s, h) => s + h.n, 0),
    members: out,
    activeMembers: out.filter((m) => m.total !== 0).length,
    memberCount: members.results.length,
    actions: acts.results.map((a) => ({ ...a, kind: actionKind(a.key) })),
    series: series.results,
  };
}

export type ActivityRow = { id: string; seq: number; userId: string | null; member: string | null; action: string | null; actionName: string | null; credits: number; createdAt: string; status: "Charged" | "Charged, later refunded" | "Refund"; reference: string };
export const ACTIVITY_PAGE = 50;

/** Credit-consuming activity, newest first, cursor-paged by ledger seq. */
export async function usageActivity(core: Db, ws: string, f: UsageFilter, opts: { before?: number | null; limit?: number } = {}): Promise<{ rows: ActivityRow[]; nextBefore: number | null }> {
  const { sql, args } = filterSql(f);
  const limit = opts.limit ?? ACTIVITY_PAGE;
  const extra = opts.before ? ` AND c.seq < ?${args.length + 2}` : "";
  const { results } = await core
    .prepare(
      `WITH c AS (${CHARGES})
       SELECT c.id, c.seq, c.type, c.charged, c.created_at AS createdAt, c.member AS userId, COALESCE(NULLIF(u.name, ''), u.email) AS member, c.act AS action, a.name AS actionName,
              EXISTS (SELECT 1 FROM credit_ledger r WHERE r.related_entry_id = c.id AND r.type = 'refund') AS refunded, c.related_entry_id AS related
         FROM c LEFT JOIN "user" u ON u.id = c.member LEFT JOIN credit_actions a ON a.key = c.act
        WHERE ${sql}${extra} ORDER BY c.seq DESC LIMIT ${limit + 1}`,
    )
    .bind(ws, ...args, ...(opts.before ? [opts.before] : []))
    .all<{ id: string; seq: number; type: string; charged: number; createdAt: string; userId: string | null; member: string | null; action: string | null; actionName: string | null; refunded: number; related: string | null }>();
  const more = results.length > limit;
  const rows = results.slice(0, limit).map((r): ActivityRow => ({
    id: r.id, seq: r.seq, userId: r.userId, member: r.member, action: r.action, actionName: r.actionName, credits: r.charged, createdAt: r.createdAt,
    status: r.type === "refund" ? "Refund" : r.refunded ? "Charged, later refunded" : "Charged",
    reference: r.id,
  }));
  return { rows, nextBefore: more ? rows[rows.length - 1].seq : null };
}
