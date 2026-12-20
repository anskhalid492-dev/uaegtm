// On-demand streamed CSV exports of B2B people and companies (Phase 3.4, C-56 §2; settlement C-57).
//
// - Nothing of the file is ever stored: rows are built in memory per batch, written into the HTTP
//   response and dropped. The `exports` row keeps audit metadata and, for the re-download window
//   only, the record identifiers (never values, contents or fingerprints).
// - Confirming charges for and PERMANENTLY unlocks the selected contact fields for the workspace, in
//   one atomic batch with the export row (credit service, privacy guard). Re-downloads are free.
// - Every batch of every download re-checks the switch, suppression and entitlement; suppressed or
//   withdrawn records are left out. Records and fields are fixed by the export row; a download
//   request carries neither. Only the owning workspace's member who created the export can download.
// - A download is `completed` only when the server wrote the last row and closed the stream; a
//   cancelled stream is `interrupted`, an error `failed`. The charge stands either way.
// - After the window the identifier list is deleted (expireExports, 15-minute cron) and downloads are
//   refused; a new export is free for fields already unlocked.

import { actionAllowed, getPolicy, policyMessage } from "@/lib/workspaces/policies";
import { gate, getAccess } from "@/lib/access/settings";
import { creditFail, type CreditFail } from "@/lib/credits/model";
import {
  confirmUnlock,
  entitledFields,
  quoteUnlock,
  refKey,
  type Quote,
  type RecordRef,
  type UnlockItem,
} from "@/lib/credits/unlocks";
import type { Db } from "@/lib/db/types";
import { csvLine, UTF8_BOM } from "@/lib/exports/csv";
import { REAL_DATA_PROCESSING_APPROVED } from "@/lib/normalize/batch";
import { checkSubjects, type Subject } from "@/lib/privacy/suppression";
import type { Actor } from "@/lib/workspaces/model";
import { restrictionBlock } from "@/lib/workspaces/restrictions";
import { authorize } from "@/lib/workspaces/service";
import { FUNCTIONS, SENIORITY } from "./labels";
import {
  cpRef,
  owners,
  port,
  REF,
  targets,
  type Owner,
  type RevealDeps,
  type RevealField,
  type Target,
} from "./reveals";

export type ExportDeps = RevealDeps & { now?: () => Date };
export type ExportKind = "people" | "companies";
export const EXPORT_FIELDS: RevealField[] = ["email", "phone"];
/** Records per streamed batch: bounded memory, one suppression check per batch. */
export const EXPORT_BATCH = 250;
/** A download holds a concurrency slot this long; every batch renews it. */
export const LEASE_MS = 60_000;

const j = (v: unknown) => JSON.stringify(v);
const clock = (deps: ExportDeps) => (deps.now ?? (() => new Date()))();
const label = (opts: { id: string; label: string }[], id: string | null) =>
  id ? (opts.find((o) => o.id === id)?.label ?? id) : null;

const HEADERS: Record<ExportKind, string[]> = {
  people: [
    "UAEGTM ID",
    "Full name",
    "First name",
    "Last name",
    "Title",
    "Seniority",
    "Function",
    "Company",
    "Company domain",
    "City",
    "Emirate",
    "Country",
  ],
  companies: [
    "UAEGTM ID",
    "Name",
    "Domain",
    "Website",
    "Industry",
    "Employees",
    "Size",
    "Founded",
    "City",
    "Emirate",
    "Country",
  ],
};
const FIELD_HEADER: Record<ExportKind, Record<RevealField, string>> = {
  people: { email: "Email", phone: "Direct phone" },
  companies: { email: "General email", phone: "Main phone" },
};

type Selection = {
  kind: ExportKind;
  fields: RevealField[];
  listId: string | null;
  refs: string[] | null;
};

