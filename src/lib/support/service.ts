// Support requests (founder, 2026-12-20; migration core/0035).
//
// Every customer call re-checks membership on the server: a workspace id or ticket id from the browser
// is only a hint. The requester sees their own requests; owners and admins (support.view_all) see all
// of the workspace's. Members of a suspended workspace can still ask for help; deleted workspaces and
// removed members can't. Admin-only notes (internal = 1) never leave the admin side.
//
// Files: images (PNG, JPEG, WebP) and PDFs, sniffed from their bytes (never the browser's type), stored
// in PRIVATE R2 before the rows that point to them; if the rows can't be written the files are removed.
// Logs and audit rows carry ids only, never message text or file contents.

import { nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { auditStatement } from "@/lib/audit/log";
import { can } from "@/lib/workspaces/authz";
import { fail, type Actor, type Fail } from "@/lib/workspaces/model";
import { getMembership } from "@/lib/workspaces/service";
import { SUPPORT_CATEGORIES, SUPPORT_LIMITS, SUPPORT_PRIORITIES, SUPPORT_STATUSES, type SupportCategory, type SupportPriority, type SupportStatus } from "./model";

export type FilePort = { put(key: string, bytes: Uint8Array, mime: string): Promise<void>; remove(key: string): Promise<void> };
export type Notice = { to: "support" | { userId: string }; subject: string; heading: string; lines: string[]; path: string };
export type Notifier = (n: Notice) => Promise<void>;
export type UploadFile = { name: string; bytes: Uint8Array };

export type Ticket = {
  id: string;
  number: number;
  workspace_id: string;
  requester_id: string;
  subject: string;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportStatus;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  last_customer_at: string | null;
  last_admin_at: string | null;
  resolved_at: string | null;
};
export type TicketListRow = Ticket & { requester_name: string | null; requester_email: string | null; workspace_name: string; messages: number };
export type Attachment = { id: string; message_id: string; file_name: string; mime: string; bytes: number };
export type Message = { id: string; author_type: "customer" | "admin"; author_id: string; author_name: string | null; body: string; internal: number; created_at: string; attachments: Attachment[] };

type Ok<T> = { ok: true } & T;
const hex = () => crypto.randomUUID().replace(/-/g, "").slice(0, 24);

// ---------- input ----------

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");
function validBody(v: unknown): string | Fail {
  const b = clean(v);
  if (!b) return fail(400, "Write a message.");
  if (b.length > SUPPORT_LIMITS.bodyMax) return fail(400, `Keep the message under ${SUPPORT_LIMITS.bodyMax.toLocaleString("en-US")} characters.`);
  return b;
}

/** Image or PDF from its first bytes; null for anything else. */
export function sniffAttachment(bytes: Uint8Array): { ext: string; mime: string } | null {
  const b = (i: number) => bytes[i];
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length >= 8 && b(0) === 0x89 && ascii(1, 4) === "PNG" && b(4) === 0x0d && b(5) === 0x0a && b(6) === 0x1a && b(7) === 0x0a) return { ext: "png", mime: "image/png" };
  if (bytes.length >= 3 && b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (bytes.length >= 5 && ascii(0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  return null;
}

/** A safe display name: no paths, no control characters, at most 120 characters. */
export function safeFileName(name: string, ext: string): string {
  const base = (name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f"<>]/g, "").trim();
  const n = base || `attachment.${ext}`;
  return n.length > 120 ? `${n.slice(0, 120 - ext.length - 1)}.${ext}` : n;
}

type Prepared = { id: string; key: string; name: string; mime: string; bytes: Uint8Array };
function prepareFiles(ticketId: string, files: UploadFile[]): Prepared[] | Fail {
  if (files.length > SUPPORT_LIMITS.filesPerMessage) return fail(400, `Attach at most ${SUPPORT_LIMITS.filesPerMessage} files.`);
  const out: Prepared[] = [];
  for (const f of files) {
    if (!f.bytes.length) return fail(400, `"${safeFileName(f.name, "file")}" is empty.`);
    if (f.bytes.length > SUPPORT_LIMITS.fileBytes) return fail(400, `"${safeFileName(f.name, "file")}" is over 10 MB.`);
    const t = sniffAttachment(f.bytes);
    if (!t) return fail(400, `"${safeFileName(f.name, "file")}" isn't a PNG, JPEG, WebP or PDF file.`);
    const id = `tka_${hex()}`;
    out.push({ id, key: `support/${ticketId}/${id}.${t.ext}`, name: safeFileName(f.name, t.ext), mime: t.mime, bytes: f.bytes });
  }
  return out;
}

/** Stores the files, then runs the statements; removes the files again if the rows can't be written. */
async function storeThenWrite(core: Db, files: FilePort | undefined, prepared: Prepared[], statements: DbStatement[]) {
  if (prepared.length && !files) throw new Error("support files unavailable");
  const stored: string[] = [];
  try {
    for (const p of prepared) {
      await files!.put(p.key, p.bytes, p.mime);
      stored.push(p.key);
    }
    return await core.batch(statements);
  } catch (e) {
    await Promise.all(stored.map((k) => files!.remove(k).catch(() => undefined)));
    throw e;
  }
}

const attachmentStatements = (core: Db, ticketId: string, messageId: string, prepared: Prepared[], at: string) =>
  prepared.map((p) =>
    core.prepare("INSERT INTO support_attachments (id, ticket_id, message_id, r2_key, file_name, mime, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(p.id, ticketId, messageId, p.key, p.name, p.mime, p.bytes.length, at),
  );

async function notifySafely(notify: Notifier | undefined, n: Notice) {
  if (!notify) return;
  try {
    await notify(n);
  } catch {
    console.error("support notification failed", { path: n.path });
  }
}

// ---------- customer access ----------

type Access = { ok: true; ticket: Ticket; seeAll: boolean };
/** The ticket, if this person may see it: their own, or any of the workspace's with support.view_all. */
async function customerTicket(core: Db, actor: Actor, ticketId: unknown): Promise<Access | Fail> {
  if (typeof ticketId !== "string" || !/^tkt_[a-f0-9]{24}$/.test(ticketId)) return fail(404, "Support request not found.");
  const t = await core.prepare("SELECT * FROM support_tickets WHERE id = ?").bind(ticketId).first<Ticket>();
  if (!t) return fail(404, "Support request not found.");
  const m = await getMembership(core, actor.userId, t.workspace_id);
  if (!m) return fail(404, "Support request not found.");
  const seeAll = can(m.role, "support.view_all");
  if (!seeAll && t.requester_id !== actor.userId) return fail(404, "Support request not found.");
  return { ok: true, ticket: t, seeAll };
}

export async function listCustomerTickets(core: Db, actor: Actor, workspaceId: string): Promise<Ok<{ tickets: TicketListRow[]; seeAll: boolean }> | Fail> {
  const m = await getMembership(core, actor.userId, workspaceId);
  if (!m) return fail(404, "Workspace not found.");
  const seeAll = can(m.role, "support.view_all");
  const { results } = await core
    .prepare(
      `SELECT t.*, u.name AS requester_name, u.email AS requester_email, w.name AS workspace_name,
        (SELECT COUNT(*) FROM support_messages x WHERE x.ticket_id = t.id AND x.internal = 0) AS messages
       FROM support_tickets t JOIN workspaces w ON w.id = t.workspace_id LEFT JOIN "user" u ON u.id = t.requester_id
       WHERE t.workspace_id = ? AND (? = 1 OR t.requester_id = ?) ORDER BY t.updated_at DESC LIMIT 200`,
    )
    .bind(workspaceId, seeAll ? 1 : 0, actor.userId)
    .all<TicketListRow>();
  return { ok: true, tickets: results, seeAll };
}

async function messagesOf(core: Db, ticketId: string, includeInternal: boolean): Promise<Message[]> {
  const [msgs, atts] = await core.batch([
    core
      .prepare(`SELECT m.id, m.author_type, m.author_id, CASE WHEN m.author_type = 'customer' THEN u.name ELSE NULL END AS author_name, m.body, m.internal, m.created_at FROM support_messages m LEFT JOIN "user" u ON u.id = m.author_id WHERE m.ticket_id = ? AND (? = 1 OR m.internal = 0) ORDER BY m.created_at, m.rowid`)
      .bind(ticketId, includeInternal ? 1 : 0),
    core.prepare("SELECT a.id, a.message_id, a.file_name, a.mime, a.bytes FROM support_attachments a JOIN support_messages m ON m.id = a.message_id WHERE a.ticket_id = ? AND (? = 1 OR m.internal = 0) ORDER BY a.created_at, a.rowid").bind(ticketId, includeInternal ? 1 : 0),
  ]);
  const by = new Map<string, Attachment[]>();
  for (const a of (atts.results ?? []) as Attachment[]) by.set(a.message_id, [...(by.get(a.message_id) ?? []), a]);
  return ((msgs.results ?? []) as Omit<Message, "attachments">[]).map((m) => ({ ...m, attachments: by.get(m.id) ?? [] }));
}

export async function getCustomerTicket(core: Db, actor: Actor, ticketId: unknown): Promise<Ok<{ ticket: Ticket & { requester_name: string | null }; messages: Message[] }> | Fail> {
  const a = await customerTicket(core, actor, ticketId);
  if (!a.ok) return a;
  const who = await core.prepare(`SELECT name FROM "user" WHERE id = ?`).bind(a.ticket.requester_id).first<{ name: string | null }>();
  return { ok: true, ticket: { ...a.ticket, requester_name: who?.name ?? null }, messages: await messagesOf(core, a.ticket.id, false) };
}

export type SupportDeps = { core: Db; files?: FilePort; notify?: Notifier };

export async function createTicket(d: SupportDeps, actor: Actor, input: { workspaceId: unknown; subject: unknown; category: unknown; body: unknown }, files: UploadFile[] = []): Promise<Ok<{ id: string; number: number }> | Fail> {
  const { core } = d;
  if (typeof input.workspaceId !== "string") return fail(404, "Workspace not found.");
  const m = await getMembership(core, actor.userId, input.workspaceId);
  if (!m) return fail(404, "Workspace not found.");
  const subject = clean(input.subject).replace(/\s+/g, " ");
  if (subject.length < SUPPORT_LIMITS.subjectMin || subject.length > SUPPORT_LIMITS.subjectMax) return fail(400, `Give the request a subject (${SUPPORT_LIMITS.subjectMin}–${SUPPORT_LIMITS.subjectMax} characters).`);
  if (!SUPPORT_CATEGORIES.some((c) => c.id === input.category)) return fail(400, "Choose what the request is about.");
  const body = validBody(input.body);
  if (typeof body !== "string") return body;
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const recent = await core.prepare("SELECT COUNT(*) AS n FROM support_tickets WHERE requester_id = ? AND created_at > ?").bind(actor.userId, since).first<{ n: number }>();
  if ((recent?.n ?? 0) >= SUPPORT_LIMITS.newPerDay) return fail(429, "You've opened many requests today. Add to an existing request, or try again tomorrow.");

  const id = `tkt_${hex()}`;
  const messageId = `tkm_${hex()}`;
  const prepared = prepareFiles(id, files);
  if (!Array.isArray(prepared)) return prepared;
  const at = nowIso();
  await storeThenWrite(core, d.files, prepared, [
    core
      .prepare(
        `INSERT INTO support_tickets (id, number, workspace_id, requester_id, subject, category, status, created_at, updated_at, last_customer_at)
         SELECT ?, COALESCE(MAX(number), 1000) + 1, ?, ?, ?, ?, 'open', ?, ?, ? FROM support_tickets`,
      )
      .bind(id, input.workspaceId, actor.userId, subject, input.category, at, at, at),
    core.prepare("INSERT INTO support_messages (id, ticket_id, author_type, author_id, body, internal, created_at) VALUES (?, ?, 'customer', ?, ?, 0, ?)").bind(messageId, id, actor.userId, body, at),
    ...attachmentStatements(core, id, messageId, prepared, at),
  ]);
  const t = (await core.prepare("SELECT number FROM support_tickets WHERE id = ?").bind(id).first<{ number: number }>())!;
  await notifySafely(d.notify, { to: "support", subject: `New support request #${t.number}`, heading: `New support request #${t.number}`, lines: [`${m.workspace.name} opened a support request: "${subject}".`, "Open it in Admin → Support to reply."], path: `/admin/support/${id}` });
  return { ok: true, id, number: t.number };
}

export async function customerReply(d: SupportDeps, actor: Actor, ticketId: unknown, bodyIn: unknown, files: UploadFile[] = []): Promise<Ok<{ id: string }> | Fail> {
  const { core } = d;
  const a = await customerTicket(core, actor, ticketId);
  if (!a.ok) return a;
  const body = validBody(bodyIn);
  if (typeof body !== "string") return body;
  const count = await core.prepare("SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id = ?").bind(a.ticket.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= SUPPORT_LIMITS.messagesPerTicket) return fail(409, "This request has reached its message limit. Open a new request.");
  const prepared = prepareFiles(a.ticket.id, files);
  if (!Array.isArray(prepared)) return prepared;
  const id = `tkm_${hex()}`;
  const at = nowIso();
  // A reply from the customer puts the request back with UAEGTM (and reopens a resolved one).
  await storeThenWrite(core, d.files, prepared, [
    core.prepare("INSERT INTO support_messages (id, ticket_id, author_type, author_id, body, internal, created_at) VALUES (?, ?, 'customer', ?, ?, 0, ?)").bind(id, a.ticket.id, actor.userId, body, at),
    core.prepare("UPDATE support_tickets SET status = 'open', resolved_at = NULL, updated_at = ?, last_customer_at = ? WHERE id = ?").bind(at, at, a.ticket.id),
    ...attachmentStatements(core, a.ticket.id, id, prepared, at),
  ]);
  await notifySafely(d.notify, { to: "support", subject: `New reply on support request #${a.ticket.number}`, heading: `New reply on #${a.ticket.number}`, lines: [`The customer replied to "${a.ticket.subject}".`, "Open it in Admin → Support to reply."], path: `/admin/support/${a.ticket.id}` });
  return { ok: true, id };
}

/** The customer marks their request resolved, or reopens it. */
export async function customerSetStatus(core: Db, actor: Actor, ticketId: unknown, to: unknown): Promise<Ok<object> | Fail> {
  const a = await customerTicket(core, actor, ticketId);
  if (!a.ok) return a;
  if (to !== "resolved" && to !== "open") return fail(400, "Unknown status.");
  const at = nowIso();
  await core.prepare("UPDATE support_tickets SET status = ?, resolved_at = ?, updated_at = ? WHERE id = ?").bind(to, to === "resolved" ? at : null, at, a.ticket.id).run();
  return { ok: true };
}

/** An attachment the person may open (never one on an internal note). */
export async function customerAttachment(core: Db, actor: Actor, attachmentId: string): Promise<{ r2_key: string; mime: string; file_name: string } | null> {
  if (!/^tka_[a-f0-9]{24}$/.test(attachmentId)) return null;
  const r = await core
    .prepare("SELECT a.r2_key, a.mime, a.file_name, a.ticket_id FROM support_attachments a JOIN support_messages m ON m.id = a.message_id WHERE a.id = ? AND m.internal = 0")
    .bind(attachmentId)
    .first<{ r2_key: string; mime: string; file_name: string; ticket_id: string }>();
  if (!r) return null;
  const a = await customerTicket(core, actor, r.ticket_id);
  return a.ok ? r : null;
}

// ---------- admin ----------

export type AdminFilter = { status?: SupportStatus | "active"; q?: string; priority?: SupportPriority; category?: SupportCategory; page: number };
export const ADMIN_PAGE = 50;

export function cleanAdminFilter(sp: Record<string, string | undefined>): AdminFilter {
  const status = sp.status === "all" ? undefined : SUPPORT_STATUSES.includes(sp.status as SupportStatus) ? (sp.status as SupportStatus) : "active";
  const q = (sp.q ?? "").trim().slice(0, 100) || undefined;
  const priority = SUPPORT_PRIORITIES.includes(sp.priority as SupportPriority) ? (sp.priority as SupportPriority) : undefined;
  const category = SUPPORT_CATEGORIES.some((c) => c.id === sp.category) ? (sp.category as SupportCategory) : undefined;
  const page = Math.min(1000, Math.max(1, Math.floor(Number(sp.page) || 1)));
  return { status, q, priority, category, page };
}

export async function adminListTickets(core: Db, f: AdminFilter): Promise<{ rows: TicketListRow[]; hasMore: boolean; counts: Record<SupportStatus, number> }> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (f.status === "active") where.push("t.status <> 'resolved'");
  else if (f.status) {
    where.push("t.status = ?");
    args.push(f.status);
  }
  if (f.priority) {
    where.push("t.priority = ?");
    args.push(f.priority);
  }
  if (f.category) {
    where.push("t.category = ?");
    args.push(f.category);
  }
  if (f.q) {
    const n = Number(f.q.replace(/^#/, ""));
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`).toLowerCase()}%`;
    where.push(`(t.number = ? OR lower(t.subject) LIKE ? ESCAPE '\\' OR lower(w.name) LIKE ? ESCAPE '\\' OR lower(COALESCE(u.email, '')) LIKE ? ESCAPE '\\' OR t.workspace_id = ?)`);
    args.push(Number.isInteger(n) ? n : -1, like, like, like, f.q);
  }
  const [rows, counts] = await core.batch([
    core
      .prepare(
        `SELECT t.*, u.name AS requester_name, u.email AS requester_email, w.name AS workspace_name,
          (SELECT COUNT(*) FROM support_messages x WHERE x.ticket_id = t.id) AS messages
         FROM support_tickets t JOIN workspaces w ON w.id = t.workspace_id LEFT JOIN "user" u ON u.id = t.requester_id
         ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
         ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'waiting_on_customer' THEN 1 ELSE 2 END,
           CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END, t.updated_at DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(...args, ADMIN_PAGE + 1, (f.page - 1) * ADMIN_PAGE),
    core.prepare("SELECT status, COUNT(*) AS n FROM support_tickets GROUP BY status"),
  ]);
  const r = (rows.results ?? []) as TicketListRow[];
  const c = Object.fromEntries(SUPPORT_STATUSES.map((s) => [s, 0])) as Record<SupportStatus, number>;
  for (const x of (counts.results ?? []) as { status: SupportStatus; n: number }[]) c[x.status] = x.n;
  return { rows: r.slice(0, ADMIN_PAGE), hasMore: r.length > ADMIN_PAGE, counts: c };
}

export async function adminGetTicket(core: Db, id: string): Promise<{ ticket: TicketListRow; messages: Message[] } | null> {
  if (!/^tkt_[a-f0-9]{24}$/.test(id)) return null;
  const t = await core
    .prepare(`SELECT t.*, u.name AS requester_name, u.email AS requester_email, w.name AS workspace_name, 0 AS messages FROM support_tickets t JOIN workspaces w ON w.id = t.workspace_id LEFT JOIN "user" u ON u.id = t.requester_id WHERE t.id = ?`)
    .bind(id)
    .first<TicketListRow>();
  if (!t) return null;
  return { ticket: t, messages: await messagesOf(core, id, true) };
}

/** An admin reply (shown to the customer) or internal note (never shown), with an optional status change. */
export async function adminReply(
  d: SupportDeps,
  admin: string,
  ticketId: string,
  input: { body: unknown; internal: boolean; status?: unknown },
  files: UploadFile[] = [],
): Promise<Ok<{ id: string }> | Fail> {
  const { core } = d;
  const t = (await adminGetTicket(core, ticketId))?.ticket;
  if (!t) return fail(404, "Support request not found.");
  const body = validBody(input.body);
  if (typeof body !== "string") return body;
  const next: SupportStatus | undefined = input.status === undefined || input.status === "" ? undefined : SUPPORT_STATUSES.includes(input.status as SupportStatus) ? (input.status as SupportStatus) : undefined;
  if (input.status !== undefined && input.status !== "" && !next) return fail(400, "Unknown status.");
  const prepared = prepareFiles(ticketId, files);
  if (!Array.isArray(prepared)) return prepared;
  const id = `tkm_${hex()}`;
  const at = nowIso();
  // A reply defaults to "waiting on customer"; a note leaves the status as it was unless one is chosen.
  const status: SupportStatus = next ?? (input.internal ? t.status : "waiting_on_customer");
  await storeThenWrite(core, d.files, prepared, [
    core.prepare("INSERT INTO support_messages (id, ticket_id, author_type, author_id, body, internal, created_at) VALUES (?, ?, 'admin', ?, ?, ?, ?)").bind(id, ticketId, admin, body, input.internal ? 1 : 0, at),
    core
      .prepare(`UPDATE support_tickets SET status = ?, resolved_at = CASE WHEN ? = 'resolved' THEN COALESCE(resolved_at, ?) ELSE NULL END, updated_at = ?, last_admin_at = CASE WHEN ? = 1 THEN last_admin_at ELSE ? END WHERE id = ?`)
      .bind(status, status, at, at, input.internal ? 1 : 0, at, ticketId),
    ...attachmentStatements(core, ticketId, id, prepared, at),
    auditStatement(core, { actor: admin, action: input.internal ? "support.note_added" : "support.replied", targetType: "support_ticket", targetId: ticketId, detail: { message: id, status, files: prepared.length } }, at),
  ]);
  if (!input.internal)
    await notifySafely(d.notify, {
      to: { userId: t.requester_id },
      subject: `UAEGTM replied to your support request #${t.number}`,
      heading: `We replied to #${t.number}`,
      lines: [`UAEGTM Support replied to your request "${t.subject}".`, "Open it in UAEGTM to read the reply and answer."],
      path: `/app/support/${ticketId}`,
    });
  return { ok: true, id };
}

export async function adminUpdateTicket(core: Db, admin: string, ticketId: string, input: { status?: unknown; priority?: unknown; assignee?: unknown }): Promise<Ok<object> | Fail> {
  const t = await core.prepare("SELECT status, priority, assigned_to FROM support_tickets WHERE id = ?").bind(ticketId).first<{ status: SupportStatus; priority: SupportPriority; assigned_to: string | null }>();
  if (!t) return fail(404, "Support request not found.");
  const status = input.status === undefined ? t.status : (input.status as SupportStatus);
  const priority = input.priority === undefined ? t.priority : (input.priority as SupportPriority);
  if (!SUPPORT_STATUSES.includes(status)) return fail(400, "Unknown status.");
  if (!SUPPORT_PRIORITIES.includes(priority)) return fail(400, "Unknown priority.");
  let assigned = t.assigned_to;
  if (input.assignee === "me") assigned = admin;
  else if (input.assignee === "none") assigned = null;
  else if (input.assignee !== undefined) return fail(400, "Unknown assignee.");
  const changed = [status !== t.status && "status", priority !== t.priority && "priority", assigned !== t.assigned_to && "assignee"].filter(Boolean) as string[];
  if (!changed.length) return { ok: true };
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE support_tickets SET status = ?, priority = ?, assigned_to = ?, resolved_at = CASE WHEN ? = 'resolved' THEN COALESCE(resolved_at, ?) ELSE NULL END, updated_at = ? WHERE id = ?").bind(status, priority, assigned, status, at, at, ticketId),
    auditStatement(core, { actor: admin, action: "support.updated", targetType: "support_ticket", targetId: ticketId, detail: { changed, status, priority } }, at),
  ]);
  return { ok: true };
}

export async function adminAttachment(core: Db, attachmentId: string): Promise<{ r2_key: string; mime: string; file_name: string } | null> {
  if (!/^tka_[a-f0-9]{24}$/.test(attachmentId)) return null;
  return core.prepare("SELECT r2_key, mime, file_name FROM support_attachments WHERE id = ?").bind(attachmentId).first<{ r2_key: string; mime: string; file_name: string }>();
}
