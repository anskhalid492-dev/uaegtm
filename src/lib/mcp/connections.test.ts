// MCP connections on the real migrations (node:sqlite): consent records one connection per app +
// person + workspace, reconnecting replaces only the same workspace's connection, customers and admins
// revoke (row first, then the grant), the call log and usage statistics, and isolation.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { PRESETS, type LaunchControls } from "@/lib/launch/controls";
import { runAction } from "@/lib/workspaces/actions";
import type { Actor } from "@/lib/workspaces/model";
import { adminConnections, adminRevoke, connectionsFor, customerRevoke, mcpStats } from "./connections";
import { decideConsent, type ConsentEnv } from "./consent";
import { logCall } from "./context";
import { saveMcpSettings, DEFAULT_MCP_SETTINGS } from "./settings";

let db: ReturnType<typeof createTestDb>;
const open: LaunchControls = { status: "public", ...PRESETS.public, googleSignIn: true, magicLinkSignIn: true, maintenance: false };
const deps = { controls: open, sessionCreatedAt: new Date().toISOString(), sendInvitation: vi.fn(async () => {}) };
const ADMIN = { email: "ops@uaegtm.example" };

function user(email: string): Actor {
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, '', ?, 1, ?, ?)`).run(`u-${email}`, email, now, now);
  return { userId: `u-${email}`, email, emailVerified: true };
}
async function workspace(owner: Actor, name: string) {
  const r = (await runAction(db, owner, { action: "create_workspace", workspace: { name, primaryUse: "sales" } }, deps)) as unknown as { workspaceId: string };
  return r.workspaceId;
}

/** A stand-in for the OAuth library's helpers: grants live in a Map. */
function fakeApi(client = { clientId: "client-1", clientName: "Test Assistant", redirectHost: "claude.ai" }) {
  const grants = new Map<string, { userId: string; metadata: Record<string, unknown> }>();
  let n = 0;
  const api = {
    approveConsent: vi.fn(async (_r: Request, _h: string, o: { scope: string[] }) => ({ request: { clientId: client.clientId, scope: o.scope }, headers: new Headers() })),
    denyConsent: vi.fn(async () => ({ headers: new Headers({ Location: "https://claude.ai/cb?error=access_denied" }) })),
    describeConsent: vi.fn(async () => ({ clientId: client.clientId, clientName: client.clientName, redirectHost: client.redirectHost, redirectIsLoopback: false })),
    completeAuthorization: vi.fn(async (o: { userId: string; metadata: Record<string, unknown> }) => {
      grants.set(`g${++n}`, { userId: o.userId, metadata: o.metadata });
      return { redirectTo: "https://claude.ai/api/mcp/auth_callback?code=c&state=s&iss=x" };
    }),
    listUserGrants: vi.fn(async (userId: string) => ({ items: [...grants].filter(([, g]) => g.userId === userId).map(([id, g]) => ({ id, metadata: g.metadata })) })),
    revokeGrant: vi.fn(async (id: string) => void grants.delete(id)),
  };
  return { api, grants, helpers: api as unknown as OAuthHelpers };
}
const form = (o: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x);
  return new Request("http://localhost/oauth/authorize", { method: "POST", body: f });
};
const env = (helpers: OAuthHelpers) => ({ DB: db, MCP_OAUTH: helpers }) as unknown as ConsentEnv;

beforeEach(async () => {
  db = createTestDb("core");
  await saveMcpSettings(db, ADMIN, { ...DEFAULT_MCP_SETTINGS, enabled: true }, "Turn on for the tests");
});

describe("consent", () => {
  it("records one connection for the chosen workspace and refuses workspaces the person isn't in", async () => {
    const ava = user("ava@x.ae");
    const omar = user("omar@x.ae");
    const wsA = await workspace(ava, "Ava Co");
    const wsO = await workspace(omar, "Omar Co");
    const { api, helpers } = fakeApi();
    const refused = await decideConsent(helpers, form({ handle: "h", decision: "approve", workspace: wsO, scope: ["uaegtm.read"] }), db, ava);
    expect(refused.status).toBe(403);
    expect(api.completeAuthorization).not.toHaveBeenCalled();

    const ok = await decideConsent(helpers, form({ handle: "h", decision: "approve", workspace: wsA, scope: ["uaegtm.lists", "uaegtm.admin"] }), db, ava);
    expect(ok.status).toBe(302);
    expect(ok.headers.get("Location")).toMatch(/^https:\/\/claude\.ai\//);
    const call = api.completeAuthorization.mock.calls[0][0] as unknown as { scope: string[]; props: Record<string, string>; revokeExistingGrants: boolean };
    expect(call.scope.sort()).toEqual(["uaegtm.lists", "uaegtm.read"]); // read always; unknown scopes dropped
    expect(call.props).toMatchObject({ userId: ava.userId, workspaceId: wsA });
    expect(call.revokeExistingGrants).toBe(false);
    const rows = await adminConnections(db, "");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ workspace_id: wsA, client_kind: "claude", status: "active", client_name: "Test Assistant" });
    expect(db.raw.prepare("SELECT grant_id FROM mcp_connections").get()).toEqual({ grant_id: "g1" });
    expect(db.raw.prepare("SELECT action FROM workspace_events WHERE workspace_id = ? AND action = 'integration.mcp_connected'").all(wsA)).toHaveLength(1);
  });

  it("deny never records anything; switched off refuses", async () => {
    const ava = user("ava@x.ae");
    const ws = await workspace(ava, "Ava Co");
    const { api, helpers } = fakeApi();
    const r = await decideConsent(helpers, form({ handle: "h", decision: "deny", workspace: ws }), db, ava);
    expect(r.status).toBe(302);
    expect(api.denyConsent).toHaveBeenCalled();
    await saveMcpSettings(db, ADMIN, DEFAULT_MCP_SETTINGS, "Turn off for the tests");
    expect((await decideConsent(helpers, form({ handle: "h", decision: "approve", workspace: ws }), db, ava)).status).toBe(403);
    expect(await adminConnections(db, "")).toHaveLength(0);
  });

  it("reconnecting the same app to the same workspace replaces it; another workspace keeps its connection", async () => {
    const ava = user("ava@x.ae");
    const ws1 = await workspace(ava, "Ava One");
    const ws2 = await workspace(ava, "Ava Two");
    const { api, grants, helpers } = fakeApi();
    for (const ws of [ws1, ws2, ws1]) await decideConsent(helpers, form({ handle: "h", decision: "approve", workspace: ws }), db, ava);
    const rows = await adminConnections(db, "");
    expect(rows.filter((r) => r.status === "active").map((r) => r.workspace_name).sort()).toEqual(["Ava One", "Ava Two"]);
    expect(rows.filter((r) => r.status === "revoked")).toHaveLength(1);
    expect(rows.find((r) => r.status === "revoked")).toMatchObject({ workspace_name: "Ava One", revoked_by: "system:reconnected" });
    expect(api.revokeGrant).toHaveBeenCalledTimes(1);
    expect(grants.size).toBe(2);
  });
});

describe("revocation, usage and isolation", () => {
  async function connected() {
    const owner = user("owner@x.ae");
    const member = user("member@x.ae");
    const ws = await workspace(owner, "Team Co");
    db.raw.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)").run(ws, member.userId, new Date().toISOString());
    const f = fakeApi();
    await decideConsent(f.helpers, form({ handle: "h", decision: "approve", workspace: ws }), db, owner);
    await decideConsent(f.helpers, form({ handle: "h", decision: "approve", workspace: ws }), db, member);
    const rows = await adminConnections(db, "active");
    const id = (u: Actor) => rows.find((r) => r.user_id === u.userId)!.id;
    return { owner, member, ws, f, ownerConn: id(owner), memberConn: id(member) };
  }

  it("members see and disconnect only their own; owners see and disconnect everyone's", async () => {
    const { owner, member, ws, f, ownerConn, memberConn } = await connected();
    expect((await connectionsFor(db, member, ws)).rows.map((r) => r.id)).toEqual([memberConn]);
    expect((await connectionsFor(db, owner, ws)).rows).toHaveLength(2);
    expect(await customerRevoke(db, env(f.helpers), member, ws, ownerConn)).toMatchObject({ ok: false, status: 403 });
    expect(await customerRevoke(db, env(f.helpers), member, ws, memberConn)).toMatchObject({ ok: true });
    expect(await customerRevoke(db, env(f.helpers), owner, ws, ownerConn)).toMatchObject({ ok: true });
    expect(await adminConnections(db, "active")).toHaveLength(0);
    expect(f.api.revokeGrant).toHaveBeenCalledTimes(2);
    expect(db.raw.prepare("SELECT COUNT(*) AS n FROM workspace_events WHERE action = 'integration.mcp_disconnected'").get()).toEqual({ n: 2 });
    // A stranger, or another workspace id, gets not found.
    const stranger = user("s@y.ae");
    const other = await workspace(stranger, "Other Co");
    expect(await customerRevoke(db, env(f.helpers), stranger, other, ownerConn)).toMatchObject({ ok: false, status: 404 });
    expect((await connectionsFor(db, stranger, ws)).rows).toHaveLength(0);
  });

  it("admin revocation needs a reason and is audited; a revoked row stays revoked even if the grant call fails", async () => {
    const { f, ownerConn } = await connected();
    expect(await adminRevoke(db, env(f.helpers), ADMIN, ownerConn, "short")).toMatchObject({ ok: false, status: 400 });
    f.api.revokeGrant.mockRejectedValueOnce(new Error("KV down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await adminRevoke(db, env(f.helpers), ADMIN, ownerConn, "Abuse report 4411 from the customer")).toMatchObject({ ok: true });
    expect((await adminConnections(db, "revoked")).map((r) => r.id)).toContain(ownerConn);
    const audit = db.raw.prepare("SELECT actor, action, detail FROM admin_audit_log WHERE action = 'mcp.connection_revoked'").all() as { actor: string; detail: string }[];
    expect(audit).toHaveLength(1);
    expect(JSON.parse(audit[0].detail)).toMatchObject({ connectionId: ownerConn, reason: "Abuse report 4411 from the customer" });
    expect(await adminRevoke(db, env(f.helpers), ADMIN, "mcpc_00000000-0000-4000-8000-000000000000", "No such connection here")).toMatchObject({ ok: false, status: 404 });
  });

  it("logs each call with ids and counts only, and the statistics add up", async () => {
    const { owner, ws, ownerConn } = await connected();
    const p = { userId: owner.userId, workspaceId: ws, connectionId: ownerConn, scopes: ["uaegtm.read"], clientId: "client-1" };
    await logCall(db, p, "search_people", "search", { ok: true, records: 10 });
    await logCall(db, p, "reveal_person_phone", "reveal", { ok: true, credits: 2, records: 1 });
    await logCall(db, p, "reveal_person_email", "reveal", { ok: false, code: "insufficient_credits" });
    await logCall(db, { ...p, connectionId: "mcpc_unknown" }, "search_people", "search", { ok: true }); // unknown connection: not logged
    const s = await mcpStats(db);
    expect(s).toMatchObject({ activeConnections: 2, totalCalls: 3, calls7d: 3, errors7d: 1 });
    expect(s.byCategory7d.find((c) => c.category === "reveal")).toMatchObject({ calls: 2, errors: 1, credits: 2 });
    expect(s.byWorkspace7d[0]).toMatchObject({ workspace_id: ws, calls: 3, credits: 2 });
    const cols = Object.keys(db.raw.prepare("SELECT * FROM mcp_tool_calls LIMIT 1").get() as object);
    expect(cols.sort()).toEqual(["category", "connection_id", "created_at", "credits", "error_code", "id", "ok", "record_count", "tool", "user_id", "workspace_id"]);
    expect((await adminConnections(db, "active")).find((r) => r.id === ownerConn)?.last_used_at).toBeTruthy();
  });
});
