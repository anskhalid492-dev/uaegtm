import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { addItems, createList } from "@/lib/lists/service";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace, removeMember } from "@/lib/workspaces/service";
import { addDays, addNote, deleteNote, editNote, getLead, leadsForRefs, listLeads, STATUSES, todayIn, trackLeads, untrackLeads, updateLeads } from "./service";

let db: ReturnType<typeof createTestDb>;
function user(email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email.split("@")[0], email, now, now);
  return { userId: id, email, emailVerified: true };
}
const ct = (n: number) => `b2b:ct_${n.toString(16).padStart(24, "0")}`;
const all = async (refs: string[]) => new Set(refs);
let owner: Actor, member: Actor, other: Actor, ws: string, ws2: string, shared: string, priv: string;
const TODAY = "2026-12-19";

beforeEach(async () => {
  db = createTestDb("core");
  owner = user("o@example.com");
  member = user("m@example.com");
  other = user("x@example.com");
  const w = await createWorkspace(db, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  const w2 = await createWorkspace(db, other, { name: "Other", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok || !w2.ok) throw new Error();
  ws = w.workspace.id;
  ws2 = w2.workspace.id;
  const inv = await inviteToWorkspace(db, owner, ws, "m@example.com", "member");
  if (!inv.ok) throw new Error(JSON.stringify(inv));
  const acc = await acceptInvitation(db, member, { id: inv.invitation.id });
  if (!acc.ok) throw new Error(JSON.stringify(acc));
  const s = await createList(db, owner, ws, { name: "Team", kind: "people", visibility: "workspace" });
  const p = await createList(db, member, ws, { name: "Mine", kind: "people", visibility: "private" });
  if (!s.ok || !p.ok) throw new Error();
  shared = s.list.id;
  priv = p.list.id;
  await addItems(db, owner, ws, shared, [ct(1), ct(2), ct(3)], all);
  await addItems(db, member, ws, priv, [ct(1), ct(9)], all);
});
const events = (action: string) => (db.raw.prepare("SELECT COUNT(*) AS n FROM workspace_events WHERE workspace_id = ? AND action = ?").get(ws, action) as { n: number }).n;
const first = async (a: Actor, ref: string) => {
  const t = await trackLeads(db, a, ws, [ref]);
  if (!t.ok) throw new Error(t.error);
  return t.leadIds[0];
};

describe("leads", () => {
  it("one lead per workspace and record, whichever list it is tracked from; only records in a visible list", async () => {
    const a = await trackLeads(db, owner, ws, [ct(1), ct(2), ct(1)]);
    expect(a).toMatchObject({ ok: true, tracked: 2, existing: 0, skipped: 0 });
    const b = await trackLeads(db, member, ws, [ct(1), ct(9)]); // ct(1) is in both lists
    expect(b).toMatchObject({ ok: true, tracked: 1, existing: 1 });
    expect((db.raw.prepare("SELECT COUNT(*) AS n FROM leads").get() as { n: number }).n).toBe(3);
    // Not in any list the owner can see (ct(9) is only in the member's private list; ct(7) nowhere).
    expect(await trackLeads(db, owner, ws, [ct(7)])).toMatchObject({ ok: false, status: 404 });
    expect(events("lead.tracked")).toBe(3);
  });

  it("visibility follows lists: a lead only in someone's private list is theirs alone", async () => {
    const id9 = await first(member, ct(9));
    const id1 = await first(owner, ct(1));
    const mine = await listLeads(db, member, ws, {}, TODAY);
    const theirs = await listLeads(db, owner, ws, {}, TODAY);
    expect(mine.ok && mine.leads.map((l) => l.id).sort()).toEqual([id1, id9].sort());
    expect(theirs.ok && theirs.leads.map((l) => l.id)).toEqual([id1]);
    expect(await getLead(db, owner, ws, id9)).toMatchObject({ ok: false, status: 404 });
    expect(await updateLeads(db, owner, ws, [id9], { status: "won" })).toMatchObject({ ok: false, status: 404 });
    expect([...(await leadsForRefs(db, owner, ws, [ct(1), ct(9)])).keys()]).toEqual([ct(1)]);
  });

  it("workspace isolation: another workspace gets nothing", async () => {
    const id = await first(owner, ct(1));
    expect(await getLead(db, other, ws, id)).toMatchObject({ ok: false });
    expect(await getLead(db, other, ws2, id)).toMatchObject({ ok: false, status: 404 });
    expect(await updateLeads(db, other, ws2, [id], { status: "won" })).toMatchObject({ ok: false, status: 404 });
    expect(await trackLeads(db, other, ws, [ct(1)])).toMatchObject({ ok: false });
  });

  it("all six statuses, owner, follow-up; each change is logged with from and to", async () => {
    const id = await first(owner, ct(1));
    for (const s of STATUSES) expect(await updateLeads(db, member, ws, [id], { status: s })).toMatchObject({ ok: true });
    expect(events("lead.status_changed")).toBe(5); // "new" → "new" is no change
    expect(await updateLeads(db, member, ws, [id], { ownerId: owner.userId, followUpOn: "2026-12-22" })).toMatchObject({ ok: true, updated: 1 });
    expect(await updateLeads(db, member, ws, [id], { ownerId: other.userId })).toMatchObject({ ok: false, status: 400 });
    expect(await updateLeads(db, member, ws, [id], { followUpOn: "2026-13-01" })).toMatchObject({ ok: false, status: 400 });
    expect(await updateLeads(db, member, ws, [id], { status: "pending" })).toMatchObject({ ok: false, status: 400 });
    const r = await updateLeads(db, member, ws, [id], { ownerId: null });
    expect(r.ok && r.leads[0]).toMatchObject({ ownerId: null, followUpOn: "2026-12-22", status: "lost" });
    const d = await getLead(db, owner, ws, id);
    expect(d.ok && d.history.map((h) => h.action)).toContain("lead.assigned");
    expect(d.ok && d.history.find((h) => h.action === "lead.follow_up_set")?.detail).toEqual({ from: null, to: "2026-12-22" });
  });

  it("a stale single change fails with a conflict; bulk changes skip and report", async () => {
    const id = await first(owner, ct(1));
    const id2 = await first(owner, ct(2));
    const seen = (await listLeads(db, owner, ws, {}, TODAY)) as { ok: true; leads: { id: string; version: number }[] };
    const v = Object.fromEntries(seen.leads.map((l) => [l.id, l.version]));
    expect(await updateLeads(db, member, ws, [id], { status: "contacted" }, v)).toMatchObject({ ok: true, updated: 1 });
    expect(await updateLeads(db, owner, ws, [id], { status: "meeting" }, v)).toMatchObject({ ok: false, status: 409 });
    expect(await updateLeads(db, owner, ws, [id, id2], { status: "replied" }, v)).toMatchObject({ ok: true, updated: 1, skipped: { changed: 1 } });
  });

  it("filters: status, owner, overdue, today, this week, list", async () => {
    const [a, b, c] = [await first(owner, ct(1)), await first(owner, ct(2)), await first(owner, ct(3))];
    await updateLeads(db, owner, ws, [a], { followUpOn: addDays(TODAY, -1), ownerId: member.userId });
    await updateLeads(db, owner, ws, [b], { followUpOn: TODAY, status: "meeting" });
    await updateLeads(db, owner, ws, [c], { followUpOn: addDays(TODAY, 3), status: "won" });
    const ids = async (f: Parameters<typeof listLeads>[3], who = owner) => {
      const r = await listLeads(db, who, ws, f, TODAY);
      return r.ok ? r.leads.map((l) => l.id).sort() : r;
    };
    expect(await ids({ followUp: "overdue" })).toEqual([a]);
    expect(await ids({ followUp: "today" })).toEqual([b]);
    expect(await ids({ followUp: "week" })).toEqual([b, c].sort());
    expect(await ids({ status: ["meeting"] })).toEqual([b]);
    expect(await ids({ owner: "me" }, member)).toEqual([a]);
    expect(await ids({ owner: "none" })).toEqual([b, c].sort());
    expect(await ids({ listId: priv }, member)).toEqual([a]);
    expect(await ids({ listId: priv })).toEqual([]); // the owner can't see the member's private list
  });

  it("notes: authors edit their own; authors or admins delete; logged without text", async () => {
    const id = await first(owner, ct(1));
    const n = await addNote(db, member, ws, id, "  Called, wants a demo  ");
    if (!n.ok) throw new Error();
    expect(await addNote(db, member, ws, id, "")).toMatchObject({ ok: false, status: 400 });
    expect(await editNote(db, owner, ws, n.noteId, "Rewritten")).toMatchObject({ ok: false, status: 403 });
    expect(await editNote(db, member, ws, n.noteId, "Called, demo on Monday")).toEqual({ ok: true });
    const d = await getLead(db, owner, ws, id);
    expect(d.ok && d.notes[0]).toMatchObject({ body: "Called, demo on Monday", authorName: "m", canEdit: false, canDelete: true });
    const n2 = await addNote(db, owner, ws, id, "Owner note");
    if (!n2.ok) throw new Error();
    expect(await deleteNote(db, member, ws, n2.noteId)).toMatchObject({ ok: false, status: 403 });
    expect(await deleteNote(db, owner, ws, n.noteId)).toEqual({ ok: true });
    expect(await editNote(db, other, ws2, n2.noteId, "x")).toMatchObject({ ok: false, status: 404 });
    const detail = db.raw.prepare("SELECT group_concat(coalesce(detail, ''), '|') AS d FROM workspace_events WHERE action LIKE 'lead.note_%'").get() as { d: string };
    expect(detail.d).not.toContain("demo");
    expect(events("lead.note_added")).toBe(2);
    expect(events("lead.note_edited")).toBe(1);
    expect(events("lead.note_deleted")).toBe(1);
  });

  it("a member who leaves stops owning leads; untracking removes the lead and its notes", async () => {
    const id = await first(owner, ct(1));
    await updateLeads(db, owner, ws, [id], { ownerId: member.userId });
    await addNote(db, member, ws, id, "note");
    const rm = await removeMember(db, owner, ws, member.userId);
    expect(rm).toMatchObject({ ok: true });
    const d = await getLead(db, owner, ws, id);
    expect(d.ok && d.lead.ownerId).toBeNull();
    expect(await untrackLeads(db, owner, ws, [id])).toEqual({ ok: true, removed: 1 });
    expect((db.raw.prepare("SELECT COUNT(*) AS n FROM lead_notes").get() as { n: number }).n).toBe(0);
    expect(events("lead.untracked")).toBe(1);
    // History stays in the activity log; the record can be tracked again as a new lead.
    expect(await trackLeads(db, owner, ws, [ct(1)])).toMatchObject({ ok: true, tracked: 1 });
  });

  it("today in a time zone, and date arithmetic", () => {
    const t = new Date("2026-12-19T22:30:00Z");
    expect(todayIn("Asia/Dubai", t)).toBe("2026-12-20");
    expect(todayIn("America/Los_Angeles", t)).toBe("2026-12-19");
    expect(todayIn("Not/AZone", t)).toBe("2026-12-20");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});
