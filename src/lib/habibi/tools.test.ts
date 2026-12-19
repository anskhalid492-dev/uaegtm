// Habibi's server-side tools (C-79) on a synthetic, published B2B batch: every number must equal a
// direct query, lists stay inside their workspace and visibility, nothing personal comes back, and
// list changes are only proposed.
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { addItems, createList } from "@/lib/lists/service";
import { normalizeB2BChunk, startB2BNormalize } from "@/lib/normalize/b2b-batch";
import { b2bPublicationReadiness, publishB2BBatch } from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { checkSubjects } from "@/lib/privacy/suppression";
import type { PrivacyGuard } from "@/lib/search/d1-local";
import { generateB2B } from "@/lib/synthetic/b2b";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor, Role } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import type { Vocabulary } from "./interpret";
import { analyzeList, compare, distribution, exportPrep, gaps, intersect, lookalike, proposeAdd, proposeCreate, proposeRename, research, resolveList, type ToolCtx } from "./tools";

const one = async (db: Db, sql: string, ...b: unknown[]) => (await db.prepare(sql).bind(...b).first<{ n: number }>())!.n;
let core: ReturnType<typeof createTestDb>;
let b2b: Db;
let guard: PrivacyGuard;
let owner: Actor, member: Actor, other: Actor;
let ws: string, ws2: string;
let vocab: Vocabulary;
const ctx = (actor: Actor, role: Role, workspaceId = ws): ToolCtx => ({ core, b2b, local: createTestDb("local"), guard, actor, role, workspaceId, vocab });

