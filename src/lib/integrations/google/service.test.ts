// Sheets service entry points re-check membership before anything else (release audit 2026-12-20).
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { createWorkspace } from "@/lib/workspaces/service";
import { pickedSpreadsheet, type SheetsServiceDeps } from "./service";

describe("pickedSpreadsheet", () => {
  it("refuses people who aren't members before reading the pick or calling Google", async () => {
    const db = createTestDb("core");
    const at = new Date().toISOString();
    for (const id of ["u1", "u2"]) db.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'P', ?, 1, ?, ?)`).run(id, `${id}@example.com`, at, at);
    const w = await createWorkspace(db, { userId: "u1", email: "u1@example.com", emailVerified: true }, { name: "Alpha", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w.ok) throw new Error(w.error);
    const untouched = () => {
      throw new Error("must not be reached");
    };
    const deps = { core: db, kv: { get: untouched }, enqueue: untouched } as unknown as SheetsServiceDeps;
    const outsider = { userId: "u2", email: "u2@example.com", emailVerified: true };
    expect(await pickedSpreadsheet(deps, outsider, w.workspace.id, `pk_${"a".repeat(32)}`)).toMatchObject({ ok: false, code: "not_found" });
  });
});
