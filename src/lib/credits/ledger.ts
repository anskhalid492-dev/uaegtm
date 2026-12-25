// The credit service (C-43, ADR-0007). Every change to a workspace's credits goes through here.
//
// Each operation is one D1 batch (one SQLite transaction). Plans are made from a fresh read, and
// the database refuses anything that became wrong in between:
//   - lots and balances can't go negative (CHECK), a closed lot can't reopen (trigger),
//   - an idempotency key is unique per workspace (UNIQUE) and carries a request hash,
//   - a hold closes once (trigger), a spend is refunded once (unique index),
//   - an unlock exists once per workspace, record and field (primary key).
// When a batch fails for one of those reasons nothing was written; we re-read and re-plan
// (up to 3 times) or return the earlier result for a repeated request.

import { auditStatement, type AuditAction } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { CONTROL_REASON_MIN, creditFail, isInt, type CreditActor, type CreditFail, type EntryType, type Product, type Source, SOURCES } from "./model";
import { currentPrice } from "./prices";

// ---------- shapes ----------

type LotRow = { id: string; remaining: number; granted: number; expires_at: string | null; status: string; created_at: string; source: Source };
type AccountRow = { balance: number; held: number; spending_blocked: number; review_status: string; ws_status: string | null; restricted_at: string | null };
type State = { account: AccountRow; lots: LotRow[]; now: Date; at: string };
type Move = { lotId: string; amount: number; close?: "expired" | "revoked" };

export type EntrySpec = {
  id: string;
  type: EntryType;
  amount: number;
  heldChange?: number;
  charged?: number;
  actor: CreditActor;
  product?: Product | null;
  action?: string | null;
  priceId?: string | null;
  resourceType?: string | null;
  resourceId?: string | null;
  reason?: string | null;
  key: string;
  hash: string;
  relatedEntryId?: string | null;
  holdId?: string | null;
  lotId?: string | null;
  expiresAt?: string | null;
  detail?: Record<string, unknown> | null;
  moves: Move[];
};

type Plan<R> = { entries: EntrySpec[]; before?: DbStatement[]; after?: (entries: EntrySpec[]) => DbStatement[]; result: R };
export type Ok<R> = { ok: true; replayed: boolean } & R;

// ---------- helpers ----------

export async function requestHash(v: unknown): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(v))));
  return [...d].map((x) => x.toString(16).padStart(2, "0")).join("");
}

const due = (l: LotRow, at: string) => l.expires_at !== null && l.expires_at <= at;
/** Spending order (C-43): soonest expiry first, credits without expiry last, then oldest first. */
const spendOrder = (a: LotRow, b: LotRow) =>
  (a.expires_at === null ? 1 : 0) - (b.expires_at === null ? 1 : 0) || (a.expires_at ?? "").localeCompare(b.expires_at ?? "") || a.created_at.localeCompare(b.created_at);

async function loadState(core: Db, ws: string, now = new Date()): Promise<State> {
  const [account, lots] = await Promise.all([
    core
      .prepare("SELECT a.balance, a.held, a.spending_blocked, a.review_status, w.status AS ws_status, w.restricted_at FROM workspaces w LEFT JOIN credit_accounts a ON a.workspace_id = w.id WHERE w.id = ?")
      .bind(ws)
      .first<AccountRow>(),
    core.prepare("SELECT id, remaining, granted, expires_at, status, created_at, source FROM credit_lots WHERE workspace_id = ? AND status = 'active'").bind(ws).all<LotRow>(),
  ]);
  const a = account ?? { balance: 0, held: 0, spending_blocked: 0, review_status: "none", ws_status: null, restricted_at: null };
  return { account: { balance: a.balance ?? 0, held: a.held ?? 0, spending_blocked: a.spending_blocked ?? 0, review_status: a.review_status ?? "none", ws_status: a.ws_status, restricted_at: a.restricted_at ?? null }, lots: lots.results, now, at: now.toISOString() };
}

/** Expiry entries for lots past their date. Included in every batch so expired credits are never spent. */
async function expireDue(s: State): Promise<EntrySpec[]> {
  const out: EntrySpec[] = [];
  for (const l of s.lots.filter((l) => due(l, s.at))) {
    out.push({
      id: newId(),
      type: "expire",
      amount: -l.remaining,
      actor: { type: "system", id: null },
      key: `expire:${l.id}`,
      hash: await requestHash({ expire: l.id }),
      lotId: l.id,
      expiresAt: l.expires_at,
      reason: "Allocation expired",
      moves: [{ lotId: l.id, amount: -l.remaining, close: "expired" }],
    });
  }
  return out;
}

const spendable = (s: State) => s.lots.filter((l) => !due(l, s.at) && l.remaining > 0).sort(spendOrder);
const available = (s: State) => spendable(s).reduce((n, l) => n + l.remaining, 0);

/** Takes `amount` from lots in spending order. Null if there isn't enough. */
function draw(lots: LotRow[], amount: number): Move[] | null {
  const moves: Move[] = [];
  let left = amount;
  for (const l of lots) {
    if (left <= 0) break;
    const take = Math.min(l.remaining, left);
    if (take > 0) moves.push({ lotId: l.id, amount: -take });
    left -= take;
  }
  return left > 0 ? null : moves;
}

/**
 * Gives credits back to the lots they came from (latest expiry first). Credits whose lot has
 * expired, is about to, or was revoked are forfeited, never made spendable again (C-43).
 */
function giveBack(s: State, drawn: { lotId: string; amount: number }[], amount: number): { moves: Move[]; returned: number; forfeited: number } {
  const lots = new Map(s.lots.map((l) => [l.id, l]));
  const order = [...drawn].sort((a, b) => {
    const la = lots.get(a.lotId);
    const lb = lots.get(b.lotId);
    return la && lb ? spendOrder(lb, la) : la ? -1 : 1;
  });
  const moves: Move[] = [];
  let left = amount;
  let returned = 0;
  for (const d of order) {
    if (left <= 0) break;
    const part = Math.min(d.amount, left);
    left -= part;
    const lot = lots.get(d.lotId);
    if (lot && !due(lot, s.at)) {
      moves.push({ lotId: d.lotId, amount: part });
      returned += part;
    }
  }
  return { moves, returned, forfeited: amount - returned };
}

