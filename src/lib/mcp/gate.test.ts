// The check in front of every MCP tool call (src/lib/mcp/context.ts), on the real migrations.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { PRESETS, saveLaunchControls, type LaunchControls } from "@/lib/launch/controls";
import { runAction } from "@/lib/workspaces/actions";
import type { Actor } from "@/lib/workspaces/model";
import { gate, ToolRefusal } from "./context";
import { DEFAULT_MCP_SETTINGS, mcpEnvironmentAllowed, saveMcpSettings } from "./settings";

let db: ReturnType<typeof createTestDb>;
const open: LaunchControls = { status: "public", ...PRESETS.public, googleSignIn: true, magicLinkSignIn: true, maintenance: false };
const ADMIN = { email: "ops@uaegtm.example" };
const kvStore = new Map<string, string>();
const KV = { get: async (k: string) => kvStore.get(k) ?? null, put: async (k: string, v: string) => void kvStore.set(k, v) } as unknown as KVNamespace;

function user(email: string): Actor {
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, '', ?, 1, ?, ?)`).run(`u-${email}`, email, now, now);
  return { userId: `u-${email}`, email, emailVerified: true };
}

async function setup() {
  const a = user("ava@x.ae");
  const r = (await runAction(db, a, { action: "create_workspace", workspace: { name: "Ava Co", primaryUse: "sales" } }, { controls: open, sessionCreatedAt: new Date().toISOString(), sendInvitation: vi.fn() })) as unknown as { workspaceId: string };
  const at = new Date().toISOString();
  db.raw.prepare("INSERT INTO mcp_connections (id, grant_id, user_id, workspace_id, client_id, client_name, client_kind, scopes, created_at) VALUES ('mcpc_1', 'g1', ?, ?, 'c', 'Test', 'claude', '[\"uaegtm.read\"]', ?)").run(a.userId, r.workspaceId, at);
  return { a, ws: r.workspaceId, p: { userId: a.userId, workspaceId: r.workspaceId, connectionId: "mcpc_1", scopes: ["uaegtm.read"], clientId: "c" } };
}
const refusal = async (f: Promise<unknown>) => {
  try {
    await f;
    return "passed";
  } catch (e) {
    if (e instanceof ToolRefusal) return e.code;
    throw e;
  }
};

beforeEach(async () => {
  db = createTestDb("core");
  kvStore.clear();
  await saveLaunchControls(db, open, ADMIN);
  await saveMcpSettings(db, ADMIN, { ...DEFAULT_MCP_SETTINGS, enabled: true, callsPerMinute: 3 }, "Turn on for the tests");
});

describe("MCP gate", () => {
  it("lets a live connection through with the role from the database", async () => {
    const { p } = await setup();
    const m = await gate({ APP_ENV: "staging", DB: db, KV }, p, "search_people", "uaegtm.read");
    expect(m.role).toBe("owner");
    expect(m.workspaceId).toBe(p.workspaceId);
  });

  it("refuses: switched off, revoked, tampered identity, tool off, missing scope", async () => {
    const { p } = await setup();
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "reveal_person_phone", "uaegtm.reveal"))).toBe("insufficient_scope");
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, { ...p, workspaceId: "ws-other" }, "search_people", "uaegtm.read"))).toBe("connection_revoked");
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, { ...p, userId: "u-someone" }, "search_people", "uaegtm.read"))).toBe("connection_revoked");
    await saveMcpSettings(db, ADMIN, { ...DEFAULT_MCP_SETTINGS, enabled: true, allowedTools: ["search_companies"] }, "Only companies for now");
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "search_people", "uaegtm.read"))).toBe("tool_disabled");
    db.raw.prepare("UPDATE mcp_connections SET status = 'revoked', revoked_at = ? WHERE id = 'mcpc_1'").run(new Date().toISOString());
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "search_companies", "uaegtm.read"))).toBe("connection_revoked");
    await saveMcpSettings(db, ADMIN, DEFAULT_MCP_SETTINGS, "Turn off for the tests");
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "search_companies", "uaegtm.read"))).toBe("mcp_disabled");
  });

  it("is locked to staging and development in code, whatever the admin switch says", async () => {
    const { p } = await setup();
    // setup() switched MCP on; production (or a missing APP_ENV) still refuses before anything else.
    expect(await refusal(gate({ APP_ENV: "production", DB: db }, p, "search_people", "uaegtm.read"))).toBe("mcp_disabled");
    expect(await refusal(gate({ DB: db }, p, "search_people", "uaegtm.read"))).toBe("mcp_disabled");
    expect((await gate({ APP_ENV: "development", DB: db }, p, "search_people", "uaegtm.read")).workspaceId).toBe(p.workspaceId);
    expect(mcpEnvironmentAllowed("production")).toBe(false);
  });

  it("follows launch controls, membership and workspace status", async () => {
    const { p, ws } = await setup();
    await saveLaunchControls(db, { ...open, maintenance: true }, ADMIN);
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "search_people", "uaegtm.read"))).toBe("maintenance");
    await saveLaunchControls(db, { ...open, customerSignIn: false }, ADMIN);
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "search_people", "uaegtm.read"))).toBe("access_closed");
    await saveLaunchControls(db, open, ADMIN);
    db.raw.prepare("UPDATE workspaces SET status = 'suspended' WHERE id = ?").run(ws);
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, p, "search_people", "uaegtm.read"))).toBe("workspace_unavailable");
    db.raw.prepare("UPDATE workspaces SET status = 'active' WHERE id = ?").run(ws);
    // A member's connection stops working once they leave the workspace.
    const m = user("milo@x.ae");
    const at = new Date().toISOString();
    db.raw.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)").run(ws, m.userId, at);
    db.raw.prepare("INSERT INTO mcp_connections (id, grant_id, user_id, workspace_id, client_id, client_name, client_kind, scopes, created_at) VALUES ('mcpc_2', 'g2', ?, ?, 'c', 'Test', 'claude', '[\"uaegtm.read\"]', ?)").run(m.userId, ws, at);
    const pm = { ...p, userId: m.userId, connectionId: "mcpc_2" };
    expect((await gate({ APP_ENV: "staging", DB: db }, pm, "search_people", "uaegtm.read")).role).toBe("member");
    db.raw.prepare("DELETE FROM workspace_members WHERE user_id = ?").run(m.userId);
    expect(await refusal(gate({ APP_ENV: "staging", DB: db }, pm, "search_people", "uaegtm.read"))).toBe("no_access");
  });

  it("limits calls per connection per minute", async () => {
    const { p } = await setup();
    for (let i = 0; i < 3; i++) await gate({ APP_ENV: "staging", DB: db, KV }, p, "search_people", "uaegtm.read");
    expect(await refusal(gate({ APP_ENV: "staging", DB: db, KV }, p, "search_people", "uaegtm.read"))).toBe("rate_limited");
  });
});