function parse(raw: unknown): Selection | CreditFail {
  const o = (raw ?? {}) as {
    kind?: unknown;
    fields?: unknown;
    listId?: unknown;
    refs?: unknown;
  };
  if (o.kind !== "people" && o.kind !== "companies")
    return creditFail("invalid", "Choose people or companies.");
  if (
    !Array.isArray(o.fields) ||
    o.fields.some((f) => !EXPORT_FIELDS.includes(f as RevealField))
  )
    return creditFail("invalid", "Invalid fields.");
  const fields = EXPORT_FIELDS.filter((f) =>
    (o.fields as unknown[]).includes(f),
  );
  const prefix = o.kind === "people" ? "b2b:ct_" : "b2b:co_";
  if (typeof o.listId === "string") {
    if (!/^lst_[a-z0-9]{24}$/.test(o.listId))
      return creditFail("invalid", "List not found.");
    return { kind: o.kind, fields, listId: o.listId, refs: null };
  }
  if (
    !Array.isArray(o.refs) ||
    !o.refs.length ||
    o.refs.some(
      (r) => typeof r !== "string" || !REF.test(r) || !r.startsWith(prefix),
    )
  )
    return creditFail("invalid", "Select the records to export.");
  return {
    kind: o.kind,
    fields,
    listId: null,
    refs: [...new Set(o.refs as string[])],
  };
}

/** The records a selection names, checked against the list's workspace and visibility. */
async function resolve(
  core: Db,
  actor: Actor,
  ws: string,
  sel: Selection,
  max: number,
): Promise<string[] | CreditFail> {
  let refs = sel.refs;
  if (sel.listId) {
    const list = await core
      .prepare(
        "SELECT kind, visibility, created_by FROM lists WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL",
      )
      .bind(sel.listId, ws)
      .first<{ kind: string; visibility: string; created_by: string }>();
    if (
      !list ||
      (list.visibility === "private" && list.created_by !== actor.userId)
    )
      return creditFail("not_found", "List not found.", 404);
    if (list.kind !== sel.kind)
      return creditFail(
        "invalid",
        "This list holds a different kind of record.",
      );
    const { results } = await core
      .prepare("SELECT entity_ref FROM list_items WHERE list_id = ?")
      .bind(sel.listId)
      .all<{ entity_ref: string }>();
    refs = results.map((r) => r.entity_ref);
  }
  if (!refs || !refs.length)
    return creditFail("invalid", "There's nothing to export.");
  if (refs.length > max)
    return creditFail(
      "invalid",
      `Exports hold at most ${max.toLocaleString("en-US")} records; this selection has ${refs.length.toLocaleString("en-US")}.`,
    );
  return refs;
}

const hasSubject = (s: Subject) =>
  Boolean(
    s.sourceRecords?.length || s.contactIds?.length || s.identifiers?.length,
  );

type Evaluation = {
  keep: Owner[];
  real: boolean;
  targets: Target[];
  items: UnlockItem[];
  privacy: ReturnType<typeof port>;
  restricted: Map<string, Set<string>>;
};

/**
 * Which of these records may be exported right now, and the contact points behind the chosen
 * fields. A record is left out if it is no longer published, if the person is suppressed, or if
 * any of its exported contact values is suppressed (an identifier removal means "not this person").
 */
async function evaluate(
  deps: ExportDeps,
  refs: string[],
  fields: RevealField[],
): Promise<Evaluation> {
  const own = await owners(deps, refs);
  const avail = [...own.values()].filter((o) => o.available);
  const subjects = new Map(
    avail.filter((o) => hasSubject(o.subject)).map((o) => [o.ref, o.subject]),
  );
  const ownerBlocked = subjects.size
    ? await checkSubjects(deps.privacy, subjects)
    : new Map();
  const restricted = new Map<string, Set<string>>();
  let keep = avail.filter((o) => {
    const b = ownerBlocked.get(o.ref);
    if (b instanceof Set) restricted.set(o.ref, b);
    return b !== "all";
  });
  const ts = fields.length
    ? await targets(deps, new Map(keep.map((o) => [o.ref, o])), fields)
    : [];
  const privacy = port(deps, ts);
  const cps = [...new Map(ts.map((t) => [t.cpId, cpRef(t)])).values()];
  const cpBlocked = cps.length
    ? await privacy.check(cps)
    : new Map<string, "all" | Set<string>>();
  const gone = new Set(
    ts
      .filter((t) => cpBlocked.get(refKey(cpRef(t))) === "all")
      .map((t) => t.ref),
  );
  keep = keep.filter((o) => !gone.has(o.ref));
  const usable = ts.filter(
    (t) => !gone.has(t.ref) && !restricted.get(t.ref)?.has(t.field),
  );
  const items = [
    ...new Map(
      usable.map((t) => [
        t.cpId,
        {
          product: "identity" as const,
          recordType: "cp",
          recordId: t.cpId,
          fields: [t.kind],
        },
      ]),
    ).values(),
  ];
  return {
    keep,
    real: keep.some((o) => o.real),
    targets: usable,
    items,
    privacy,
    restricted,
  };
}

