import { getMigrations } from "better-auth/db/migration";
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { dbGate } from "@/lib/launch/gate";
import { authOptions } from "./options";

const deps = {
  baseURL: "https://uaegtm.com",
  secret: "x".repeat(40),
  production: true,
  google: { clientId: "id", clientSecret: "secret" },
  turnstileSecret: "t",
  sendMagicLink: async () => undefined,
};

describe("customer auth schema (C-38)", () => {
  it("our migrations contain exactly what Better Auth needs (no drift)", async () => {
    const db = createTestDb("core");
    const m = await getMigrations(authOptions({ ...deps, database: db.raw, gate: dbGate(db, { APP_ENV: "staging" }) }));
    expect(m.toBeCreated.map((t) => t.table)).toEqual([]);
    expect(m.toBeAdded.map((t) => t.table)).toEqual([]);
  });

  it("deleting a user removes their sessions and linked accounts", () => {
    const { raw } = createTestDb("core");
    const now = new Date().toISOString();
    raw.prepare(`insert into "user" (id, name, email, emailVerified, createdAt, updatedAt) values ('u1','A','a@example.com',1,?,?)`).run(now, now);
    raw.prepare(`insert into "session" (id, expiresAt, token, createdAt, updatedAt, userId) values ('s1',?, 't1', ?, ?, 'u1')`).run(now, now, now);
    raw.prepare(`insert into "account" (id, accountId, providerId, userId, createdAt, updatedAt) values ('a1','g1','google','u1',?,?)`).run(now, now);
    raw.prepare(`delete from "user" where id = 'u1'`).run();
    expect(raw.prepare(`select count(*) n from "session"`).get()).toEqual({ n: 0 });
    expect(raw.prepare(`select count(*) n from "account"`).get()).toEqual({ n: 0 });
  });
});