function entryStatements(core: Db, ws: string, e: EntrySpec, at: string): DbStatement[] {
  const s: DbStatement[] = [];
  for (const m of e.moves) {
    s.push(
      m.close
        ? core.prepare("UPDATE credit_lots SET remaining = remaining + ?, status = ?, closed_at = ? WHERE id = ? AND workspace_id = ?").bind(m.amount, m.close, at, m.lotId, ws)
        : core.prepare("UPDATE credit_lots SET remaining = remaining + ? WHERE id = ? AND workspace_id = ?").bind(m.amount, m.lotId, ws),
    );
  }
  s.push(core.prepare("UPDATE credit_accounts SET balance = balance + ?, held = held + ?, updated_at = ? WHERE workspace_id = ?").bind(e.amount, e.heldChange ?? 0, at, ws));
  s.push(
    core
      .prepare(
        `INSERT INTO credit_ledger (id, workspace_id, type, amount, held_change, charged, balance_after, held_after, actor_type, actor_id, product, action, price_id,
           resource_type, resource_id, reason, idempotency_key, request_hash, related_entry_id, hold_id, lot_id, expires_at, detail, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, (SELECT balance FROM credit_accounts WHERE workspace_id = ?2), (SELECT held FROM credit_accounts WHERE workspace_id = ?2),
           ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)`,
      )
      .bind(
        e.id, ws, e.type, e.amount, e.heldChange ?? 0, e.charged ?? 0,
        e.actor.type, e.actor.id, e.product ?? null, e.action ?? null, e.priceId ?? null,
        e.resourceType ?? null, e.resourceId ?? null, e.reason ?? null, e.key, e.hash, e.relatedEntryId ?? null, e.holdId ?? null, e.lotId ?? null,
        e.expiresAt ?? null, e.detail ? JSON.stringify(e.detail) : null, at,
      ),
  );
  for (const m of e.moves) if (m.amount !== 0) s.push(core.prepare("INSERT INTO credit_lot_moves (entry_id, lot_id, amount) VALUES (?, ?, ?)").bind(e.id, m.lotId, m.amount));
  return s;
}

type Existing = { id: string; request_hash: string; amount: number; balance_after: number; held_after: number; charged: number; hold_id: string | null };

async function existingEntry(core: Db, ws: string, key: string) {
  return core.prepare("SELECT id, request_hash, amount, balance_after, held_after, charged, hold_id FROM credit_ledger WHERE workspace_id = ? AND idempotency_key = ?").bind(ws, key).first<Existing>();
}

// "suppressed": the privacy guard saw a new suppression; the re-plan (re-quote) leaves it out.
const RETRYABLE = /CHECK constraint failed|UNIQUE constraint failed|PRIMARY KEY|lot_closed|suppressed/;

/**
 * Plans from a fresh read and commits in one batch, retrying when the database rejects a stale
 * plan. A request whose key already exists returns its earlier result (or a mismatch error).
 */
async function run<R>(
  core: Db,
  ws: string,
  key: string,
  hash: string,
  plan: (s: State) => Promise<Plan<R> | CreditFail>,
  replay: (e: Existing) => R,
  failure?: { actorId: string | null; action: string | null },
): Promise<Ok<R> | CreditFail> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const prior = await existingEntry(core, ws, key);
    if (prior) {
      if (prior.request_hash !== hash) return logFail(core, ws, failure, creditFail("idempotency_mismatch", "This request ID was already used for a different request.", 409));
      return { ok: true, replayed: true, ...replay(prior) };
    }
    const s = await loadState(core, ws);
    const p = await plan(s);
    if ("ok" in p) return logFail(core, ws, failure, p);
    const expired = await expireDue(s);
    const entries = [...expired, ...p.entries];
    const stmts: DbStatement[] = [
      core.prepare("INSERT INTO credit_accounts (workspace_id, created_at, updated_at) VALUES (?, ?, ?) ON CONFLICT (workspace_id) DO NOTHING").bind(ws, s.at, s.at),
      ...(p.before ?? []),
      ...entries.flatMap((e) => entryStatements(core, ws, e, s.at)),
      ...(p.after ? p.after(p.entries) : []),
    ];
    try {
      await core.batch(stmts);
      return { ok: true, replayed: false, ...p.result };
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      if (msg.includes("hold_closed")) return creditFail("hold_closed", "These reserved credits were already settled or released.", 409);
      if (msg.includes("member_spending_disabled")) return logFail(core, ws, failure, MEMBER_DISABLED);
      if (msg.includes("member_limit")) return logFail(core, ws, failure, MEMBER_LIMIT);
      if (msg.includes("workspace_owner_limit")) return logFail(core, ws, failure, WORKSPACE_OWNER_LIMIT);
      if (msg.includes("workspace_limit")) return logFail(core, ws, failure, WORKSPACE_LIMIT);
      if (msg.includes("workspace_restricted")) return logFail(core, ws, failure, RESTRICTED);
      if (!RETRYABLE.test(msg)) throw e;
      // Someone else changed this workspace's credits (or used the same key) in between: re-read.
    }
  }
  return logFail(core, ws, failure, creditFail("conflict", "Credits changed while we were saving. Try again.", 409));
}

async function logFail(core: Db, ws: string | null, f: { actorId: string | null; action: string | null } | undefined, r: CreditFail): Promise<CreditFail> {
  if (f && ["insufficient_credits", "spending_blocked", "member_spending_disabled", "member_limit_reached", "workspace_limit_reached", "workspace_restricted", "idempotency_mismatch", "conflict", "action_disabled", "quote_changed"].includes(r.code)) {
    await recordFailure(core, { workspaceId: ws, actorId: f.actorId, action: f.action, code: r.code, detail: r.detail });
  }
  return r;
}