beforeAll(async () => {
  const { csv } = generateB2B({ people: 200, seed: 7 });
  const imp = await importCsvForTest(csv, { name: "Synthetic B2B (Habibi)", product: "b2b" });
  core = imp.core;
  b2b = imp.intake;
  const identity = createTestDb("identity");
  const deps = { core, b2b, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "test" };
  const s = await startB2BNormalize(deps, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 100; i++) if ((await normalizeB2BChunk(deps, s.batchId)).done) break;
  const r = await b2bPublicationReadiness({ core, b2b, identity, appEnv: "staging" }, s.batchId);
  await publishB2BBatch({ core, b2b, identity, privacy: imp.privacy }, s.batchId, "test", r);
  guard = async (rows) => {
    const b = await checkSubjects(imp.privacy, new Map(rows.map((x) => [x.id, { sourceRecords: [x.sourceRecord], contactIds: x.contactId ? [x.contactId] : [] }])));
    return new Set([...b].filter(([, v]) => v === "all").map(([k]) => k));
  };
  const now = new Date().toISOString();
  const user = (email: string): Actor => {
    const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
    core.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
    return { userId: id, email, emailVerified: true };
  };
  owner = user("o@example.com");
  member = user("m@example.com");
  other = user("x@example.com");
  const w = await createWorkspace(core, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  const w2 = await createWorkspace(core, other, { name: "Other", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok || !w2.ok) throw new Error();
  ws = w.workspace.id;
  ws2 = w2.workspace.id;
  const inv = await inviteToWorkspace(core, owner, ws, "m@example.com", "member");
  if (!inv.ok) throw new Error();
  await acceptInvitation(core, member, { id: inv.invitation.id });
  const industries = (await b2b.prepare("SELECT DISTINCT industry FROM search_companies WHERE industry IS NOT NULL").all<{ industry: string }>()).results.map((x) => x.industry);
  const emirates = (await core.prepare("SELECT code AS id, name_en AS label FROM emirates").all<{ id: string; label: string }>()).results;
  vocab = { emirates, industries, categories: [] };
}, 120_000);

const noPersonalData = (x: unknown) => expect(JSON.stringify(x)).not.toMatch(/@(?!example\.com)|\+971|555 0/);

describe("counts and explanations", () => {
  it("distribution totals equal direct queries", async () => {
    const d = await distribution(ctx(owner, "owner"), "people", "seniority=head");
    expect(d.total).toEqual({ value: await one(b2b, "SELECT COUNT(*) AS n FROM search_people WHERE seniority = 'head' AND visible = 1"), kind: "exact" });
    const c = await distribution(ctx(owner, "owner"), "companies", "employees=100-");
    expect(c.total.value).toBe(await one(b2b, "SELECT COUNT(*) AS n FROM search_companies WHERE employees >= 100 AND visible = 1"));
  });
  it("gaps: missing counts are total minus records that have the field", async () => {
    const g = await gaps(ctx(owner, "owner"), "companies", "", ["revenue", "technologies", "horoscope"]);
    const card = g.cards[0] as Extract<(typeof g.cards)[number], { kind: "gaps" }>;
    const total = await one(b2b, "SELECT COUNT(*) AS n FROM search_companies WHERE visible = 1");
    const withSite = await one(b2b, "SELECT COUNT(*) AS n FROM search_companies WHERE visible = 1 AND (flags & 1) != 0");
    expect(card.missing.find((m) => m.label === "Without website")!.count.value).toBe(total - withSite);
    expect(card.rows.find((r) => r.field === "Annual revenue")!.status).toBe("filter");
    expect(card.rows.find((r) => /Technologies/.test(r.field))!.status).toBe("none");
    expect(card.rows.find((r) => r.field === "horoscope")!.status).toBe("none");
  });
});

describe("companies", () => {
  it("research: facts from the record only, missing fields named, no contact values", async () => {
    const c = (await b2b.prepare("SELECT name, industry FROM search_companies WHERE visible = 1 ORDER BY doc LIMIT 1").first<{ name: string; industry: string | null }>())!;
    const r = await research(ctx(owner, "owner"), c.name);
    expect(r.cards[0]).toMatchObject({ kind: "research", company: { name: c.name } });
    noPersonalData(r);
    const none = await research(ctx(owner, "owner"), "Definitely Not A Company Zzz");
    expect(none.reply).toMatch(/couldn't find/);
  });
  it("lookalike: exact industry and emirate, approximate size, explained", async () => {
    const c = (await b2b.prepare("SELECT name, industry, hq_emirate, size_band FROM search_companies WHERE visible = 1 AND industry IS NOT NULL AND hq_emirate IS NOT NULL AND size_band IS NOT NULL LIMIT 1").first<{ name: string; industry: string; hq_emirate: string; size_band: string }>())!;
    const r = await lookalike(ctx(owner, "owner"), c.name);
    const p = new URLSearchParams(r.params);
    expect(p.get("industry")).toBe(c.industry);
    expect(p.get("emirate")).toBe(c.hq_emirate);
    expect(p.get("size")!.split(",")).toContain(c.size_band);
    expect(r.reply).toMatch(/not a trained model/);
  });
});

describe("comparison", () => {
  it("different emirates never overlap; a narrower segment overlaps exactly", () => {
    expect(intersect("emirate=AE-DU", "emirate=AE-AZ")).toHaveProperty("none");
    expect(intersect("emirate=AE-DU", "emirate=AE-DU&seniority=head")).toEqual({ params: "emirate=AE-DU&seniority=head" });
    expect(intersect("employees=10-50", "employees=100-")).toHaveProperty("none");
    expect(intersect("q=sales", "q=finance")).toHaveProperty("unknown");
  });
  it("counts both segments and the overlap from the index", async () => {
    const r = await compare(ctx(owner, "owner"), "people", "", "seniority=head");
    const card = r.cards[0] as Extract<(typeof r.cards)[number], { kind: "compare" }>;
    expect(card.b.total.value).toBe(await one(b2b, "SELECT COUNT(*) AS n FROM search_people WHERE seniority = 'head' AND visible = 1"));
    expect(card.overlap.count!.value).toBe(card.b.total.value);
  });
});

describe("lists", () => {
  let shared: string, priv: string;
  beforeAll(async () => {
    const ids = (await b2b.prepare("SELECT contact_id AS id FROM search_people WHERE visible = 1 ORDER BY doc LIMIT 25").all<{ id: string }>()).results.map((x) => `b2b:${x.id}`);
    const a = await createList(core, owner, ws, { name: "Dubai CFO prospects", kind: "people", visibility: "workspace" });
    const b = await createList(core, owner, ws, { name: "Private stash", kind: "people", visibility: "private" });
    if (!a.ok || !b.ok) throw new Error();
    shared = a.list.id;
    priv = b.list.id;
    await addItems(core, owner, ws, shared, ids, async (r) => new Set(r));
  });
  it("resolves names loosely but never guesses; respects visibility and workspaces", async () => {
    expect(await resolveList(ctx(member, "member"), "dubai cfo", (x) => x)).toMatchObject({ ok: true, list: { id: shared } });
    // The owner's private list is invisible to the member and to other workspaces.
    expect(await resolveList(ctx(member, "member"), "private stash", (x) => x)).toMatchObject({ ok: false });
    expect(await resolveList(ctx(other, "owner", ws2), "dubai cfo", (x) => x)).toMatchObject({ ok: false });
    expect(priv).toBeTruthy();
  });
  it("analysis: counts and completeness from the index; aggregates only", async () => {
    const r = await analyzeList(ctx(member, "member"), "Dubai CFO prospects");
    const card = r.cards[0] as Extract<(typeof r.cards)[number], { kind: "analysis" }>;
    expect(card.total).toBe(25);
    expect(card.found).toBe(25);
    const withEmail = await one(b2b, "SELECT COUNT(*) AS n FROM search_people WHERE (flags & 1) != 0 AND contact_id IN (SELECT substr(value, 5) FROM json_each(?))", JSON.stringify((await core.prepare("SELECT entity_ref FROM list_items WHERE list_id = ?").bind(shared).all<{ entity_ref: string }>()).results.map((x) => x.entity_ref)));
    expect(card.completeness.find((c) => c.label === "Email on file")!.have).toBe(withEmail);
    noPersonalData(r);
    // Names of people are never in an analysis.
    const names = (await b2b.prepare("SELECT name FROM search_people LIMIT 25").all<{ name: string }>()).results.map((x) => x.name);
    expect(names.some((nm) => JSON.stringify(r).includes(nm))).toBe(false);
  });
  it("changes are proposed, not made; duplicates are prevented", async () => {
    const before = await one(core, "SELECT COUNT(*) AS n FROM lists");
    const dup = await proposeCreate(ctx(owner, "owner"), "dubai cfo prospects", "people");
    expect(dup.reply).toMatch(/already have/);
    const create = await proposeCreate(ctx(owner, "owner"), "Abu Dhabi Technology Companies", "companies");
    expect(create.cards[0]).toMatchObject({ kind: "confirm", request: { action: "list.create", kind: "companies" } });
    const ren = await proposeRename(ctx(member, "member"), "Dubai CFO prospects", "Dubai CFOs");
    expect(ren.reply).toMatch(/Only the person who created/);
    const items = (await core.prepare("SELECT entity_ref FROM list_items WHERE list_id = ? LIMIT 3").bind(shared).all<{ entity_ref: string }>()).results.map((x) => x.entity_ref);
    const add = await proposeAdd(ctx(owner, "owner"), "Dubai CFO prospects", items);
    expect(add.reply).toMatch(/already in/);
    expect(await one(core, "SELECT COUNT(*) AS n FROM lists")).toBe(before);
  });
  it("export preparation never exports, reveals or charges", async () => {
    const ledger = await one(core, "SELECT COUNT(*) AS n FROM credit_ledger");
    const r = await exportPrep(ctx(member, "member"), "people", "", [], "Dubai CFO prospects");
    expect(r.cards[0]).toMatchObject({ kind: "export", link: { href: `/app/lists/${shared}` } });
    expect((await exportPrep(ctx(member, "member"), "local", "", [], "")).reply).toMatch(/can't be exported/);
    expect(await one(core, "SELECT COUNT(*) AS n FROM credit_ledger")).toBe(ledger);
    expect(await one(core, "SELECT COUNT(*) AS n FROM exports")).toBe(0);
  });
});