/** Name order (predictable), ties broken by a per-export seed (C-56 §9.5): no fake records. */
async function ordered(
  deps: ExportDeps,
  kind: ExportKind,
  refs: string[],
  seed: number,
): Promise<string[]> {
  const ids = refs.map((r) => r.slice(4));
  const sql =
    kind === "people"
      ? "SELECT id, full_name AS name FROM contacts WHERE id IN (SELECT value FROM json_each(?))"
      : "SELECT id, name FROM companies WHERE id IN (SELECT value FROM json_each(?))";
  const { results } = await deps.b2b
    .prepare(sql)
    .bind(j(ids))
    .all<{ id: string; name: string }>();
  const tie = (id: string) => {
    let h = 0x811c9dc5 ^ seed;
    for (let i = 0; i < id.length; i++)
      h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
    return h >>> 0;
  };
  return results
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
        tie(a.id) - tie(b.id),
    )
    .map((r) => r.id);
}

async function freeQuote(
  core: Db,
  ws: string,
  records: number,
): Promise<Quote> {
  const acct = await core
    .prepare(
      "SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)",
    )
    .bind(ws, new Date().toISOString())
    .first<{ n: number }>();
  const balance = acct?.n ?? 0;
  return {
    records,
    recordsAlreadyUnlocked: 0,
    fieldsAlreadyUnlocked: 0,
    newFields: 0,
    unavailable: 0,
    restrictedFields: 0,
    lines: [],
    total: 0,
    balance,
    balanceAfter: balance,
    enough: true,
    token: "free",
  };
}

type Prepared = {
  sel: Selection;
  requested: number;
  ev: Evaluation;
  maxFields: number;
};

async function prepare(
  deps: ExportDeps,
  actor: Actor,
  ws: string,
  raw: unknown,
): Promise<Prepared | CreditFail> {
  const a = await authorize(deps.core, actor, ws, "exports.create");
  if (!a.ok)
    return creditFail(
      a.status === 404 ? "not_found" : "forbidden",
      a.error,
      a.status,
    );
  // Security policy (C-81): the workspace may limit exports to owners and admins.
  if (!actionAllowed(await getPolicy(deps.core, ws), a.context.role, "export")) return creditFail("forbidden", policyMessage("export"), 403);
  // Restricted workspaces (core/0032) can't export at all.
  const restricted = await restrictionBlock(deps.core, ws, "export");
  if (restricted) return creditFail("workspace_restricted", restricted, 403);
  const settings = await getAccess(deps.core);
  const g = gate("exports", settings, deps.appEnv);
  if (!g.ok) return creditFail("action_disabled", g.message, 403);
  const sel = parse(raw);
  if ("ok" in sel) return sel;
  const refs = await resolve(
    deps.core,
    actor,
    ws,
    sel,
    settings.maxExportRecords,
  );
  if (!Array.isArray(refs)) return refs;
  const ev = await evaluate(deps, refs, sel.fields);
  // C-49 / L3: real records are never exported before the legal review.
  if (!REAL_DATA_PROCESSING_APPROVED && ev.real)
    return creditFail(
      "action_disabled",
      "Records from real data can't be exported until the legal review is complete.",
      403,
    );
  if (!ev.keep.length)
    return creditFail("invalid", "None of these records can be exported.");
  return {
    sel,
    requested: refs.length,
    ev,
    maxFields: settings.maxExportRecords * EXPORT_FIELDS.length,
  };
}

export type ExportPreview = {
  kind: ExportKind;
  fields: RevealField[];
  requested: number;
  included: number;
  excluded: number;
  quote: Quote;
};

/** What an export would contain and cost, before anything is charged. */
export async function previewExport(
  deps: ExportDeps,
  actor: Actor,
  ws: string,
  raw: unknown,
): Promise<{ ok: true; preview: ExportPreview } | CreditFail> {
  const p = await prepare(deps, actor, ws, raw);
  if ("ok" in p) return p;
  const q = p.ev.items.length
    ? await quoteUnlock(deps.core, ws, p.ev.items, p.ev.privacy, {
        maxFields: p.maxFields,
      })
    : {
        ok: true as const,
        quote: await freeQuote(deps.core, ws, p.ev.keep.length),
      };
  if (!q.ok) return q;
  return {
    ok: true,
    preview: {
      kind: p.sel.kind,
      fields: p.sel.fields,
      requested: p.requested,
      included: p.ev.keep.length,
      excluded: p.requested - p.ev.keep.length,
      quote: q.quote,
    },
  };
}

