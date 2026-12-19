// Lead rules on the real Cloudflare D1 engine (core migrations as the build applies them): one lead per
// workspace and record under concurrent tracking, owner-must-be-member triggers, unassign on leave,
// and versioned updates. Run: npm run test:d1.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { addItems, createList } from "@/lib/lists/service";
import { createWorkspace } from "@/lib/workspaces/service";
import { listLeads, trackLeads, updateLeads } from "./service";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-leads-d1-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>;
let db: Db;
let n = 0;
const ct = (i: number) => `b2b:ct_${i.toString(16).padStart(24, "0")}`;

async function person() {
  const id = `lead-user-${++n}`;
  const at = new Date().toISOString();
  await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Tester', ?, 1, ?, ?)`).bind(id, `${id}@example.com`, at, at).run();
  return { userId: id, email: `${id}@example.com`, emailVerified: true };
}

beforeAll(async () => {
  const cfg = join(dir, "wrangler.json");
  writeFileSync(
    cfg,
    JSON.stringify({
      name: "uaegtm-leads-d1-test",
      compatibility_date: "2026-12-01",
      d1_databases: [{ binding: "DB", database_name: "leads-d1-test", database_id: "00000000-0000-4000-8000-000000000010", migrations_dir: join(ROOT, "migrations/core") }],
    }),
  );
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], {
    cwd: ROOT,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    stdio: "pipe",
  });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  db = (proxy.env as { DB: unknown }).DB as Db;
});
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("leads on D1", () => {
  it("concurrent tracking of the same records makes one lead each; triggers guard owners", async () => {
    const owner = await person();
    const w = await createWorkspace(db, owner, { name: "Leads D1", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w.ok) throw new Error(w.error);
    const ws = w.workspace.id;
    const l = await createList(db, owner, ws, { name: "Team", kind: "people", visibility: "workspace" });
    if (!l.ok) throw new Error(l.error);
    await addItems(db, owner, ws, l.list.id, [ct(1), ct(2), ct(3)], async (r) => new Set(r));
    const runs = await Promise.all([1, 2, 3, 4].map(() => trackLeads(db, owner, ws, [ct(1), ct(2), ct(3)])));
    expect(runs.every((r) => r.ok)).toBe(true);
    expect(runs.reduce((s, r) => s + (r.ok ? r.tracked : 0), 0)).toBe(3);
    const c = await db.prepare("SELECT COUNT(*) AS n FROM leads WHERE workspace_id = ?").bind(ws).first<{ n: number }>();
    expect(c?.n).toBe(3);

    // The database itself refuses an owner from outside the workspace.
    const outsider = await person();
    const id = runs[0].ok ? runs[0].leadIds[0] : "";
    await expect(db.prepare("UPDATE leads SET owner_id = ? WHERE id = ?").bind(outsider.userId, id).run()).rejects.toThrow(/lead_owner_not_member/);

    // Concurrent versioned changes: exactly one wins, the other is told it changed.
    const seen = await listLeads(db, owner, ws, {}, "2026-12-19");
    const v = seen.ok ? Object.fromEntries(seen.leads.map((x) => [x.id, x.version])) : {};
    const [a, b] = await Promise.all([updateLeads(db, owner, ws, [id], { status: "won" }, v), updateLeads(db, owner, ws, [id], { status: "lost" }, v)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect([a, b].find((r) => !r.ok)).toMatchObject({ status: 409 });

    // Leaving the workspace unassigns (trigger on workspace_members).
    const mate = await person();
    await db.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)").bind(ws, mate.userId, new Date().toISOString()).run();
    expect(await updateLeads(db, owner, ws, [id], { ownerId: mate.userId })).toMatchObject({ ok: true });
    await db.prepare("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?").bind(ws, mate.userId).run();
    const after = await db.prepare("SELECT owner_id FROM leads WHERE id = ?").bind(id).first<{ owner_id: string | null }>();
    expect(after?.owner_id).toBeNull();
  });
});
