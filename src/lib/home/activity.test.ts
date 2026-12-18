import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { addItems, createList } from "@/lib/lists/service";
import { createSavedSearch } from "@/lib/searches/saved";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { recentActivity, timeAgo } from "./activity";

let db: ReturnType<typeof createTestDb>;
function user(email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}
let owner: Actor, member: Actor, other: Actor, ws: string;
const all = async (refs: string[]) => new Set(refs);

beforeEach(async () => {
  db = createTestDb("core");
  owner = user("o@example.com");
  member = user("m@example.com");
  other = user("x@example.com");
  const w = await createWorkspace(db, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error();
  ws = w.workspace.id;
  const inv = await inviteToWorkspace(db, owner, ws, "m@example.com", "member");
  if (!inv.ok) throw new Error();
  await acceptInvitation(db, member, { id: inv.invitation.id });
});

describe("recent activity (C-72)", () => {
  it("a new workspace has none (no invented events)", async () => {
    expect(await recentActivity(db, owner, ws, { canExport: true })).toEqual([]);
  });

  it("shows only what this member can see, newest first, and never searches", async () => {
    const priv = await createList(db, member, ws, { name: "Member private", kind: "people", visibility: "private" });
    const shared = await createList(db, member, ws, { name: "Team list", kind: "companies", visibility: "workspace" });
    if (!priv.ok || !shared.ok) throw new Error();
    await addItems(db, member, ws, shared.list.id, ["b2b:co_" + "1".padStart(24, "0")], all);
    await createSavedSearch(db, member, ws, { name: "Dubai CEOs", product: "people", params: "emirate=AE-DU", visibility: "workspace" });
    await createSavedSearch(db, member, ws, { name: "Mine only", product: "people", params: "q=x" });
    const forOwner = await recentActivity(db, owner, ws, { canExport: true });
    expect(forOwner.map((a) => a.title).sort()).toEqual(["List: Team list", "Saved search: Dubai CEOs"]);
    expect(forOwner.find((a) => a.kind === "list")).toMatchObject({ detail: "1 record", href: `/app/lists/${shared.list.id}` });
    expect(forOwner.find((a) => a.kind === "saved_search")?.href).toBe("/app/people?emirate=AE-DU");
    const forMember = await recentActivity(db, member, ws, { canExport: true });
    expect(forMember.map((a) => a.title)).toEqual(expect.arrayContaining(["List: Member private", "Saved search: Mine only"]));
    expect(forMember.every((a, i, xs) => i === 0 || xs[i - 1].at >= a.at)).toBe(true);
    // Outsiders get nothing.
    expect(await recentActivity(db, other, ws, { canExport: true })).toEqual([]);
  });

  it("formats times in plain words", () => {
    const now = Date.parse("2026-12-18T12:00:00Z");
    expect(timeAgo("2026-12-18T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-12-18T10:00:00Z", now)).toBe("2h ago");
    expect(timeAgo("2026-12-17T08:00:00Z", now)).toBe("yesterday");
    expect(timeAgo("2026-12-14T12:00:00Z", now)).toBe("4d ago");
    expect(timeAgo("2026-12-01T12:00:00Z", now)).toBe("1 Dec");
  });
});