export type ExportSummary = {
  id: string;
  kind: ExportKind;
  fields: RevealField[];
  records: number;
  excluded: number;
  credits: number;
  status: "confirmed" | "downloaded" | "expired";
  createdAt: string;
  validUntil: string;
  downloads: number;
  lastOutcome: string | null;
};
type ExportRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  kind: ExportKind;
  fields: string;
  records_requested: number;
  records_included: number;
  records_excluded: number;
  record_ids: string | null;
  credits_charged: number;
  status: ExportSummary["status"];
  created_at: string;
  valid_until: string;
};

const summary = (
  r: ExportRow & { downloads?: number; last_outcome?: string | null },
): ExportSummary => ({
  id: r.id,
  kind: r.kind,
  fields: JSON.parse(r.fields) as RevealField[],
  records: r.records_included,
  excluded: r.records_excluded,
  credits: r.credits_charged,
  status: r.status,
  createdAt: r.created_at,
  validUntil: r.valid_until,
  downloads: r.downloads ?? 0,
  lastOutcome: r.last_outcome ?? null,
});

const KEY = /^[A-Za-z0-9_-]{16,80}$/;

/**
 * Confirms a previewed export. Charges at most what was previewed (quote token), once per key;
 * the charge, the permanent unlocks and the export row commit together or not at all.
 */
export async function confirmExport(
  deps: ExportDeps,
  actor: Actor,
  ws: string,
  raw: unknown,
  token: unknown,
  idempotencyKey: unknown,
): Promise<
  { ok: true; export: ExportSummary } | (CreditFail & { quote?: Quote })
