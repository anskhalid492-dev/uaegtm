// Record status (C-71) on a published synthetic batch: list membership and unlock state from the
// real reveal records. Synthetic values only.
import { beforeAll, describe, expect, it } from "vitest";
import { saveAccess, DEFAULT_ACCESS } from "@/lib/access/settings";
import { confirmReveal, previewReveal, type RevealDeps } from "@/lib/b2b/reveals";
import { grant } from "@/lib/credits/ledger";
import { changePrice } from "@/lib/credits/prices";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { addItems, createList, setSaved } from "@/lib/lists/service";
import { normalizeB2BChunk, startB2BNormalize } from "@/lib/normalize/b2b-batch";
import { b2bPublicationReadiness, publishB2BBatch } from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { generateB2B } from "@/lib/synthetic/b2b";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { recordStatus } from "./status";

const ADMIN = { email: "admin@example.com" };
let deps: RevealDeps;
let ws: string, ws2: string;
let a: Actor, m: Actor, b: Actor;
let people: string[];
let noPhone: string;
const key = () => crypto.randomUUID().replace(/-/g, "");
const hidden = new Set<string>();
const exists = async (refs: string[]) => {
  const ids = refs.filter((r) => r.startsWith("b2b:")).map((r) => r.slice(4));
  const { results } = await deps.b2b
    .prepare("SELECT contact_id AS id FROM search_people WHERE contact_id IN (SELECT value FROM json_each(?1)) AND visible = 1 UNION SELECT company_id FROM search_companies WHERE company_id IN (SELECT value FROM json_each(?1)) AND visible = 1")
    .bind(JSON.stringify(ids))
    .all<{ id: string }>();
  return new Set(results.map((r) => `b2b:${r.id}`).filter((r) => !hidden.has(r)));
};
const status = (actor: Actor, w: string, refs: unknown) => recordStatus({ core: deps.core, identity: deps.identity, exists }, actor, w, refs);

function user(core: Db & { raw: { prepare(s: string): { run(...a: unknown[]): unknown } } }, email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  core.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}