export async function recordFailure(core: Db, f: { workspaceId: string | null; actorId: string | null; action: string | null; code: string; detail?: Record<string, unknown> }) {
  await core
    .prepare("INSERT INTO credit_failures (id, workspace_id, actor_id, action, code, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(newId(), f.workspaceId, f.actorId, f.action, f.code, f.detail ? JSON.stringify(f.detail) : null, nowIso())
    .run();
}

const admin = (email: string): CreditActor => ({ type: "admin", id: email });
const reasonOk = (r: unknown): r is string => typeof r === "string" && r.trim().length >= 3 && r.trim().length <= 500;
const controlReasonOk = (r: unknown): r is string => typeof r === "string" && r.trim().length >= CONTROL_REASON_MIN && r.trim().length <= 500;
const auditAfter = (core: Db, a: { email: string; ip?: string | null }, action: AuditAction, ws: string, detail: Record<string, unknown>, at?: string) => () => [
  auditStatement(core, { actor: a.email, action, targetType: "workspace", targetId: ws, ip: a.ip, detail }, at),
];

// ---------- grants ----------

export type GrantInput = {
  workspaceId: string;
  source: Source;
  credits: number;
  expiresAt: string | null;
  campaign?: string | null;
  billingRef?: string | null;
  actor: CreditActor;
  reason: string;
  idempotencyKey: string;
  audit?: { email: string; ip?: string | null };
  /** Statements committed in the same transaction as the grant (billing: the payment row). Not run on a replay. */
  extra?: (ids: { entryId: string; lotId: string; at: string }) => DbStatement[];
};

/** Adds an allocation (lot). Used by admins now, by trials and billing later. */
export async function grant(core: Db, g: GrantInput): Promise<Ok<{ entryId: string; lotId: string; balanceAfter: number }> | CreditFail> {
  if (!(SOURCES as readonly string[]).includes(g.source)) return creditFail("invalid", "Unknown allocation type.");
  if (!isInt(g.credits, 1, 10_000_000)) return creditFail("invalid", "Credits must be a whole number from 1 to 10,000,000.");
  if (!reasonOk(g.reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  if (g.expiresAt !== null && (Number.isNaN(Date.parse(g.expiresAt)) || Date.parse(g.expiresAt) <= Date.now())) return creditFail("invalid", "The expiry date must be in the future.");
  const campaign = g.campaign?.trim().slice(0, 100) || null;
  const hash = await requestHash({ op: "grant", ws: g.workspaceId, source: g.source, credits: g.credits, expiresAt: g.expiresAt, campaign, billingRef: g.billingRef ?? null });
  const lotId = newId();
  const entryId = newId();
  return run(
    core,
    g.workspaceId,
    g.idempotencyKey,
    hash,
    async (s) => ({
      before: [
        core
          .prepare("INSERT INTO credit_lots (id, workspace_id, source, granted, remaining, expires_at, campaign, billing_ref, created_by, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)")
          .bind(lotId, g.workspaceId, g.source, g.credits, g.expiresAt, campaign, g.billingRef ?? null, g.actor.id ?? g.actor.type, s.at),
      ],
      entries: [
        {
          id: entryId,
          type: "grant",
          amount: g.credits,
          actor: g.actor,
          key: g.idempotencyKey,
          hash,
          lotId,
          expiresAt: g.expiresAt,
          reason: g.reason.trim(),
          detail: { source: g.source, campaign },
          moves: [{ lotId, amount: g.credits }],
        },
      ],
      after: () => [
        ...(g.audit ? auditAfter(core, g.audit, "credits.granted", g.workspaceId, { credits: g.credits, source: g.source, expiresAt: g.expiresAt, campaign, reason: g.reason.trim(), entryId }, s.at)() : []),
        ...(g.extra ? g.extra({ entryId, lotId, at: s.at }) : []),
      ],
      result: { entryId, lotId, balanceAfter: s.account.balance + g.credits - s.lots.filter((l) => due(l, s.at)).reduce((n, l) => n + l.remaining, 0) },
    }),
    (e) => ({ entryId: e.id, lotId: "", balanceAfter: e.balance_after }),
  );
}

// ---------- charging (spend now, or hold for a slow job) ----------

export type ChargeLine = { actionKey: string; quantity: number };
export type ChargeInput = {
  workspaceId: string;
  actor: CreditActor & { type: "customer" | "system" };
  lines: ChargeLine[];
  resourceType?: string | null;
  resourceId?: string | null;
  idempotencyKey: string;
  /** Prices the customer agreed to (cost preview). Any other price version fails with quote_changed. */
  expectedPriceIds?: string[];
  /** Highest total the customer agreed to. */
  maxCredits?: number;
  /** Extra statements committed in the same transaction (e.g. unlock rows), given the line entry ids. */
  after?: (entryIds: string[], priceIds: string[]) => DbStatement[];
  /**
   * Runs at the start of every attempt (e.g. re-quote). Return a failure to stop, null to go on,
   * or new lines (only ever cheaper, e.g. some fields were unlocked by a colleague meanwhile).
   */
  check?: () => Promise<CreditFail | null | { lines: ChargeLine[] }>;
};

export type ChargeResult = { entryIds: string[]; charged: number; balanceAfter: number; priceIds: string[] };

/** UAE calendar month ("YYYY-MM") of an instant, for member monthly limits. */
export const dubaiMonth = (d: Date | string) => new Date(new Date(d).getTime() + 4 * 3_600_000).toISOString().slice(0, 7);

/**
 * Adds a customer's charge or reservation to their monthly usage, in the same transaction as
 * the charge. Database triggers refuse the increase if spending is off for them or it would pass
 * their monthly limit, so concurrent charges can never exceed it.
 */
function usageUp(core: Db, ws: string, actor: CreditActor, credits: number, at: string): DbStatement[] {
  if (actor.type !== "customer" || !actor.id || credits <= 0) return [];
  return [
    core
      .prepare("INSERT INTO credit_member_usage (workspace_id, user_id, month, used, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (workspace_id, user_id, month) DO UPDATE SET used = used + excluded.used, updated_at = excluded.updated_at")
      .bind(ws, actor.id, dubaiMonth(at), credits, at),
    // The workspace-wide monthly cap (core/0032): same rules, one counter per workspace; its trigger
    // refuses the whole charge if it would pass the cap, so both limits hold under concurrency.
    core
      .prepare("INSERT INTO credit_workspace_usage (workspace_id, month, used, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (workspace_id, month) DO UPDATE SET used = used + excluded.used, updated_at = excluded.updated_at")
      .bind(ws, dubaiMonth(at), credits, at),
  ];
}

/** Gives back usage (release, unused part of a hold, refund) in the month it was counted. Never fails. */
function usageDown(core: Db, ws: string, userId: string | null, credits: number, month: string, at: string): DbStatement[] {
  if (!userId || credits <= 0) return [];
  return [
    core
      .prepare("UPDATE credit_member_usage SET used = MAX(used - ?, 0), updated_at = ? WHERE workspace_id = ? AND user_id = ? AND month = ?")
      .bind(credits, at, ws, userId, month),
    // Only customer usage is ever counted, and only customers have member counters.
    core
      .prepare("UPDATE credit_workspace_usage SET used = MAX(used - ?, 0), updated_at = ? WHERE workspace_id = ? AND month = ? AND EXISTS (SELECT 1 FROM credit_member_usage WHERE workspace_id = ? AND user_id = ? AND month = ?)")
      .bind(credits, at, ws, month, ws, userId, month),
  ];
}

async function priceLines(core: Db, lines: ChargeLine[]) {
  const out = [];
  for (const l of lines) {
    if (!isInt(l.quantity, 1, 100_000)) return creditFail("invalid", "Invalid quantity.");
    const p = await currentPrice(core, l.actionKey);
    if (!p) return creditFail("unknown_action", "Unknown action.", 400);
    if (!p.price.enabled) return creditFail("action_disabled", `${p.action.name} isn't available right now.`, 403, { action: l.actionKey });
    out.push({ ...l, product: p.action.product, name: p.action.name, priceId: p.price.id, unit: p.price.credits, credits: p.price.credits * l.quantity });
  }
  return out;
}

const MEMBER_DISABLED = creditFail("member_spending_disabled", "Your workspace owner has turned off credit spending for your account.", 403);
const MEMBER_LIMIT = creditFail("member_limit_reached", "You have reached your monthly credit allowance. Contact your workspace administrator if you need additional allowance.", 403);
// The owner's own limit (0037): the founder's wording. Same code as the admin cap, so callers treat them alike.
const WORKSPACE_OWNER_LIMIT = creditFail("workspace_limit_reached", "Your workspace has reached its monthly credit spending limit. Contact your workspace owner or administrator to review the limit.", 403);
const WORKSPACE_LIMIT = creditFail("workspace_limit_reached", "This would go over this workspace's monthly credit limit. Contact UAEGTM support.", 403);
const RESTRICTED = creditFail("workspace_restricted", "This workspace is restricted: reveals, exports and credit purchases are paused. Contact UAEGTM support.", 403);

async function memberCheck(core: Db, ws: string, actor: CreditActor, credits: number, now: Date): Promise<CreditFail | null> {
  if (actor.type !== "customer" || !actor.id || credits === 0) return null;
  // Workspace-wide cap first (friendly early answer; the trigger on credit_workspace_usage enforces it).
  const cap = await core
    .prepare("SELECT l.monthly_limit, COALESCE(u.used, 0) AS used FROM credit_workspace_limits l LEFT JOIN credit_workspace_usage u ON u.workspace_id = l.workspace_id AND u.month = ? WHERE l.workspace_id = ?")
    .bind(dubaiMonth(now), ws)
    .first<{ monthly_limit: number | null; used: number }>();
  if (cap && cap.monthly_limit !== null && cap.used + credits > cap.monthly_limit) return { ...WORKSPACE_LIMIT, detail: { limit: cap.monthly_limit, used: cap.used } };
  const own = await core
    .prepare("SELECT l.monthly_limit, COALESCE(u.used, 0) AS used FROM credit_workspace_owner_limits l LEFT JOIN credit_workspace_usage u ON u.workspace_id = l.workspace_id AND u.month = ? WHERE l.workspace_id = ?")
    .bind(dubaiMonth(now), ws)
    .first<{ monthly_limit: number; used: number }>();
  if (own && own.used + credits > own.monthly_limit) return { ...WORKSPACE_OWNER_LIMIT, detail: { limit: own.monthly_limit, used: own.used } };
  const lim = await core.prepare("SELECT spending_enabled, monthly_limit FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?").bind(ws, actor.id).first<{ spending_enabled: number; monthly_limit: number | null }>();
  if (!lim) return null;
  if (!lim.spending_enabled) return MEMBER_DISABLED;
  if (lim.monthly_limit !== null) {
    // A friendly early answer; the database triggers are what actually enforce the limit.
    const used = await core
      .prepare("SELECT used AS n FROM credit_member_usage WHERE workspace_id = ? AND user_id = ? AND month = ?")
      .bind(ws, actor.id, dubaiMonth(now))
      .first<{ n: number }>();
    if ((used?.n ?? 0) + credits > lim.monthly_limit) return { ...MEMBER_LIMIT, detail: { limit: lim.monthly_limit, used: used?.n ?? 0 } };
  }
  return null;
}

/** Spends credits now. Lines with a cost of 0 are recorded but take nothing. */
export async function spend(core: Db, c: ChargeInput): Promise<Ok<ChargeResult> | CreditFail> {
  const hash = await requestHash({ op: "spend", ws: c.workspaceId, lines: c.lines, resource: [c.resourceType ?? null, c.resourceId ?? null] });
  const failure = { actorId: c.actor.id, action: c.lines.map((l) => l.actionKey).join(",") };
  return run(
    core,
    c.workspaceId,
    c.idempotencyKey,
    hash,
    async (s) => {
      if (s.account.ws_status !== "active") return creditFail("forbidden", "This workspace can't use credits right now.", 403);
      if (s.account.restricted_at && c.actor.type === "customer") return RESTRICTED;
      if (s.account.spending_blocked) return creditFail("spending_blocked", "Credit spending is paused for this workspace. Contact UAEGTM support.", 403);
      let lines = c.lines;
      if (c.check) {
        const f = await c.check();
        if (f && "ok" in f) return f;
        if (f) lines = f.lines;
      }
      const priced = await priceLines(core, lines);
      if ("ok" in priced) return priced;
      const total = priced.reduce((n, l) => n + l.credits, 0);
      if (c.expectedPriceIds && priced.some((l) => !c.expectedPriceIds!.includes(l.priceId))) return creditFail("quote_changed", "A price changed since you reviewed the cost.", 409);
      if (c.maxCredits !== undefined && total > c.maxCredits) return creditFail("quote_changed", "The cost went up since you reviewed it.", 409);
      const m = await memberCheck(core, c.workspaceId, c.actor, total, s.now);
      if (m) return m;
      const lots = spendable(s);
      const moves = draw(lots, total);
      if (!moves) return creditFail("insufficient_credits", "Not enough credits for this.", 402, { needed: total, available: available(s) });
      // Split the drawn credits across the line entries in order.
      const queue = moves.map((m) => ({ ...m, amount: -m.amount }));
      const entries: EntrySpec[] = priced.map((l, i) => {
        const mine: Move[] = [];
        let need = l.credits;
        while (need > 0) {
          const q = queue[0];
          const take = Math.min(q.amount, need);
          mine.push({ lotId: q.lotId, amount: -take });
          q.amount -= take;
          need -= take;
          if (q.amount === 0) queue.shift();
        }
        return {
          id: newId(),
          type: "spend",
          amount: -l.credits,
          charged: l.credits,
          actor: c.actor,
          product: l.product,
          action: l.actionKey,
          priceId: l.priceId,
          resourceType: c.resourceType ?? null,
          resourceId: c.resourceId ?? null,
          key: i === 0 ? c.idempotencyKey : `${c.idempotencyKey}#${i}`,
          hash,
          detail: { quantity: l.quantity, unitCredits: l.unit },
          moves: mine,
        };
      });
      const due0 = s.lots.filter((l) => due(l, s.at)).reduce((n, l) => n + l.remaining, 0);
      return {
        entries,
        after: (es) => [...usageUp(core, c.workspaceId, c.actor, total, s.at), ...(c.after ? c.after(es.map((e) => e.id), priced.map((l) => l.priceId)) : [])],
        result: { entryIds: entries.map((e) => e.id), charged: total, balanceAfter: s.account.balance - due0 - total, priceIds: priced.map((l) => l.priceId) },
      };
    },
    (e) => ({ entryIds: [e.id], charged: e.charged, balanceAfter: e.balance_after, priceIds: [] }),
    failure,
  );
}

export type HoldResult = { holdId: string | null; entryId: string | null; credits: number; deadline: string | null; balanceAfter: number };

/** Reserves credits for a slow job. The job must settle, release or extend before the deadline. */
export async function hold(core: Db, c: Omit<ChargeInput, "after" | "lines"> & { line: ChargeLine; minutes: number }): Promise<Ok<HoldResult> | CreditFail> {
  const hash = await requestHash({ op: "hold", ws: c.workspaceId, line: c.line, resource: [c.resourceType ?? null, c.resourceId ?? null] });
  const failure = { actorId: c.actor.id, action: c.line.actionKey };
  const holdId = newId();
  return run<HoldResult>(
    core,
    c.workspaceId,
    c.idempotencyKey,
    hash,
    async (s) => {
      if (s.account.ws_status !== "active") return creditFail("forbidden", "This workspace can't use credits right now.", 403);
      if (s.account.restricted_at && c.actor.type === "customer") return RESTRICTED;
      if (s.account.spending_blocked) return creditFail("spending_blocked", "Credit spending is paused for this workspace. Contact UAEGTM support.", 403);
      const priced = await priceLines(core, [c.line]);
      if ("ok" in priced) return priced;
      const [l] = priced;
      if (c.expectedPriceIds && !c.expectedPriceIds.includes(l.priceId)) return creditFail("quote_changed", "A price changed since you reviewed the cost.", 409);
      const m = await memberCheck(core, c.workspaceId, c.actor, l.credits, s.now);
      if (m) return m;
      const deadline = new Date(s.now.getTime() + c.minutes * 60_000).toISOString();
      const due0 = s.lots.filter((x) => due(x, s.at)).reduce((n, x) => n + x.remaining, 0);
      if (l.credits === 0) return { entries: [], result: { holdId: null, entryId: null, credits: 0, deadline: null, balanceAfter: s.account.balance - due0 } };
      const moves = draw(spendable(s), l.credits);
      if (!moves) return creditFail("insufficient_credits", "Not enough credits for this.", 402, { needed: l.credits, available: available(s) });
      const entryId = newId();
      return {
        entries: [
          {
            id: entryId,
            type: "hold",
            amount: -l.credits,
            heldChange: l.credits,
            actor: c.actor,
            product: l.product,
            action: l.actionKey,
            priceId: l.priceId,
            resourceType: c.resourceType ?? null,
            resourceId: c.resourceId ?? null,
            key: c.idempotencyKey,
            hash,
            holdId,
            detail: { quantity: l.quantity, unitCredits: l.unit, deadline },
            moves,
          },
        ],
        after: () => [
          ...usageUp(core, c.workspaceId, c.actor, l.credits, s.at),
          core
            .prepare("INSERT INTO credit_holds (id, workspace_id, entry_id, amount, action, product, price_id, actor_id, resource_type, resource_id, deadline, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(holdId, c.workspaceId, entryId, l.credits, l.actionKey, l.product, l.priceId, c.actor.id, c.resourceType ?? null, c.resourceId ?? null, deadline, s.at),
        ],
        result: { holdId, entryId, credits: l.credits, deadline, balanceAfter: s.account.balance - due0 - l.credits },
      };
    },
    (e) => ({ holdId: e.hold_id, entryId: e.id, credits: -e.amount, deadline: null, balanceAfter: e.balance_after }),
    failure,
  );
}

type HoldRow = { id: string; workspace_id: string; entry_id: string; amount: number; status: string; action: string; product: Product; price_id: string | null; actor_id: string | null; deadline: string; created_at: string };

/** A running job calls this to keep its hold (heartbeat). Fails once the hold was closed. */
export async function extendHold(core: Db, holdId: string, minutes: number): Promise<{ ok: true; deadline: string } | CreditFail> {
  const deadline = new Date(Date.now() + minutes * 60_000).toISOString();
  try {
    const r = await core.prepare("UPDATE credit_holds SET deadline = ? WHERE id = ?").bind(deadline, holdId).run();
    if (!r.meta.changes) return creditFail("not_found", "Hold not found.", 404);
    return { ok: true, deadline };
  } catch (e) {
    if (String(e).includes("hold_closed")) return creditFail("hold_closed", "This hold was already closed.", 409);
    throw e;
  }
}

/**
 * Closes a hold. settle: the job finished and used `charged` credits (≤ held); the rest goes back.
 * release: the job failed; everything goes back. timed_out: cleanup after the deadline + grace.
 * Credits whose allocation expired meanwhile are forfeited, never made spendable again.
 */
async function closeHold(core: Db, holdId: string, mode: "settled" | "released" | "timed_out", charged: number, actor: CreditActor, reason: string | null, audit?: { email: string; ip?: string | null }) {
  const h = await core.prepare("SELECT * FROM credit_holds WHERE id = ?").bind(holdId).first<HoldRow>();
  if (!h) return creditFail("not_found", "Hold not found.", 404);
  if (!isInt(charged, 0, h.amount)) return creditFail("invalid", "Charged credits can't exceed the reserved amount.");
  const key = `${mode === "settled" ? "settle" : "release"}:${holdId}`;
  const hash = await requestHash({ op: key, charged });
  if (h.status !== "held") {
    // The same close repeated (e.g. a retried job) gets its earlier result; anything else is refused.
    const prior = await existingEntry(core, h.workspace_id, key);
    if (prior && prior.request_hash === hash) return { ok: true as const, replayed: true, entryId: prior.id, returned: 0, forfeited: 0 };
    return creditFail("hold_closed", "These reserved credits were already settled or released.", 409);
  }
  const entryId = newId();
  const r = await run(
    core,
    h.workspace_id,
    key,
    hash,
    async (s) => {
      const fresh = await core.prepare("SELECT status FROM credit_holds WHERE id = ?").bind(holdId).first<{ status: string }>();
      if (fresh?.status !== "held") return creditFail("hold_closed", "These reserved credits were already settled or released.", 409);
      const { results: moves } = await core.prepare("SELECT lot_id AS lotId, -amount AS amount FROM credit_lot_moves WHERE entry_id = ?").bind(h.entry_id).all<{ lotId: string; amount: number }>();
      const back = giveBack(s, moves, h.amount - charged);
      return {
        entries: [
          {
            id: entryId,
            type: mode === "settled" ? "settle" : "release",
            amount: back.returned,
            heldChange: -h.amount,
            charged,
            // Charged credits belong to the member who started the job (usage reports, monthly
            // limits, refunds); who closed the hold is kept in the detail.
            actor: mode === "settled" && h.actor_id ? { type: "customer", id: h.actor_id } : actor,
            product: h.product,
            action: h.action,
            priceId: h.price_id,
            key,
            hash,
            holdId,
            relatedEntryId: h.entry_id,
            reason,
            detail: { held: h.amount, charged, returned: back.returned, forfeited: back.forfeited, timedOut: mode === "timed_out", closedBy: actor.type === "admin" ? actor.id : actor.type },
            moves: back.moves,
          },
        ],
        before: [core.prepare("UPDATE credit_holds SET status = ?, charged = ?, closed_at = ?, closed_entry_id = ? WHERE id = ?").bind(mode, charged, s.at, entryId, holdId)],
        // The member's monthly usage counted the whole hold; give back what wasn't charged.
        after: () => [
          ...usageDown(core, h.workspace_id, h.actor_id, h.amount - charged, dubaiMonth(h.created_at), s.at),
          ...(audit ? auditAfter(core, audit, "credits.hold_released", h.workspace_id, { holdId, reason }, s.at)() : []),
        ],
        result: { entryId, returned: back.returned, forfeited: back.forfeited },
      };
    },
    (e) => ({ entryId: e.id, returned: 0, forfeited: 0 }),
  );
  return r;
}

export const settleHold = (core: Db, holdId: string, charged: number) => closeHold(core, holdId, "settled", charged, { type: "system", id: null }, null);
export const releaseHold = (core: Db, holdId: string, reason: string) => closeHold(core, holdId, "released", 0, { type: "system", id: null }, reason);
export async function adminReleaseHold(core: Db, a: { email: string; ip?: string | null }, holdId: string, reason: unknown) {
  if (!reasonOk(reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  return closeHold(core, holdId, "released", 0, admin(a.email), reason.trim(), a);
}

// ---------- corrections ----------

/** Lots an entry drew from (net), e.g. a spend's moves, or a hold's minus what its settle gave back. */
async function netDrawn(core: Db, entryIds: string[]) {
  const { results } = await core
    .prepare(`SELECT lot_id AS lotId, -SUM(amount) AS amount FROM credit_lot_moves WHERE entry_id IN (${entryIds.map(() => "?").join(",")}) GROUP BY lot_id HAVING SUM(amount) < 0`)
    .bind(...entryIds)
    .all<{ lotId: string; amount: number }>();
  return results;
}

/** Returns a charge's credits to their original lots (once). Expired portions are forfeited. */
export async function refund(core: Db, a: { email: string; ip?: string | null }, workspaceId: string, entryId: string, reason: unknown, idempotencyKey: string) {
  if (!reasonOk(reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  const orig = await core
    .prepare(
      `SELECT e.id, e.type, e.charged, e.product, e.action, e.hold_id, e.related_entry_id, e.actor_type, e.actor_id,
              COALESCE((SELECT h.created_at FROM credit_ledger h WHERE h.id = e.related_entry_id AND e.type = 'settle'), e.created_at) AS counted_at
         FROM credit_ledger e WHERE e.id = ? AND e.workspace_id = ?`,
    )
    .bind(entryId, workspaceId)
    .first<{ id: string; type: EntryType; charged: number; product: Product | null; action: string | null; hold_id: string | null; related_entry_id: string | null; actor_type: string; actor_id: string | null; counted_at: string }>();
  if (!orig || !["spend", "settle"].includes(orig.type) || orig.charged <= 0) return creditFail("not_found", "Only charges can be refunded.", 404);
  const done = await core.prepare("SELECT id FROM credit_ledger WHERE related_entry_id = ? AND type = 'refund'").bind(entryId).first();
  if (done) return creditFail("conflict", "This charge was already refunded.", 409);
  const hash = await requestHash({ op: "refund", entryId });
  const newEntry = newId();
  return run(
    core,
    workspaceId,
    idempotencyKey,
    hash,
    async (s) => {
      const drawn = await netDrawn(core, orig.type === "settle" ? [orig.related_entry_id!, orig.id] : [orig.id]);
      const back = giveBack(s, drawn, orig.charged);
      return {
        entries: [
          {
            id: newEntry,
            type: "refund",
            amount: back.returned,
            charged: -orig.charged,
            actor: admin(a.email),
            product: orig.product,
            action: orig.action,
            key: idempotencyKey,
            hash,
            relatedEntryId: orig.id,
            reason: reason.trim(),
            detail: { refunded: orig.charged, returned: back.returned, forfeited: back.forfeited },
            moves: back.moves,
          },
        ],
        after: () => [
          ...(orig.actor_type === "customer" ? usageDown(core, workspaceId, orig.actor_id, orig.charged, dubaiMonth(orig.counted_at), s.at) : []),
          ...auditAfter(core, a, "credits.refunded", workspaceId, { entryId, credits: orig.charged, returned: back.returned, forfeited: back.forfeited, reason: reason.trim() }, s.at)(),
        ],
        result: { entryId: newEntry, returned: back.returned, forfeited: back.forfeited },
      };
    },
    (e) => ({ entryId: e.id, returned: 0, forfeited: 0 }),
  );
}

/** Admin deduction: takes credits in spending order, never below zero. */
export async function adminDebit(core: Db, a: { email: string; ip?: string | null }, workspaceId: string, credits: unknown, reason: unknown, idempotencyKey: string) {
  if (!isInt(credits, 1, 10_000_000)) return creditFail("invalid", "Credits must be a whole number from 1 to 10,000,000.");
  if (!reasonOk(reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  const hash = await requestHash({ op: "admin_debit", workspaceId, credits });
  const entryId = newId();
  return run(
    core,
    workspaceId,
    idempotencyKey,
    hash,
    async (s) => {
      const moves = draw(spendable(s), credits);
      if (!moves) return creditFail("insufficient_credits", `The workspace has only ${available(s)} available credits. Balances never go below zero.`, 409);
      return {
        entries: [{ id: entryId, type: "admin_debit", amount: -credits, actor: admin(a.email), key: idempotencyKey, hash, reason: reason.trim(), moves }],
        after: auditAfter(core, a, "credits.deducted", workspaceId, { credits, reason: reason.trim(), entryId }, s.at),
        result: { entryId },
      };
    },
    (e) => ({ entryId: e.id }),
  );
}

/**
 * Takes back what's left of one allocation and closes it. 'reversal' for mistakes;
 * 'chargeback' also records what couldn't be taken back and flags the workspace (C-43).
 */
export async function revokeLot(
  core: Db,
  a: { email: string; ip?: string | null },
  lotId: string,
  mode: "reversal" | "chargeback",
  reason: unknown,
  idempotencyKey: string,
  opts: { blockSpending?: boolean } = {},
) {
  if (!reasonOk(reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  const lot = await core.prepare("SELECT id, workspace_id, granted, status FROM credit_lots WHERE id = ?").bind(lotId).first<{ id: string; workspace_id: string; granted: number; status: string }>();
  if (!lot) return creditFail("not_found", "Allocation not found.", 404);
  if (lot.status !== "active") return creditFail("conflict", "This allocation is already closed.", 409);
  const ws = lot.workspace_id;
  const hash = await requestHash({ op: mode, lotId });
  const entryId = newId();
  return run(
    core,
    ws,
    idempotencyKey,
    hash,
    async (s) => {
      const l = s.lots.find((x) => x.id === lotId);
      if (!l || due(l, s.at)) return creditFail("conflict", "This allocation is already closed or expiring.", 409);
      const recovered = l.remaining;
      const shortfall = lot.granted - recovered;
      const at = s.at;
      const after: DbStatement[] = [];
      if (recovered === 0) after.push(core.prepare("UPDATE credit_lots SET remaining = remaining - 0, status = 'revoked', closed_at = ? WHERE id = ?").bind(at, lotId));
      if (mode === "chargeback") {
        if (shortfall > 0)
          after.push(
            core.prepare("INSERT INTO credit_shortfalls (id, workspace_id, lot_id, entry_id, amount, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), ws, lotId, entryId, shortfall, reason.trim(), at),
          );
        after.push(
          core
            .prepare("UPDATE credit_accounts SET review_status = 'review', review_reason = ?, review_set_at = ?, review_set_by = ?, spending_blocked = MAX(spending_blocked, ?), updated_at = ? WHERE workspace_id = ?")
            .bind(`Chargeback: ${reason.trim()}`, at, a.email, opts.blockSpending === false ? 0 : 1, at, ws),
        );
      }
      after.push(
        auditStatement(core, { actor: a.email, action: mode === "chargeback" ? "credits.chargeback" : "credits.lot_revoked", targetType: "workspace", targetId: ws, ip: a.ip, detail: { lotId, recovered, shortfall, reason: reason.trim(), blockSpending: opts.blockSpending !== false } }, at),
      );
      return {
        entries: [
          {
            id: entryId,
            type: mode,
            amount: -recovered,
            actor: admin(a.email),
            key: idempotencyKey,
            hash,
            lotId,
            reason: reason.trim(),
            detail: { granted: lot.granted, recovered, unrecovered: shortfall },
            moves: recovered > 0 ? [{ lotId, amount: -recovered, close: "revoked" }] : [],
          },
        ],
        after: () => after,
        result: { entryId, recovered, shortfall },
      };
    },
    (e) => ({ entryId: e.id, recovered: 0, shortfall: 0 }),
  );
}

/** Changes an active allocation's expiry, recorded as its own entry (history isn't edited). */
export async function changeExpiry(core: Db, a: { email: string; ip?: string | null }, lotId: string, expiresAt: unknown, reason: unknown, idempotencyKey: string) {
  if (!reasonOk(reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  if (expiresAt !== null && (typeof expiresAt !== "string" || Number.isNaN(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) return creditFail("invalid", "Choose a future date, or no expiry.");
  const to = expiresAt === null ? null : new Date(expiresAt as string).toISOString();
  const lot = await core.prepare("SELECT workspace_id, expires_at, status FROM credit_lots WHERE id = ?").bind(lotId).first<{ workspace_id: string; expires_at: string | null; status: string }>();
  if (!lot) return creditFail("not_found", "Allocation not found.", 404);
  if (lot.status !== "active") return creditFail("conflict", "Expired or revoked allocations can't be changed.", 409);
  const hash = await requestHash({ op: "expiry", lotId, to });
  const entryId = newId();
  return run(
    core,
    lot.workspace_id,
    idempotencyKey,
    hash,
    async (s) => {
      const l = s.lots.find((x) => x.id === lotId);
      if (!l || due(l, s.at)) return creditFail("conflict", "This allocation already expired.", 409);
      return {
        before: [core.prepare("UPDATE credit_lots SET expires_at = ? WHERE id = ?").bind(to, lotId)],
        entries: [{ id: entryId, type: "expiry_change", amount: 0, actor: admin(a.email), key: idempotencyKey, hash, lotId, expiresAt: to, reason: reason.trim(), detail: { from: l.expires_at, to }, moves: [] }],
        after: auditAfter(core, a, "credits.expiry_changed", lot.workspace_id, { lotId, from: l.expires_at, to, reason: reason.trim() }, s.at),
        result: { entryId },
      };
    },
    (e) => ({ entryId: e.id }),
  );
}

// ---------- partial take-back (billing review decisions, B4 / C-60) ----------

/**
 * Takes up to `credits` back from ONE allocation, after an admin approved a billing review
 * (refund or lost dispute). Same guarantees as revokeLot: never more than what is left in the
 * allocation, the rest recorded as a shortfall, never negative, one atomic batch. The allocation
 * stays open (a partial refund leaves the rest of the purchase spendable). `extra` statements
 * (the decision row, review closure) commit in the same transaction.
 */
export async function takeBackCredits(
  core: Db,
  a: { email: string; ip?: string | null },
  /** The workspace the caller expects; refused if the allocation belongs to another (isolation). */
  workspaceId: string,
  lotId: string,
  credits: number,
  reason: unknown,
  idempotencyKey: string,
  extra: (ids: { entryId: string; taken: number; shortfall: number; at: string }) => DbStatement[] = () => [],
) {
  if (!reasonOk(reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  if (!isInt(credits, 1, 10_000_000)) return creditFail("invalid", "Credits must be a whole number from 1 to 10,000,000.");
  const lot = await core.prepare("SELECT id, workspace_id, granted, status FROM credit_lots WHERE id = ?").bind(lotId).first<{ id: string; workspace_id: string; granted: number; status: string }>();
  if (!lot || lot.workspace_id !== workspaceId) return creditFail("not_found", "Allocation not found.", 404);
  const ws = lot.workspace_id;
  const hash = await requestHash({ op: "take_back", ws, lotId, credits });
  const entryId = newId();
  const r = await run(
    core,
    ws,
    idempotencyKey,
    hash,
    async (s) => {
      // An expired or closed allocation has nothing left: the whole amount is a shortfall.
      const l = s.lots.find((x) => x.id === lotId && !due(x, s.at));
      const taken = Math.min(credits, l?.remaining ?? 0);
      const shortfall = credits - taken;
      const at = s.at;
      return {
        entries: [
          {
            id: entryId,
            type: "reversal",
            amount: -taken,
            actor: admin(a.email),
            key: idempotencyKey,
            hash,
            lotId,
            reason: reason.trim(),
            detail: { requested: credits, taken, unrecovered: shortfall },
            moves: taken > 0 ? [{ lotId, amount: -taken }] : [],
          },
        ],
        after: () => [
          ...(shortfall > 0
            ? [core.prepare("INSERT INTO credit_shortfalls (id, workspace_id, lot_id, entry_id, amount, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), ws, lotId, entryId, shortfall, reason.trim(), at)]
            : []),
          auditStatement(core, { actor: a.email, action: "credits.taken_back", targetType: "workspace", targetId: ws, ip: a.ip, detail: { lotId, requested: credits, taken, shortfall, reason: reason.trim() } }, at),
          ...extra({ entryId, taken, shortfall, at }),
        ],
        result: { entryId, taken, shortfall },
      };
    },
    (e) => ({ entryId: e.id, taken: -e.amount, shortfall: 0 }),
  );
  // Replay: report the shortfall recorded the first time (read only).
  if (r.ok && "replayed" in r && r.replayed) {
    const sf = await core.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM credit_shortfalls WHERE entry_id = ?").bind(r.entryId).first<{ n: number }>();
    return { ...r, shortfall: sf?.n ?? 0 };
  }
  return r;
}

// ---------- account flags (not ledger entries; audit-logged) ----------

export async function setSpendingBlocked(core: Db, a: { email: string; ip?: string | null }, ws: string, blocked: boolean, reason: unknown) {
  if (!controlReasonOk(reason)) return creditFail("invalid", `Give a reason (${CONTROL_REASON_MIN} to 500 characters).`);
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO credit_accounts (workspace_id, created_at, updated_at) VALUES (?, ?, ?) ON CONFLICT (workspace_id) DO NOTHING").bind(ws, at, at),
    core.prepare("UPDATE credit_accounts SET spending_blocked = ?, updated_at = ? WHERE workspace_id = ?").bind(blocked ? 1 : 0, at, ws),
    auditStatement(core, { actor: a.email, action: blocked ? "credits.spending_blocked" : "credits.spending_unblocked", targetType: "workspace", targetId: ws, ip: a.ip, detail: { reason: reason.trim() } }, at),
  ]);
  return { ok: true as const };
}

export async function setReview(core: Db, a: { email: string; ip?: string | null }, ws: string, review: boolean, reason: unknown) {
  if (!controlReasonOk(reason)) return creditFail("invalid", `Give a reason (${CONTROL_REASON_MIN} to 500 characters).`);
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO credit_accounts (workspace_id, created_at, updated_at) VALUES (?, ?, ?) ON CONFLICT (workspace_id) DO NOTHING").bind(ws, at, at),
    core
      .prepare("UPDATE credit_accounts SET review_status = ?, review_reason = ?, review_set_at = ?, review_set_by = ?, updated_at = ? WHERE workspace_id = ?")
      .bind(review ? "review" : "none", review ? reason.trim() : null, at, a.email, at, ws),
    auditStatement(core, { actor: a.email, action: review ? "credits.review_set" : "credits.review_cleared", targetType: "workspace", targetId: ws, ip: a.ip, detail: { reason: reason.trim() } }, at),
  ]);
  return { ok: true as const };
}

export async function resolveShortfall(core: Db, a: { email: string; ip?: string | null }, id: string, resolution: unknown) {
  if (!reasonOk(resolution)) return creditFail("invalid", "Describe the resolution (3 to 500 characters).");
  const sf = await core.prepare("SELECT workspace_id FROM credit_shortfalls WHERE id = ? AND status = 'open'").bind(id).first<{ workspace_id: string }>();
  if (!sf) return creditFail("not_found", "Open shortfall not found.", 404);
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE credit_shortfalls SET status = 'resolved', resolution = ?, resolved_at = ?, resolved_by = ? WHERE id = ? AND status = 'open'").bind(resolution.trim(), at, a.email, id),
    auditStatement(core, { actor: a.email, action: "credits.shortfall_resolved", targetType: "workspace", targetId: sf.workspace_id, ip: a.ip, detail: { shortfallId: id, resolution: resolution.trim() } }, at),
  ]);
  return { ok: true as const };
}

export type MemberLimit = { spendingEnabled: boolean; monthlyLimit: number | null };
const MEMBER_LIMIT_MAX = 10_000_000;
export const memberLimitValid = (v: MemberLimit) => typeof v.spendingEnabled === "boolean" && (v.monthlyLimit === null || isInt(v.monthlyLimit, 0, MEMBER_LIMIT_MAX));

/** The write itself, as a statement, so a caller can batch it with its audit entry. */
export function memberLimitStatement(core: Db, ws: string, userId: string, by: string, v: MemberLimit, at = nowIso()) {
  return core
    .prepare(
      "INSERT INTO credit_member_limits (workspace_id, user_id, spending_enabled, monthly_limit, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (workspace_id, user_id) DO UPDATE SET spending_enabled = excluded.spending_enabled, monthly_limit = excluded.monthly_limit, updated_by = excluded.updated_by, updated_at = excluded.updated_at",
    )
    .bind(ws, userId, v.spendingEnabled ? 1 : 0, v.monthlyLimit, by, at);
}

/** Foundation for owner spending controls (C-43): per-member on/off and monthly limit. */
export async function setMemberLimit(core: Db, ws: string, userId: string, by: string, v: MemberLimit) {
  if (!memberLimitValid(v)) return creditFail("invalid", "Enter a whole number of credits, or no limit.");
  await memberLimitStatement(core, ws, userId, by, v).run();
  return { ok: true as const };
}

// ---------- nightly sweep ----------

/**
 * Expires due allocations and releases holds past their deadline + grace. A job that is still
 * running keeps extending its deadline, so it is never released from under it.
 */
export async function sweepCredits(core: Db, opts: { graceMinutes: number; now?: Date }) {
  const now = opts.now ?? new Date();
  const at = now.toISOString();
  const { results: dueWs } = await core.prepare("SELECT DISTINCT workspace_id FROM credit_lots WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= ?").bind(at).all<{ workspace_id: string }>();
  let expiredWorkspaces = 0;
  for (const { workspace_id } of dueWs) {
    const r = await run(
      core,
      workspace_id,
      `sweep:${workspace_id}:${at}`,
      "sweep",
      async () => ({ entries: [], result: {} }),
      () => ({}),
    );
    if (r.ok) expiredWorkspaces++;
  }
  const cutoff = new Date(now.getTime() - opts.graceMinutes * 60_000).toISOString();
  const { results: late } = await core.prepare("SELECT id FROM credit_holds WHERE status = 'held' AND deadline < ? LIMIT 500").bind(cutoff).all<{ id: string }>();
  let released = 0;
  for (const h of late) {
    const r = await closeHold(core, h.id, "timed_out", 0, { type: "system", id: null }, "Job didn't finish before its deadline");
    if (r.ok) released++;
  }
  await core.prepare("DELETE FROM credit_failures WHERE created_at < ?").bind(new Date(now.getTime() - 90 * 86_400_000).toISOString()).run();
  const result = { expiredWorkspaces, releasedHolds: released };
  // Last run, shown in Admin → System health so the schedule can be verified.
  await core
    .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES ('credit_sweep_last', ?, ?, 'system') ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(JSON.stringify({ at, ...result }), nowIso())
    .run();
  return result;
}