> {
  if (typeof idempotencyKey !== "string" || !KEY.test(idempotencyKey))
    return creditFail("invalid", "Invalid request.");
  const a = await authorize(deps.core, actor, ws, "exports.create");
  if (!a.ok)
    return creditFail(
      a.status === 404 ? "not_found" : "forbidden",
      a.error,
      a.status,
    );
  // Security policy (C-81): the workspace may limit exports to owners and admins.
  if (!actionAllowed(await getPolicy(deps.core, ws), a.context.role, "export")) return creditFail("forbidden", policyMessage("export"), 403);
  // Restricted workspaces (core/0032) can't export at all.
  const restricted = await restrictionBlock(deps.core, ws, "export");
  if (restricted) return creditFail("workspace_restricted", restricted, 403);
  const byKey = () =>
    deps.core
      .prepare(
        "SELECT * FROM exports WHERE workspace_id = ? AND idempotency_key = ?",
      )
      .bind(ws, idempotencyKey)
      .first<ExportRow>();
  const existing = await byKey();
  if (existing)
    return existing.user_id === actor.userId
      ? { ok: true, export: summary(existing) }
      : creditFail("invalid", "Invalid request.");

  const settings = await getAccess(deps.core);
  const now = clock(deps);
  const since = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const counts = await deps.core
    .prepare(
      "SELECT SUM(user_id = ? AND created_at > ?) AS minute, SUM(user_id = ? AND created_at > ?) AS user_day, COUNT(*) AS ws_day FROM exports WHERE workspace_id = ? AND created_at > ?",
    )
    .bind(
      actor.userId,
      since(60_000),
      actor.userId,
      since(86_400_000),
      ws,
      since(86_400_000),
    )
    .first<{
      minute: number | null;
      user_day: number | null;
      ws_day: number;
    }>();
  if ((counts?.minute ?? 0) >= settings.exportRequestsPerMinute)
    return creditFail(
      "rate_limited",
      "Too many exports in a minute. Wait a moment and try again.",
      429,
    );
  if ((counts?.user_day ?? 0) >= settings.exportsPerUserPerDay)
    return creditFail(
      "rate_limited",
      "You've reached today's export limit.",
      429,
    );
  if ((counts?.ws_day ?? 0) >= settings.exportsPerWorkspacePerDay)
    return creditFail(
      "rate_limited",
      "This workspace has reached today's export limit.",
      429,
    );

  const p = await prepare(deps, actor, ws, raw);
  if ("ok" in p) return p;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const ids = await ordered(
    deps,
    p.sel.kind,
    p.ev.keep.map((o) => o.ref),
    seed,
  );
  const id = `exp_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const validUntil = new Date(
    now.getTime() + settings.redownloadDays * 86_400_000,
  ).toISOString();
  const insert = (credits: number, entryId: string | null) =>
    deps.core
      .prepare(
        `INSERT INTO exports (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, records_excluded, record_ids, order_seed, credits_charged, ledger_entry_id, status, created_at, valid_until)
         VALUES (?, ?, ?, ?, 'csv', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?) ON CONFLICT (workspace_id, idempotency_key) DO NOTHING`,
      )
      .bind(
        id,
        ws,
        actor.userId,
        idempotencyKey,
        p.sel.kind,
        p.sel.listId ? `list:${p.sel.listId}` : "selection",
        j(p.sel.fields),
        p.requested,
        ids.length,
        p.requested - ids.length,
        j(ids),
        seed,
        credits,
        entryId,
        now.toISOString(),
        validUntil,
      );

  if (p.ev.items.length) {
    const r = await confirmUnlock(
      deps.core,
      { type: "customer", id: actor.userId },
      ws,
      p.ev.items,
      token,
      `export:${idempotencyKey}`,
      p.ev.privacy,
      {
        maxFields: p.maxFields,
        extra: (entryIds, credits) => [insert(credits, entryIds[0] ?? null)],
      },
    );
    if (!r.ok) return r;
    // Nothing new to charge (all unlocked already, or a colleague just unlocked them): no charge
    // batch ran, so the row is written here. If the charge batch wrote it, this does nothing.
    await insert(r.charged, r.entryIds[0] ?? null).run();
  } else {
    if (token !== "free")
      return {
        ...creditFail(
          "quote_changed",
          "The cost changed since you reviewed it. Check it again before confirming.",
          409,
        ),
        quote: await freeQuote(deps.core, ws, ids.length),
      };
    await insert(0, null).run();
  }
  const row = await byKey();
  if (!row)
    return creditFail(
      "conflict",
      "The export couldn't be saved. Try again.",
      409,
    );
  return { ok: true, export: summary(row) };
}

/** This person's exports in this workspace, newest first (no record identifiers). */
export async function listExports(
  core: Db,
  actor: Actor,
  ws: string,
): Promise<{ ok: true; exports: ExportSummary[] } | CreditFail> {
  const a = await authorize(core, actor, ws, "exports.create");
  if (!a.ok)
    return creditFail(
      a.status === 404 ? "not_found" : "forbidden",
      a.error,
      a.status,
    );
  // Security policy (C-81): the workspace may limit exports to owners and admins.
  if (!actionAllowed(await getPolicy(core, ws), a.context.role, "export")) return creditFail("forbidden", policyMessage("export"), 403);
  const { results } = await core
    .prepare(
      `SELECT e.*, (SELECT COUNT(*) FROM export_downloads d WHERE d.export_id = e.id) AS downloads,
              (SELECT outcome FROM export_downloads d WHERE d.export_id = e.id ORDER BY started_at DESC LIMIT 1) AS last_outcome
       FROM exports e WHERE e.workspace_id = ? AND e.user_id = ? ORDER BY e.created_at DESC LIMIT 50`,
    )
    .bind(ws, actor.userId)
    .all<ExportRow & { downloads: number; last_outcome: string | null }>();
  return { ok: true, exports: results.map(summary) };
}

/**
 * Takes a concurrency slot for a download, atomically: the insert happens only while the user and
 * the workspace are under their limits (D1 runs writes one at a time, so two requests can't both
 * see a free slot). Returns the download id, or null when the limits are reached.
 */
export async function acquireLease(
  core: Db,
  a: {
    exportId: string;
    workspaceId: string;
    userId: string;
    now: Date;
    perUser: number;
    perWorkspace: number;
  },
): Promise<string | null> {
  const id = `dl_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const at = a.now.toISOString();
  const row = await core
    .prepare(
      `INSERT INTO export_downloads (id, export_id, workspace_id, user_id, started_at, lease_until)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM export_downloads WHERE user_id = ? AND outcome = 'streaming' AND lease_until > ?) < ?
         AND (SELECT COUNT(*) FROM export_downloads WHERE workspace_id = ? AND outcome = 'streaming' AND lease_until > ?) < ?
       RETURNING id`,
    )
    .bind(
      id,
      a.exportId,
      a.workspaceId,
      a.userId,
      at,
      new Date(a.now.getTime() + LEASE_MS).toISOString(),
      a.userId,
      at,
      a.perUser,
      a.workspaceId,
      at,
      a.perWorkspace,
    )
    .first<{ id: string }>();
  return row?.id ?? null;
}