beforeAll(async () => {
  const { csv } = generateB2B({ people: 60, seed: 34 });
  const imp = await importCsvForTest(csv, { name: "Synthetic B2B status", product: "b2b" });
  const identity = createTestDb("identity");
  const contactKeys = await testContactKeys();
  const nd = { core: imp.core, b2b: imp.intake, identity, contactKeys, privacy: imp.privacy, history: memoryHistory(), actor: "test" };
  const s = await startB2BNormalize(nd, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 20; i++) if ((await normalizeB2BChunk(nd, s.batchId)).done) break;
  const ready = await b2bPublicationReadiness({ core: imp.core, b2b: imp.intake, identity, appEnv: "staging" }, s.batchId);
  await publishB2BBatch({ core: imp.core, b2b: imp.intake, identity, privacy: imp.privacy }, s.batchId, "test", ready);
  deps = { core: imp.core, b2b: imp.intake, identity, contactKeys, privacy: imp.privacy, appEnv: "staging" };
  await changePrice(imp.core, ADMIN, "b2b.email_reveal", { credits: 1, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
  await saveAccess(imp.core, { ...DEFAULT_ACCESS, revealsEnabled: true }, ADMIN);
  a = user(imp.core, "a@example.com");
  m = user(imp.core, "m@example.com");
  b = user(imp.core, "b@example.com");
  const w1 = await createWorkspace(imp.core, a, { name: "Alpha", website: null, industry: null, companySize: null, primaryUse: "sales" });
  const w2 = await createWorkspace(imp.core, b, { name: "Beta", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w1.ok || !w2.ok) throw new Error();
  ws = w1.workspace.id;
  ws2 = w2.workspace.id;
  const inv = await inviteToWorkspace(imp.core, a, ws, "m@example.com", "member");
  if (!inv.ok) throw new Error();
  await acceptInvitation(imp.core, m, { id: inv.invitation.id });
  await grant(imp.core, { workspaceId: ws, source: "admin_grant", credits: 50, expiresAt: null, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: key(), audit: ADMIN });
  const { results } = await identity.prepare("SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'work_email' ORDER BY owner_ref LIMIT 5").all<{ owner_ref: string }>();
  people = results.map((r) => r.owner_ref);
  const np = await identity
    .prepare("SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'work_email' AND owner_ref NOT IN (SELECT owner_ref FROM contact_links WHERE role = 'direct_phone') LIMIT 1")
    .first<{ owner_ref: string }>();
  noPhone = np!.owner_ref;
  // Reveal people[0]'s email in workspace Alpha only.
  const p = await previewReveal(deps, ws, { refs: [people[0]], fields: ["email"] });
  if (!p.ok) throw new Error(p.message);
  const c = await confirmReveal(deps, ws, a.userId, { refs: [people[0]], fields: ["email"] }, p.preview.quote.token, key());
  if (!c.ok) throw new Error(JSON.stringify(c));
}, 120_000);

describe("record status (C-71)", () => {
  it("unlock state comes from the workspace's own reveal records and never carries a value", async () => {
    const r = await status(a, ws, [people[0], people[1], noPhone]);
    if (!r.ok) throw new Error(r.error);
    expect(r.status[people[0]]).toMatchObject({ available: true, contact: { email: "unlocked" } });
    expect(r.status[people[1]]).toMatchObject({ available: true, contact: { email: "locked" } });
    expect(r.status[noPhone].contact?.phone).toBe("none");
    expect(JSON.stringify(r)).not.toMatch(/@/);
    // Another workspace: the same person is locked there.
    const other = await status(b, ws2, [people[0]]);
    expect(other.ok && other.status[people[0]].contact?.email).toBe("locked");
  });

  it("list membership: shared and own private lists only, without duplicates", async () => {
    const all = async (refs: string[]) => new Set(refs);
    const mine = await createList(deps.core, m, ws, { name: "Member private", kind: "people", visibility: "private" });
    const shared = await createList(deps.core, a, ws, { name: "Team list", kind: "people", visibility: "workspace" });
    if (!mine.ok || !shared.ok) throw new Error();
    expect(await addItems(deps.core, m, ws, mine.list.id, [people[2]], all)).toMatchObject({ ok: true, added: 1 });
    expect(await addItems(deps.core, a, ws, shared.list.id, [people[2], people[2]], all)).toMatchObject({ ok: true, added: 1 });
    expect(await addItems(deps.core, a, ws, shared.list.id, [people[2]], all)).toMatchObject({ ok: true, added: 0 }); // already there: no duplicate
    expect(await setSaved(deps.core, a, ws, people[2], true, all)).toMatchObject({ ok: true, saved: true });
    const forA = await status(a, ws, [people[2]]);
    expect(forA.ok && forA.status[people[2]].lists.map((l) => [l.name, l.saved])).toEqual([
      ["Saved people", true],
      ["Team list", false],
    ]);
    const forM = await status(m, ws, [people[2]]);
    expect(forM.ok && forM.status[people[2]].lists.map((l) => l.name)).toEqual(["Member private", "Team list"]);
    const forB = await status(b, ws2, [people[2]]);
    expect(forB.ok && forB.status[people[2]].lists).toEqual([]);
  });

  it("unavailable records get no status; bad input and other workspaces are refused", async () => {
    hidden.add(people[0]);
    const r = await status(a, ws, [people[0], "b2b:ct_000000000000000000000000"]);
    hidden.clear();
    expect(r.ok && r.status[people[0]]).toEqual({ available: false, lists: [], contact: null });
    expect(r.ok && r.status["b2b:ct_000000000000000000000000"].available).toBe(false);
    expect(await status(b, ws, [people[0]])).toMatchObject({ ok: false });
    expect(await status(a, ws, ["select 1"])).toMatchObject({ ok: false, status: 400 });
    expect(await status(a, ws, Array.from({ length: 101 }, (_, i) => `b2b:ct_${i.toString(16).padStart(24, "0")}`))).toMatchObject({ ok: false, status: 400 });
  });

  it("works without the identity database (lists only)", async () => {
    const r = await recordStatus({ core: deps.core, identity: undefined, exists }, a, ws, [people[0]]);
    expect(r.ok && r.status[people[0]]).toMatchObject({ available: true, contact: null });
  });
});

describe("query plans", () => {
  it("list membership probes list_items_ref per record; unlocks use the primary key", () => {
    const core = createTestDb("core");
    const plan = (sql: string) => (core.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as { detail: string }[]).map((r) => r.detail).join(" | ");
    const lists = plan(
      `SELECT li.entity_ref, l.id FROM json_each('["b2b:ct_1"]') r CROSS JOIN list_items li ON li.entity_ref = r.value JOIN lists l ON l.id = li.list_id WHERE l.workspace_id = 'w' AND l.deleted_at IS NULL`,
    );
    expect(lists).toMatch(/SEARCH li USING COVERING INDEX list_items_ref \(entity_ref=\?\)/);
    expect(lists).not.toMatch(/SCAN li\b|SCAN list_items/);
    const unlocks = plan(`SELECT u.record_id FROM json_each('["cp_1"]') j CROSS JOIN unlocks u ON u.workspace_id = 'w' AND u.product = 'identity' AND u.record_type = 'cp' AND u.record_id = j.value`);
    expect(unlocks).toMatch(/SEARCH u USING (INDEX|PRIMARY KEY|COVERING INDEX) sqlite_autoindex_unlocks/);
  });
});
