import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { createSavedSearch, deleteSavedSearch, getSavedSearch, listSavedSearches, MAX_SAVED_SEARCHES, normalizeParams, renameSavedSearch, setSavedSearchVisibility, updateSavedSearch } from "./saved";

let db: ReturnType<typeof createTestDb>;
function user(email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}
let owner: Actor, member: Actor, member2: Actor, other: Actor, ws: string, ws2: string;

async function join(a: Actor, email: string) {
  const inv = await inviteToWorkspace(db, owner, ws, email, "member");
  if (!inv.ok) throw new Error(JSON.stringify(inv));
  const acc = await acceptInvitation(db, a, { id: inv.invitation.id });
  if (!acc.ok) throw new Error(JSON.stringify(acc));
}

beforeEach(async () => {
  db = createTestDb("core");
  owner = user("o@example.com");
  member = user("m@example.com");
  member2 = user("n@example.com");
  other = user("x@example.com");
  const w = await createWorkspace(db, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  const w2 = await createWorkspace(db, other, { name: "Other", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok || !w2.ok) throw new Error();
  ws = w.workspace.id;
  ws2 = w2.workspace.id;
  await join(member, "m@example.com");
  await join(member2, "n@example.com");
});

const save = (a: Actor, name: string, extra: Record<string, unknown> = {}) => createSavedSearch(db, a, ws, { name, product: "people", params: "seniority=c_suite&emirate=AE-DU", ...extra });

describe("saved searches (C-71)", () => {
  it("are private by default: only the creator sees them; other workspaces see nothing", async () => {
    const s = await save(member, " Dubai   CEOs ");
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect(s.search).toMatchObject({ name: "Dubai CEOs", visibility: "private", params: "seniority=c_suite&emirate=AE-DU", sort: null, mine: true, canManage: true });
    for (const a of [owner, member2]) {
      const l = await listSavedSearches(db, a, ws);
      expect(l.ok && l.searches).toEqual([]);
      expect(await getSavedSearch(db, a, ws, s.search.id)).toMatchObject({ ok: false, status: 404 });
    }
    expect(await listSavedSearches(db, other, ws)).toMatchObject({ ok: false });
    expect(await getSavedSearch(db, other, ws2, s.search.id)).toMatchObject({ ok: false, status: 404 });
    // An owner can't change or delete a colleague's private search (it isn't visible to them).
    expect(await deleteSavedSearch(db, owner, ws, s.search.id)).toMatchObject({ ok: false, status: 404 });
  });

  it("shared searches: every member can see and rerun; only creator or owner/admin change them", async () => {
    const s = await save(member, "Team search", { visibility: "workspace" });
    if (!s.ok) throw new Error();
    const seen = await listSavedSearches(db, member2, ws);
    expect(seen.ok && seen.searches.map((x) => [x.name, x.canManage])).toEqual([["Team search", false]]);
    expect(await renameSavedSearch(db, member2, ws, s.search.id, "Mine")).toMatchObject({ ok: false, status: 403 });
    expect(await updateSavedSearch(db, member2, ws, s.search.id, { params: "q=x" })).toMatchObject({ ok: false, status: 403 });
    expect(await deleteSavedSearch(db, member2, ws, s.search.id)).toMatchObject({ ok: false, status: 403 });
    expect(await renameSavedSearch(db, owner, ws, s.search.id, "Renamed by owner")).toEqual({ ok: true });
    // Only the creator can make it private again.
    expect(await setSavedSearchVisibility(db, owner, ws, s.search.id, "private")).toMatchObject({ ok: false, status: 403 });
    expect(await setSavedSearchVisibility(db, member, ws, s.search.id, "private")).toEqual({ ok: true });
    expect((await listSavedSearches(db, member2, ws)) as { searches: unknown[] }).toMatchObject({ searches: [] });
  });

  it("rename, update filters and sort, delete; names unique per creator and type", async () => {
    const s = await save(member, "A");
    if (!s.ok) throw new Error();
    expect(await save(member, "A")).toMatchObject({ ok: false, status: 409 });
    expect((await save(member2, "A")).ok).toBe(true); // another member may use the same name
    expect((await save(member, "A", { product: "companies", params: "industry=insurance" })).ok).toBe(true);
    expect(await updateSavedSearch(db, member, ws, s.search.id, { params: "seniority=director&unknown=1&emirate_not=AE-SH", sort: "title" })).toEqual({ ok: true });
    const g = await getSavedSearch(db, member, ws, s.search.id);
    expect(g.ok && [g.search.params, g.search.sort]).toEqual(["seniority=director&emirate_not=AE-SH", "title"]);
    expect(await updateSavedSearch(db, member, ws, s.search.id, { params: "", sort: "salary_desc" })).toMatchObject({ ok: false, status: 400 });
    expect(await deleteSavedSearch(db, member, ws, s.search.id)).toEqual({ ok: true });
    expect(await getSavedSearch(db, member, ws, s.search.id)).toMatchObject({ ok: false, status: 404 });
    expect((await save(member, "A")).ok).toBe(true); // a deleted name can be reused
  });

  it("stops at 100 per workspace, counted inside the insert", async () => {
    const insert = db.raw.prepare("INSERT INTO saved_searches (id, workspace_id, created_by, product, name, visibility, params, created_at, updated_at) VALUES (?, ?, ?, 'people', ?, 'private', '', 'x', 'x')");
    for (let i = 0; i < MAX_SAVED_SEARCHES; i++) insert.run(`ss_${i.toString(16).padStart(24, "0")}`, ws, owner.userId, `s${i}`);
    expect(await save(member, "One too many")).toMatchObject({ ok: false, status: 409 });
    // Other workspaces are unaffected.
    expect((await createSavedSearch(db, other, ws2, { name: "Fine", product: "local", params: "category=cat_1" })).ok).toBe(true);
  });

  it("validates input", async () => {
    expect(await save(member, "")).toMatchObject({ ok: false, status: 400 });
    expect(await save(member, "x".repeat(81))).toMatchObject({ ok: false, status: 400 });
    expect(await createSavedSearch(db, member, ws, { name: "n", product: "admins", params: "" })).toMatchObject({ ok: false, status: 400 });
    expect(await save(member, "n", { visibility: "public" })).toMatchObject({ ok: false, status: 400 });
    expect(await save(member, "n", { sort: "drop table" })).toMatchObject({ ok: false, status: 400 });
    expect(await save(member, "n", { params: 'seniority=a"b' })).toMatchObject({ ok: false, status: 400 });
  });
});

describe("normalizeParams", () => {
  it("keeps only the keys each search reads", () => {
    expect(normalizeParams("people", "q=  sales  head &seniority=c_suite,c_suite&category=x&title=ceo,cfo&employees=50-500&has=email,work_email&company=co_" + "a".repeat(24))).toBe(
      "q=sales+head&seniority=c_suite&title=ceo%2Ccfo&company=co_" + "a".repeat(24) + "&employees=50-500&has=email%2Cwork_email",
    );
    expect(normalizeParams("companies", "domain=https://www.Acme.ae/x&founded=1990-&title=ceo")).toBe("domain=acme.ae&founded=1990-");
    expect(normalizeParams("local", "category=cat_1&category_not=cat_2&emirate=AE-DU&employees=1-5")).toBe("category=cat_1&category_not=cat_2&emirate=AE-DU");
    expect(normalizeParams("people", "title=a,b,c,d,e,f")).toBeNull();
    expect(normalizeParams("people", "company=co_x")).toBeNull();
  });
});