/** One batch of CSV lines, in the export's order; records unavailable now are left out and counted. */
async function batchLines(
  deps: ExportDeps,
  ws: string,
  kind: ExportKind,
  ids: string[],
  fields: RevealField[],
  emirates: Map<string, string>,
): Promise<{ text: string; written: number; left: number }> {
  const ev = await evaluate(
    deps,
    ids.map((i) => `b2b:${i}`),
    fields,
  );
  const keep = new Set(
    ev.keep
      .filter((o) => !o.real || REAL_DATA_PROCESSING_APPROVED)
      .map((o) => o.ref.slice(4)),
  );
  if (!keep.size) return { text: "", written: 0, left: ids.length };
  const cps: RecordRef[] = [
    ...new Map(ev.targets.map((t) => [t.cpId, cpRef(t)])).values(),
  ];
  const entitled = cps.length
    ? await entitledFields(deps.core, ws, cps, ev.privacy)
    : new Set<string>();
  const value = new Map<string, string>();
  for (const t of ev.targets)
    if (entitled.has(`${refKey(cpRef(t))}|${t.kind}`))
      value.set(`${t.ref.slice(4)}|${t.field}`, t.value);
  const sql =
    kind === "people"
      ? `SELECT c.id, c.full_name, c.first_name, c.last_name, c.title, c.seniority, c.function, c.city, c.emirate, c.country, co.name AS company, co.domain AS company_domain
         FROM contacts c LEFT JOIN companies co ON co.id = c.company_id AND co.publish_status = 'published' WHERE c.id IN (SELECT value FROM json_each(?))`
      : "SELECT id, name, domain, website, industry, employees, size_band, founded_year, hq_city, hq_emirate, hq_country FROM companies WHERE id IN (SELECT value FROM json_each(?))";
  const { results } = await deps.b2b
    .prepare(sql)
    .bind(j([...keep]))
    .all<Record<string, string | number | null>>();
  const byId = new Map(results.map((r) => [r.id as string, r]));
  let text = "";
  let written = 0;
  for (const id of ids) {
    const r = byId.get(id);
    if (!r || !keep.has(id)) continue;
    const base =
      kind === "people"
        ? [
            id,
            r.full_name,
            r.first_name,
            r.last_name,
            r.title,
            label(SENIORITY, r.seniority as string | null),
            label(FUNCTIONS, r.function as string | null),
            r.company,
            r.company_domain,
            r.city,
            emirates.get(r.emirate as string) ?? r.emirate,
            r.country,
          ]
        : [
            id,
            r.name,
            r.domain,
            r.website,
            r.industry,
            r.employees,
            r.size_band,
            r.founded_year,
            r.hq_city,
            emirates.get(r.hq_emirate as string) ?? r.hq_emirate,
            r.hq_country,
          ];
    text += csvLine([
      ...base,
      ...fields.map((f) => value.get(`${id}|${f}`) ?? ""),
    ]);
    written++;
  }
  return { text, written, left: ids.length - written };
}

export type DownloadStart = {
  ok: true;
  stream: ReadableStream<Uint8Array>;
  filename: string;
  downloadId: string;
};

/**
 * Starts streaming an export: same records, same fields, suppression re-applied per batch, free.
 * Refuses (without revealing whether the export exists) anyone but its creator in its workspace.
 */
