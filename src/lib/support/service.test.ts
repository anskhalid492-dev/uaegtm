// Support requests (core/0035): visibility, internal notes, files, limits, statuses and audit.
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { setWorkspaceStatus } from "@/lib/workspaces/admin";
import { createWorkspace } from "@/lib/workspaces/service";
import { SUPPORT_LIMITS } from "./model";
import {
  adminAttachment,
  adminGetTicket,
  adminListTickets,
  adminReply,
  adminUpdateTicket,
  cleanAdminFilter,
  createTicket,
  customerAttachment,
  customerReply,
  customerSetStatus,
  getCustomerTicket,
  listCustomerTickets,
  safeFileName,
  sniffAttachment,
  type FilePort,
  type Notice,
} from "./service";

let db: ReturnType<typeof createTestDb>;
let n = 0;
let stored: Map<string, Uint8Array>;
let files: FilePort;
let notices: Notice[];
const ADMIN = "ops@uaegtm.example";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const PDF = new TextEncoder().encode("%PDF-1.7 test");

function person() {
  const id = `u${++n}`;
  const email = `${id}@acme.example`;
  const at = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, `Person ${id}`, email, at, at);
  return { userId: id, email, emailVerified: true };
}
async function team() {
  const owner = person();
  const w = await createWorkspace(db, owner, { name: `Team ${++n}`, website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error(w.error);
  const ws = w.workspace.id;
  const join = (role: "admin" | "member") => {
    const p = person();
    db.raw.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)").run(ws, p.userId, role, new Date().toISOString());
    return p;
  };
  return { ws, owner, admin: join("admin"), member: join("member"), member2: join("member") };
}
const deps = () => ({ core: db, files, notify: async (x: Notice) => void notices.push(x) });

beforeEach(() => {
  db = createTestDb("core");
  stored = new Map();
  notices = [];
  files = { put: async (k, b) => void stored.set(k, b), remove: async (k) => void stored.delete(k) };
});

describe("customer requests", () => {
  it("opens a numbered request with files, notifies support, and limits who sees it", async () => {
    const t = await team();
    const a = await createTicket(deps(), t.member, { workspaceId: t.ws, subject: "  Export   missing rows ", category: "data", body: "Rows are missing." }, [{ name: "../../shot.png", bytes: PNG }]);
    expect(a).toMatchObject({ ok: true, number: 1001 });
    if (!a.ok) return;
    const b = await createTicket(deps(), t.member2, { workspaceId: t.ws, subject: "Second", category: "question", body: "Hi" });
    expect(b).toMatchObject({ ok: true, number: 1002 });
    expect([...stored.keys()]).toEqual([expect.stringMatching(new RegExp(`^support/${a.id}/tka_[a-f0-9]{24}\\.png$`))]);
    expect(notices[0]).toMatchObject({ to: "support", path: `/admin/support/${a.id}` });
    // The email never carries the message itself.
    expect(JSON.stringify(notices)).not.toContain("Rows are missing");

    const got = await getCustomerTicket(db, t.member, a.id);
    expect(got).toMatchObject({ ok: true, ticket: { subject: "Export missing rows", status: "open" } });
    if (!got.ok) return;
    expect(got.messages[0].attachments[0]).toMatchObject({ file_name: "shot.png", mime: "image/png" });

    // Requester: own only. Owner and admin: all. Another member: not this one. Outsiders: nothing.
    const ids = async (who: typeof t.owner) => {
      const r = await listCustomerTickets(db, who, t.ws);
      return r.ok ? r.tickets.map((x) => x.number) : r.error;
    };
    expect(await ids(t.member)).toEqual([1001]);
    expect(await ids(t.member2)).toEqual([1002]);
    expect((await ids(t.owner)) as number[]).toEqual(expect.arrayContaining([1001, 1002]));
    expect((await ids(t.admin)) as number[]).toHaveLength(2);
    expect(await getCustomerTicket(db, t.member2, a.id)).toMatchObject({ ok: false, status: 404 });
    const outsider = person();
    expect(await listCustomerTickets(db, outsider, t.ws)).toMatchObject({ ok: false, status: 404 });
    expect(await getCustomerTicket(db, outsider, a.id)).toMatchObject({ ok: false, status: 404 });
    expect(await customerReply(deps(), outsider, a.id, "let me in")).toMatchObject({ ok: false, status: 404 });
    const att = got.messages[0].attachments[0].id;
    expect(await customerAttachment(db, t.owner, att)).toMatchObject({ mime: "image/png" });
    expect(await customerAttachment(db, t.member2, att)).toBeNull();
    expect(await customerAttachment(db, outsider, att)).toBeNull();
  });

  it("validates input and files, and never keeps files when the request isn't saved", async () => {
    const t = await team();
    const base = { workspaceId: t.ws, subject: "Help", category: "question", body: "Hello" };
    expect(await createTicket(deps(), t.member, { ...base, subject: "x" })).toMatchObject({ ok: false, status: 400 });
    expect(await createTicket(deps(), t.member, { ...base, category: "nope" })).toMatchObject({ ok: false, status: 400 });
    expect(await createTicket(deps(), t.member, { ...base, body: "   " })).toMatchObject({ ok: false, status: 400 });
    expect(await createTicket(deps(), t.member, { ...base, body: "x".repeat(SUPPORT_LIMITS.bodyMax + 1) })).toMatchObject({ ok: false, status: 400 });
    expect(await createTicket(deps(), t.member, base, [{ name: "a.exe", bytes: new Uint8Array([0x4d, 0x5a, 1, 2, 3]) }])).toMatchObject({ ok: false, error: expect.stringMatching(/isn't a PNG, JPEG, WebP or PDF/) });
    expect(await createTicket(deps(), t.member, base, [{ name: "fake.png", bytes: new TextEncoder().encode("<svg onload=alert(1)>") }])).toMatchObject({ ok: false });
    expect(await createTicket(deps(), t.member, base, Array.from({ length: 6 }, () => ({ name: "a.png", bytes: PNG })))).toMatchObject({ ok: false, error: expect.stringMatching(/at most 5/) });
    expect(await createTicket(deps(), t.member, base, [{ name: "big.pdf", bytes: new Uint8Array(SUPPORT_LIMITS.fileBytes + 1).fill(0x25) }])).toMatchObject({ ok: false, error: expect.stringMatching(/over 10 MB/) });
    expect(stored.size).toBe(0);
    // Rows that can't be written: the stored files are removed again.
    db.raw.exec("DROP TABLE support_attachments");
    await expect(createTicket(deps(), t.member, base, [{ name: "a.pdf", bytes: PDF }])).rejects.toThrow();
    expect(stored.size).toBe(0);
  });

  it("limits new requests per person per day", async () => {
    const t = await team();
    for (let i = 0; i < SUPPORT_LIMITS.newPerDay; i++) expect((await createTicket(deps(), t.member, { workspaceId: t.ws, subject: `Request ${i}`, category: "other", body: "x" })).ok).toBe(true);
    expect(await createTicket(deps(), t.member, { workspaceId: t.ws, subject: "One more", category: "other", body: "x" })).toMatchObject({ ok: false, status: 429 });
  });

  it("works in a suspended workspace; not for removed members", async () => {
    const t = await team();
    const a = await createTicket(deps(), t.member, { workspaceId: t.ws, subject: "Why suspended?", category: "account", body: "Please help" });
    if (!a.ok) throw new Error(a.error);
    await setWorkspaceStatus(db, { email: ADMIN, ip: null }, t.ws, "suspended", "Test suspension reason");
    expect((await customerReply(deps(), t.member, a.id, "Still here")).ok).toBe(true);
    db.raw.prepare("DELETE FROM workspace_members WHERE user_id = ?").run(t.member.userId);
    expect(await getCustomerTicket(db, t.member, a.id)).toMatchObject({ ok: false, status: 404 });
  });
});

describe("conversation and statuses", () => {
  it("admin replies are shown and emailed; internal notes and their files never reach the customer", async () => {
    const t = await team();
    const a = await createTicket(deps(), t.member, { workspaceId: t.ws, subject: "Billing", category: "billing", body: "Charged twice?" });
    if (!a.ok) throw new Error(a.error);
    expect((await adminReply(deps(), ADMIN, a.id, { body: "Internal: check ledger", internal: true }, [{ name: "ledger.pdf", bytes: PDF }])).ok).toBe(true);
    let c = await getCustomerTicket(db, t.member, a.id);
    expect(c.ok && c.ticket.status).toBe("open"); // a note doesn't change the status
    expect(c.ok && c.messages.map((m) => m.body)).toEqual(["Charged twice?"]);
    const noteFile = (await adminGetTicket(db, a.id))!.messages[1].attachments[0].id;
    expect(await customerAttachment(db, t.member, noteFile)).toBeNull();
    expect(await adminAttachment(db, noteFile)).toMatchObject({ mime: "application/pdf" });

    notices = [];
    expect((await adminReply(deps(), ADMIN, a.id, { body: "Refunded, sorry!", internal: false })).ok).toBe(true);
    c = await getCustomerTicket(db, t.member, a.id);
    expect(c.ok && c.ticket.status).toBe("waiting_on_customer");
    expect(c.ok && c.messages.map((m) => [m.author_type, m.body])).toEqual([["customer", "Charged twice?"], ["admin", "Refunded, sorry!"]]);
    // The customer sees "UAEGTM Support", not the admin's address (the UI never shows author_id for admins).
    expect(c.ok && c.messages[1].author_name).toBeNull();
    expect(notices).toEqual([expect.objectContaining({ to: { userId: t.member.userId }, path: `/app/support/${a.id}` })]);
    expect(JSON.stringify(notices)).not.toContain("Refunded");

    // The customer resolves; a later reply reopens it with UAEGTM.
    expect((await customerSetStatus(db, t.member, a.id, "resolved")).ok).toBe(true);
    expect((await getCustomerTicket(db, t.member, a.id)) as { ticket: { status: string } }).toMatchObject({ ticket: { status: "resolved" } });
    expect((await customerReply(deps(), t.member, a.id, "Actually, one more thing")).ok).toBe(true);
    expect((await getCustomerTicket(db, t.member, a.id)) as { ticket: { status: string; resolved_at: string | null } }).toMatchObject({ ticket: { status: "open", resolved_at: null } });
    expect(await customerSetStatus(db, t.member, a.id, "waiting_on_customer")).toMatchObject({ ok: false, status: 400 });

    // Every admin action is audited with ids only.
    const audit = db.raw.prepare("SELECT action, target_id, detail FROM admin_audit_log WHERE target_type = 'support_ticket' ORDER BY id").all() as { action: string; target_id: string; detail: string }[];
    expect(audit.map((x) => x.action)).toEqual(["support.note_added", "support.replied"]);
    expect(audit.map((x) => x.detail).join()).not.toMatch(/ledger|Refunded/);
  });

  it("admin list filters, priorities, assignment and statuses", async () => {
    const t = await team();
    const a = await createTicket(deps(), t.member, { workspaceId: t.ws, subject: "Login trouble", category: "account", body: "x" });
    const b = await createTicket(deps(), t.owner, { workspaceId: t.ws, subject: "Data question", category: "data", body: "y" });
    if (!a.ok || !b.ok) throw new Error();
    expect((await adminUpdateTicket(db, ADMIN, b.id, { priority: "urgent", assignee: "me" })).ok).toBe(true);
    expect(await adminUpdateTicket(db, ADMIN, b.id, { priority: "whenever" })).toMatchObject({ ok: false, status: 400 });
    const all = await adminListTickets(db, cleanAdminFilter({}));
    expect(all.rows.map((r) => r.number)).toEqual([b.number, a.number]); // urgent first
    expect(all.rows[0]).toMatchObject({ assigned_to: ADMIN, priority: "urgent" });
    expect((await adminListTickets(db, cleanAdminFilter({ q: `#${a.number}` }))).rows.map((r) => r.id)).toEqual([a.id]);
    expect((await adminListTickets(db, cleanAdminFilter({ q: "login" }))).rows.map((r) => r.id)).toEqual([a.id]);
    expect((await adminListTickets(db, cleanAdminFilter({ q: "100%" }))).rows).toEqual([]);
    expect((await adminUpdateTicket(db, ADMIN, a.id, { status: "resolved" })).ok).toBe(true);
    // "Active" (default) hides resolved; "all" shows them.
    expect((await adminListTickets(db, cleanAdminFilter({}))).rows.map((r) => r.id)).toEqual([b.id]);
    expect((await adminListTickets(db, cleanAdminFilter({ status: "all" }))).rows).toHaveLength(2);
    expect((await adminListTickets(db, cleanAdminFilter({ status: "resolved" }))).counts).toMatchObject({ open: 1, resolved: 1 });
    expect(await adminGetTicket(db, "tkt_nope")).toBeNull();
  });
});

describe("file checks", () => {
  it("sniffs files from their bytes and cleans names", () => {
    expect(sniffAttachment(PNG)?.mime).toBe("image/png");
    expect(sniffAttachment(PDF)?.mime).toBe("application/pdf");
    expect(sniffAttachment(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(safeFileName("C:\\Users\\me\\<bad>\u0007name.png", "png")).toBe("badname.png");
    expect(safeFileName("", "pdf")).toBe("attachment.pdf");
    expect(safeFileName(`${"a".repeat(200)}.pdf`, "pdf")).toHaveLength(120);
  });
});
