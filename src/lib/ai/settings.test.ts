import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { changeAi, decryptKey, encryptKey, getAiSettings, recordTest, viewOf } from "./settings";

const b64 = (n: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(n)));
const env = { AI_CONFIG_KEY_1: b64(7) };
const admin = { email: "admin@example.com", ip: "203.0.113.1" };
const OPENAI_KEY = "sk-test-0123456789abcdefghijklmnop";
const GEMINI_KEY = "AIzaTest0123456789abcdefghijklmnop";

describe("AI settings (C-70)", () => {
  it("defaults to everything off", async () => {
    const s = await getAiSettings(createTestDb());
    expect(s.active).toBeNull();
    expect(s.providers.openai.enabled).toBe(false);
    expect(s.limits).toEqual({ perUserPerDay: 50, perWorkspacePerDay: 200 });
  });

  it("stores keys only encrypted, never in the admin view or the audit log", async () => {
    const db = createTestDb();
    expect(await changeAi(db, env, admin, { action: "set_key", provider: "openai", apiKey: OPENAI_KEY })).toEqual({ ok: true });
    const row = db.raw.prepare("SELECT value FROM app_settings WHERE key = 'ai_settings'").get() as { value: string };
    expect(row.value).not.toContain(OPENAI_KEY);
    const audit = db.raw.prepare("SELECT detail FROM admin_audit_log WHERE action = 'ai.key_set'").all() as { detail: string }[];
    expect(audit).toHaveLength(1);
    expect(audit[0].detail).not.toContain(OPENAI_KEY);
    const s = await getAiSettings(db);
    const view = JSON.stringify(viewOf(s, { ok: true }));
    expect(view).not.toContain(OPENAI_KEY);
    expect(view).not.toContain(s.providers.openai.key!.enc);
    expect(viewOf(s, { ok: true }).providers.openai.keySet).toBe(true);
    expect(await decryptKey(env, s, "openai")).toBe(OPENAI_KEY);
  });

  it("fails closed without the encryption secret, or with the wrong one", async () => {
    const db = createTestDb();
    expect(await changeAi(db, {}, admin, { action: "set_key", provider: "openai", apiKey: OPENAI_KEY })).toMatchObject({ ok: false, error: expect.stringContaining("AI_CONFIG_KEY_1") });
    await changeAi(db, env, admin, { action: "set_key", provider: "gemini", apiKey: GEMINI_KEY });
    const s = await getAiSettings(db);
    expect(await decryptKey({}, s, "gemini")).toBeNull();
    expect(await decryptKey({ AI_CONFIG_KEY_1: b64(9) }, s, "gemini")).toBeNull();
  });

  it("binds a ciphertext to its provider", async () => {
    const e = await encryptKey(env, "openai", OPENAI_KEY);
    if ("error" in e) throw new Error(e.error);
    const s = await getAiSettings(createTestDb());
    s.providers.gemini.key = { ...e, setAt: "x", setBy: "y" };
    expect(await decryptKey(env, s, "gemini")).toBeNull();
  });

  it("checks keys, models and the active provider", async () => {
    const db = createTestDb();
    expect((await changeAi(db, env, admin, { action: "set_key", provider: "openai", apiKey: "abc" })).ok).toBe(false);
    expect((await changeAi(db, env, admin, { action: "set_key", provider: "openai", apiKey: "pk-0123456789abcdefghijklmnop" })).ok).toBe(false);
    expect((await changeAi(db, env, admin, { action: "provider", provider: "openai", enabled: true, model: "gpt-x" })).ok).toBe(false); // no key yet
    await changeAi(db, env, admin, { action: "set_key", provider: "openai", apiKey: OPENAI_KEY });
    expect((await changeAi(db, env, admin, { action: "provider", provider: "openai", enabled: true, model: "bad model; drop" })).ok).toBe(false);
    expect((await changeAi(db, env, admin, { action: "activate", provider: "openai" })).ok).toBe(false); // not on yet
    expect((await changeAi(db, env, admin, { action: "provider", provider: "openai", enabled: true, model: "gpt-x" })).ok).toBe(true);
    expect((await changeAi(db, env, admin, { action: "activate", provider: "openai" })).ok).toBe(true);
    expect((await changeAi(db, env, admin, { action: "activate", provider: "gemini" })).ok).toBe(false); // only a ready provider
    // Switching the active provider off (or removing its key) leaves no active provider: no fallback.
    await changeAi(db, env, admin, { action: "clear_key", provider: "openai" });
    const s = await getAiSettings(db);
    expect(s.active).toBeNull();
    expect(s.providers.openai.enabled).toBe(false);
  });

  it("validates limits and records tests", async () => {
    const db = createTestDb();
    expect((await changeAi(db, env, admin, { action: "limits", perUserPerDay: -1, perWorkspacePerDay: 10 })).ok).toBe(false);
    expect((await changeAi(db, env, admin, { action: "limits", perUserPerDay: 1.5, perWorkspacePerDay: 10 })).ok).toBe(false);
    expect((await changeAi(db, env, admin, { action: "limits", perUserPerDay: 5, perWorkspacePerDay: 10 })).ok).toBe(true);
    expect((await getAiSettings(db)).limits).toEqual({ perUserPerDay: 5, perWorkspacePerDay: 10 });
    await recordTest(db, admin, "gemini", { at: "2026-12-18T00:00:00.000Z", ok: true, message: "Connected." });
    const s = await getAiSettings(db);
    expect(s.providers.gemini.lastTest?.ok).toBe(true);
    expect(s.providers.gemini.lastSuccessAt).toBe("2026-12-18T00:00:00.000Z");
  });

  it("treats unreadable stored settings as off", async () => {
    const db = createTestDb();
    db.raw.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES ('ai_settings', ?, 'x', 'y')").run(JSON.stringify({ active: "claude", providers: 7 }));
    expect((await getAiSettings(db)).active).toBeNull();
  });
});