export async function startDownload(
  deps: ExportDeps,
  actor: Actor,
  exportId: string,
): Promise<DownloadStart | CreditFail> {
  if (!/^exp_[a-f0-9]{24}$/.test(exportId))
    return creditFail("not_found", "Export not found.", 404);
  const row = await deps.core
    .prepare("SELECT * FROM exports WHERE id = ?")
    .bind(exportId)
    .first<ExportRow>();
  if (!row || row.user_id !== actor.userId)
    return creditFail("not_found", "Export not found.", 404);
  const a = await authorize(
    deps.core,
    actor,
    row.workspace_id,
    "exports.create",
  );
  if (!a.ok) return creditFail("not_found", "Export not found.", 404);
  // Security policy (C-81): the workspace may limit exports to owners and admins.
  if (!actionAllowed(await getPolicy(deps.core, row.workspace_id), a.context.role, "export")) return creditFail("forbidden", policyMessage("export"), 403);
  // Restricted workspaces (core/0032) can't download either, not even a free re-download.
  const restricted = await restrictionBlock(deps.core, row.workspace_id, "export");
  if (restricted) return creditFail("workspace_restricted", restricted, 403);
  const settings = await getAccess(deps.core);
  const g = gate("exports", settings, deps.appEnv);
  if (!g.ok) return creditFail("action_disabled", g.message, 403);
  const now = clock(deps);
  if (
    row.status === "expired" ||
    !row.record_ids ||
    now.toISOString() >= row.valid_until
  )
    return creditFail(
      "expired",
      "This export's download window has ended. Make a new export: fields you've already unlocked are free.",
      410,
    );
  const downloadId = await acquireLease(deps.core, {
    exportId,
    workspaceId: row.workspace_id,
    userId: actor.userId,
    now,
    perUser: settings.concurrentDownloadsPerUser,
    perWorkspace: settings.concurrentDownloadsPerWorkspace,
  });
  if (!downloadId)
    return creditFail(
      "rate_limited",
      "Another download is still running. Wait for it to finish, then try again.",
      429,
    );

  const ids = JSON.parse(row.record_ids) as string[];
  // Emirate names come from the core reference table (never hardcoded).
  const { results: em } = await deps.core
    .prepare("SELECT code, name_en FROM emirates")
    .all<{ code: string; name_en: string }>();
  const emirates = new Map(em.map((e) => [e.code, e.name_en]));
  const fields = (JSON.parse(row.fields) as RevealField[]).filter((f) =>
    EXPORT_FIELDS.includes(f),
  );
  const header = [
    ...HEADERS[row.kind],
    ...fields.map((f) => FIELD_HEADER[row.kind][f]),
  ];
  const enc = new TextEncoder();
  const core = deps.core;
  let next = 0;
  let started = false;
  let written = 0;
  let left = 0;
  let ended = false;
  const end = async (outcome: "completed" | "interrupted" | "failed") => {
    if (ended) return;
    ended = true;
    const at = clock(deps).toISOString();
    const stmts = [
      core
        .prepare(
          "UPDATE export_downloads SET outcome = ?, ended_at = ?, rows_written = ?, rows_suppressed = ? WHERE id = ? AND outcome = 'streaming'",
        )
        .bind(outcome, at, written, left, downloadId),
    ];
    if (outcome === "completed")
      stmts.push(
        core
          .prepare(
            "UPDATE exports SET status = 'downloaded' WHERE id = ? AND status = 'confirmed'",
          )
          .bind(exportId),
      );
    await core.batch(stmts);
  };
  const stream = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        try {
          if (!started) {
            started = true;
            controller.enqueue(enc.encode(UTF8_BOM + csvLine(header)));
            return;
          }
          // Batches with nothing left to write (all suppressed) are skipped, so every pull yields data or ends.
          while (next < ids.length) {
            // The switch is honoured mid-download too.
            if (!gate("exports", await getAccess(core), deps.appEnv).ok)
              throw new Error("exports switched off");
            const batch = ids.slice(next, next + EXPORT_BATCH);
            next += batch.length;
            const b = await batchLines(
              deps,
              row.workspace_id,
              row.kind,
              batch,
              fields,
              emirates,
            );
            written += b.written;
            left += b.left;
            await core
              .prepare(
                "UPDATE export_downloads SET rows_written = ?, rows_suppressed = ?, lease_until = ? WHERE id = ? AND outcome = 'streaming'",
              )
              .bind(
                written,
                left,
                new Date(clock(deps).getTime() + LEASE_MS).toISOString(),
                downloadId,
              )
              .run();
            if (b.text) {
              controller.enqueue(enc.encode(b.text));
              return;
            }
          }
          await end("completed");
          controller.close();
        } catch {
          // Generic: no values or internals in errors or logs.
          await end("failed").catch(() => undefined);
          controller.error(
            new Error("The export stopped. Download it again; it's free."),
          );
        }
      },
      async cancel() {
        await end("interrupted").catch(() => undefined);
      },
    },
    { highWaterMark: 0 },
  );
  const date = row.created_at.slice(0, 10);
  return {
    ok: true,
    stream,
    filename: `uaegtm-${row.kind}-${date}-${row.id.slice(4, 12)}.csv`,
    downloadId,
  };
}

export { expireExports } from "./export-expiry";
