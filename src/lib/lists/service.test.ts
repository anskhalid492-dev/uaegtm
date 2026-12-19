import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { addItems, createList, deleteList, listItems, listLists, membership, removeItems, renameList, setListVisibility, setSaved } from "./service";

let db: ReturnType<typeof createTestDb>;
function user(email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}
const ct = (n: number) => `b2b:ct_${n.toString(16).padStart(24, "0")}`;
const co = (n: number) => `b2b:co_${n.toString(16).padStart(24, "0")}`;
const all = async (refs: string[]) => new Set(refs);
let owner: Actor, member: Actor, other: Actor, ws: string, ws2: string;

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
});

describe("lists", () => {
  it("private lists are the creator's alone; workspace lists are shared; other workspaces see nothing", async () => {
    const p = await createList(db, member, ws, { name: " My  leads ", kind: "people", visibility: "private" });
    const s = await createList(db, member, ws, { name: "Team targets", kind: "people", visibility: "workspace" });
    if (!p.ok || !s.ok) throw new Error();
    expect(p.list.name).toBe("My leads");
    const ownerLists = await listLists(db, owner, ws);
    expect(ownerLists.ok && ownerLists.lists.map((l) => l.name)).toEqual(["Team targets"]);
    expect(await addItems(db, owner, ws, p.list.id, [ct(1)], all)).toMatchObject({ ok: false, status: 404 });
    expect(await addItems(db, owner, ws, s.list.id, [ct(1)], all)).toMatchObject({ ok: true, added: 1 });
    expect(await listLists(db, other, ws)).toMatchObject({ ok: false });
    expect(await addItems(db, other, ws2, s.list.id, [ct(2)], all)).toMatchObject({ ok: false, status: 404 });
  });

  it("renaming and deleting a shared list: its creator or an admin, never another member", async () => {
    const s = await createList(db, owner, ws, { name: "Owner list", kind: "companies", visibility: "workspace" });
    if (!s.ok) throw new Error();
    expect(await renameList(db, member, ws, s.list.id, "Mine now")).toMatchObject({ ok: false, status: 403 });
    expect(await deleteList(db, member, ws, s.list.id)).toMatchObject({ ok: false, status: 403 });
    expect(await addItems(db, member, ws, s.list.id, [co(1)], all)).toMatchObject({ ok: true, added: 1 }); // shared work
    const m = await createList(db, member, ws, { name: "Member list", kind: "companies", visibility: "workspace" });
    if (!m.ok) throw new Error();
    expect(await renameList(db, owner, ws, m.list.id, "Renamed by admin")).toEqual({ ok: true });
    expect(await deleteList(db, owner, ws, m.list.id)).toEqual({ ok: true });
    expect(await addItems(db, member, ws, m.list.id, [co(2)], all)).toMatchObject({ ok: false, status: 404 });
  });

  it("only records of the list's kind, only available ones, at most 100 per call; duplicates ignored", async () => {
    const l = await createList(db, member, ws, { name: "People", kind: "people", visibility: "private" });
    if (!l.ok) throw new Error();
    expect(await addItems(db, member, ws, l.list.id, [co(1)], all)).toMatchObject({ ok: false, status: 400 });
    expect(await addItems(db, member, ws, l.list.id, ["b2b:ct_x' OR 1"], all)).toMatchObject({ ok: false, status: 400 });
    expect(await addItems(db, member, ws, l.list.id, Array.from({ length: 101 }, (_, i) => ct(i)), all)).toMatchObject({ ok: false, status: 400 });
    expect(await addItems(db, member, ws, l.list.id, [ct(1), ct(2), ct(3)], async () => new Set([ct(1), ct(2)]))).toEqual({ ok: true, added: 2, unavailable: 1 });
    expect(await addItems(db, member, ws, l.list.id, [ct(1)], all)).toEqual({ ok: true, added: 0, unavailable: 0 });
    // The database refuses another kind even if code made a mistake.
    expect(() => db.raw.prepare("INSERT INTO list_items (list_id, entity_ref, added_by, added_at) VALUES (?, ?, 'u', 'x')").run(l.list.id, co(9))).toThrow(/list_kind/);
    expect(await removeItems(db, member, ws, l.list.id, [ct(1)])).toEqual({ ok: true, removed: 1 });
    const lists = await listLists(db, member, ws, "people");
    expect(lists.ok && lists.lists[0].itemCount).toBe(1);
  });

  it("the size limit is enforced by the database", async () => {
    const l = await createList(db, member, ws, { name: "Big", kind: "people", visibility: "private" });
    if (!l.ok) throw new Error();
    db.raw.prepare("UPDATE lists SET item_count = 10000 WHERE id = ?").run(l.list.id);
    expect(await addItems(db, member, ws, l.list.id, [ct(5)], all)).toMatchObject({ ok: false, status: 409 });
  });

  it("saving: a private 'Saved' list per person and kind; membership shows only visible lists", async () => {
    expect(await setSaved(db, member, ws, ct(7), true, all)).toEqual({ ok: true, saved: true });
    expect(await setSaved(db, member, ws, ct(8), true, all)).toEqual({ ok: true, saved: true });
    expect(await setSaved(db, member, ws, co(7), true, async () => new Set())).toMatchObject({ ok: false, status: 404 });
    expect(await membership(db, member, ws, ct(7))).toEqual({ saved: true, lists: [] });
    expect(await membership(db, owner, ws, ct(7))).toEqual({ saved: false, lists: [] });
    const lists = await listLists(db, member, ws);
    expect(lists.ok && lists.lists.filter((l) => l.system === "saved").map((l) => [l.name, l.itemCount, l.canManage])).toEqual([["Saved people", 2, false]]);
    expect(await setSaved(db, member, ws, ct(7), false, all)).toEqual({ ok: true, saved: false });
    expect((await membership(db, member, ws, ct(7))).saved).toBe(false);
  });

  it("pages through items added together, newest first, without skipping", async () => {
    const l = await createList(db, member, ws, { name: "Paging", kind: "people", visibility: "private" });
    if (!l.ok) throw new Error();
    await addItems(db, member, ws, l.list.id, Array.from({ length: 100 }, (_, i) => ct(i)), all);
    await addItems(db, member, ws, l.list.id, Array.from({ length: 20 }, (_, i) => ct(1000 + i)), all);
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < 10; i++) {
      const r = await listItems(db, member, ws, l.list.id, cursor);
      if (!r.ok) throw new Error();
      seen.push(...r.refs);
      if (!r.next) break;
      cursor = r.next;
    }
    expect(seen.length).toBe(120);
    expect(new Set(seen).size).toBe(120);
  });
  it("sharing and making private: creator or admin, never the Saved lists, never across workspaces", async () => {
    const p = await createList(db, member, ws, { name: "Shortlist", kind: "people", visibility: "private" });
    if (!p.ok) throw new Error();
    // Private: the owner (admin) can't even see it, so can't share it.
    expect(await setListVisibility(db, owner, ws, p.list.id, "workspace")).toMatchObject({ ok: false, status: 404 });
    expect(await setListVisibility(db, member, ws, p.list.id, "everyone")).toMatchObject({ ok: false, status: 400 });
    expect(await setListVisibility(db, member, ws, p.list.id, "workspace")).toEqual({ ok: true });
    const seen = await listLists(db, owner, ws);
    expect(seen.ok && seen.lists.find((l) => l.id === p.list.id)?.visibility).toBe("workspace");
    // Another workspace's member gets nothing.
    expect(await setListVisibility(db, other, ws, p.list.id, "private")).toMatchObject({ ok: false });
    // An admin may make a shared list private again; it stays visible to its creator only.
    expect(await setListVisibility(db, owner, ws, p.list.id, "private")).toEqual({ ok: true });
    const mine = await listLists(db, member, ws);
    const admin = await listLists(db, owner, ws);
    expect(mine.ok && mine.lists.some((l) => l.id === p.list.id)).toBe(true);
    expect(admin.ok && admin.lists.some((l) => l.id === p.list.id)).toBe(false);
    // A shared list made by someone else: a plain member can't change it.
    const t = await createList(db, owner, ws, { name: "Team", kind: "companies", visibility: "workspace" });
    if (!t.ok) throw new Error();
    expect(await setListVisibility(db, member, ws, t.list.id, "private")).toMatchObject({ ok: false, status: 403 });
    // The Saved list is always private.
    await setSaved(db, member, ws, ct(1), true, all);
    const saved = await listLists(db, member, ws);
    const sys = saved.ok ? saved.lists.find((l) => l.system === "saved") : undefined;
    expect(sys).toBeDefined();
    expect(await setListVisibility(db, member, ws, sys!.id, "workspace")).toMatchObject({ ok: false, status: 400 });
  });
});
