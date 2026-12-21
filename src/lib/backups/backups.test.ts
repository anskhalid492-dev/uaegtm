import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { listAudit } from "../audit/log";
import { createTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { withSecurityHeaders } from "../security-headers";
import { applyRetention, backupKey, copyDump, createRun, exportDatabase, failureEmail, getRun, listRuns, markFailed, markSucceeded, recentFailures, type BackupBucket, type HasherFactory } from "./backup";
import { backupConfig, databaseIds } from "./config";
import type { D1Api, ExportPoll, ImportPoll } from "./d1-api";
import { createDrill, emptyDatabase, finishDrill, listDrills, startImport, verifyCounts, waitForImport } from "./drill";
import { InsertCounter } from "./dump";
import { backupNotificationSource } from "./notifications";
import { getBackupSettings, saveBackupSettings, validateBackupSettings } from "./settings";

const enc = new TextEncoder();
const nodeHasher: HasherFactory = (alg) => {
  const h = createHash(alg === "MD5" ? "md5" : "sha256");
  return { update: (c) => void h.update(c), hex: async () => h.digest("hex") };
};
const bufferBody = async (s: ReadableStream<Uint8Array>) => new Uint8Array(await new Response(s).arrayBuffer());

function memBucket() {
  const objects = new Map<string, Uint8Array>();
  const bucket: BackupBucket & { objects: typeof objects } = {
    objects,
    async put(key, value) {
      objects.set(key, value instanceof Uint8Array ? value : typeof value === "string" ? enc.encode(value) : await bufferBody(value));
    },
    async get(key) {
      const o = objects.get(key);
      return o ? { body: new Response(o.slice()).body!, size: o.length } : null;
    },
    async delete(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) objects.delete(k);
    },
  };
  return bucket;
}

// A dump shaped like D1's export: schema, INSERTs (one with a newline inside a value), internal tables.
const DUMP = [
  "PRAGMA defer_foreign_keys=TRUE;",
  'CREATE TABLE "people" (id INTEGER PRIMARY KEY, name TEXT);',
  "INSERT INTO \"people\" VALUES(1,'Aji');",
  "INSERT INTO \"people\" VALUES(2,'Line one\nINSERT INTO not_a_row');",
  "INSERT INTO \"people\" VALUES(3,'دبي، it''s');",
  "CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY, name TEXT);",
  "INSERT INTO d1_migrations VALUES(1,'0001_init.sql');",
  'CREATE TABLE "odd ""name""" (x);',
  'INSERT INTO "odd ""name""" VALUES(1);',
  "INSERT INTO sqlite_sequence VALUES('people',3);",
  "",
].join("\n");

let core: Db;
beforeEach(() => {
  core = createTestDb("core");
});


/** Behaves like Workers' fetch: throws when called with any `this` other than the global (e.g. deps.fetchFn()). */
function workersLike(f: typeof fetch): typeof fetch {
  return function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation: function called with incorrect `this` reference.");
    return f(input, init);
  } as typeof fetch;
}

describe("dump row counting", () => {
  it("counts INSERTs per table however the stream is chunked, ignoring internal tables", () => {
    const expected = { people: 3, d1_migrations: 1, 'odd "name"': 1 };
    for (const size of [1, 3, 7, 64, 10_000]) {
      const c = new InsertCounter();
      for (let i = 0; i < DUMP.length; i += size) c.push(DUMP.slice(i, i + size));
      // "INSERT INTO not_a_row" sits inside a quoted value with a line break: not a statement.
      expect(c.end()).toEqual(expected);
    }
  });
});

describe("export and copy", () => {
  it("polls until the export completes and returns the download link", async () => {
    const calls: Array<string | undefined> = [];
    const steps: ExportPoll[] = [{ status: "active", bookmark: "b1" }, { status: "active", bookmark: "b1" }, { status: "complete", signedUrl: "https://dl/x.sql" }];
    const api = { exportStep: async (_id: string, bm?: string) => (calls.push(bm), steps.shift()!) } as unknown as D1Api;
    expect(await exportDatabase(api, "db", { sleep: async () => undefined })).toBe("https://dl/x.sql");
    expect(calls).toEqual([undefined, "b1", "b1"]);
    const failing = { exportStep: async () => ({ status: "error", error: "boom" }) } as unknown as D1Api;
    await expect(exportDatabase(failing, "db")).rejects.toThrow(/boom/);
  });

  it("calls fetch like Workers requires (no method call on deps)", async () => {
    const bad = workersLike((async () => new Response("x")) as unknown as typeof fetch);
    const deps = { fetchFn: bad };
    expect(() => deps.fetchFn("u")).toThrow(/Illegal invocation/); // the bug that failed staging on 2026-12-13
  });

  it("streams the dump into storage with checksum, size and row counts", async () => {
    const bucket = memBucket();
    const bytes = enc.encode(DUMP);
    const fetchFn = (async () => new Response(bytes, { headers: { "content-length": String(bytes.length) } })) as unknown as typeof fetch;
    const r = await copyDump({ fetchFn: workersLike(fetchFn), bucket, hasher: nodeHasher, body: bufferBody }, "https://dl/x.sql", "backups/k.sql");
    expect(r.sizeBytes).toBe(bytes.length);
    expect(r.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
    expect(r.tables.people).toBe(3);
    expect(new TextDecoder().decode(bucket.objects.get("backups/k.sql"))).toBe(DUMP);
  });

  it("refuses incomplete or failed downloads", async () => {
    const bucket = memBucket();
    const short = (async () => new Response(enc.encode("abc"), { headers: { "content-length": "10" } })) as unknown as typeof fetch;
    await expect(copyDump({ fetchFn: short, bucket, hasher: nodeHasher, body: bufferBody }, "u", "k")).rejects.toThrow(/incomplete/);
    const failed = (async () => new Response("no", { status: 403 })) as unknown as typeof fetch;
    await expect(copyDump({ fetchFn: failed, bucket, hasher: nodeHasher, body: bufferBody }, "u", "k")).rejects.toThrow(/HTTP 403/);
  });
});

describe("runs, retention and alerts", () => {
  it("records success and failure with audit entries", async () => {
    const ok = await createRun(core, "core", "manual", "a@b.co");
    await markSucceeded(core, ok, { r2Key: "k1", sizeBytes: 10, sha256: "a".repeat(64), tables: { people: 3 } });
    const bad = await createRun(core, "b2b", "scheduled", "system");
    await markFailed(core, bad, "Export failed: boom");
    expect(await getRun(core, ok)).toMatchObject({ status: "succeeded", tables: { people: 3 } });
    expect(await getRun(core, bad)).toMatchObject({ status: "failed", error: "Export failed: boom" });
    expect((await recentFailures(core, "2000-01-01")).map((r) => r.id)).toEqual([bad]);
    const actions = (await listAudit(core)).rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["backup.succeeded", "backup.failed"]));
    const notes = await backupNotificationSource(core).list();
    expect(notes).toMatchObject([{ level: "error", title: "Backup failed: B2B Intelligence", href: "/admin/backups" }]);
    expect(failureEmail("production", (await listRuns(core)).filter((r) => r.status === "failed"), "https://x/admin/backups").subject).toBe("UAEGTM production: 1 database backup failed");
  });

  it("deletes files past retention but always keeps the 2 newest per database", async () => {
    const bucket = memBucket();
    const now = new Date("2026-12-31T00:00:00Z");
    for (let day = 1; day <= 6; day++) {
      const id = await createRun(core, "core", "scheduled", "system");
      const at = `2026-11-0${day}T22:00:00.000Z`;
      await core.prepare("UPDATE backup_runs SET started_at = ? WHERE id = ?").bind(at, id).run();
      await markSucceeded(core, id, { r2Key: `k${day}`, sizeBytes: 1, sha256: "a".repeat(64), tables: {} });
      bucket.objects.set(`k${day}`, enc.encode("x"));
    }
    expect(await applyRetention(core, bucket, { enabled: true, retentionDays: 30 }, now)).toBe(4);
    expect([...bucket.objects.keys()].sort()).toEqual(["k5", "k6"]);
    expect((await listRuns(core)).filter((r) => r.status === "expired")).toHaveLength(4);
  });

  it("settings: defaults, validation, saving with audit", async () => {
    expect(await getBackupSettings(core)).toEqual({ enabled: true, retentionDays: 62 }); // monthly backups: two months
    expect(validateBackupSettings({ enabled: true, retentionDays: 3 })).toMatch(/7 to 365/);
    expect(validateBackupSettings({ enabled: "yes", retentionDays: 30 })).toMatch(/Choose/);
    const v = validateBackupSettings({ enabled: false, retentionDays: 90 });
    if (typeof v === "string") throw new Error(v);
    await saveBackupSettings(core, v, { email: "a@b.co" });
    expect(await getBackupSettings(core)).toEqual({ enabled: false, retentionDays: 90 });
    expect((await listAudit(core)).rows[0].action).toBe("backup.settings_changed");
  });

  it("keys are grouped by environment, database and date", () => {
    expect(backupKey("production", "b2b", "2026-12-13T22:00:01.123Z", "abcdef1234")).toBe("backups/production/b2b/2026-12-13/2026-12-13T22-00-01-123Z-abcdef12.sql");
  });
});

describe("configuration", () => {
  const ids = { core: "b3a7918e-b6ca-45c6-bd61-77080a6e51da", b2b: "1e0f0ec5-ec8d-4dc1-aebe-cc45a96a9724", local: "c51ec3b7-84b0-4426-bdcc-61ce838e4584" };
  it("names what's missing and never accepts a live database as the drill target", () => {
    expect(backupConfig({})).toEqual({ ok: false, missing: ["CF_API_TOKEN (secret)", "CF_ACCOUNT_ID", "D1_DATABASE_IDS"] });
    const base = { CF_API_TOKEN: "t", CF_ACCOUNT_ID: "a".repeat(32), D1_DATABASE_IDS: ids };
    const c = backupConfig(base);
    expect(c.ok && c.drill).toBeNull();
    const drillDb = createTestDb("core");
    expect(backupConfig({ ...base, RESTORE_DRILL_DB: drillDb, RESTORE_DRILL_DB_ID: ids.core }).ok && (backupConfig({ ...base, RESTORE_DRILL_DB: drillDb, RESTORE_DRILL_DB_ID: ids.core }) as { drill: unknown }).drill).toBeNull();
    const ok = backupConfig({ ...base, RESTORE_DRILL_DB: drillDb, RESTORE_DRILL_DB_ID: "9e0f0ec5-ec8d-4dc1-aebe-cc45a96a9724" });
    expect(ok.ok && ok.drill?.id).toBe("9e0f0ec5-ec8d-4dc1-aebe-cc45a96a9724");
    expect(databaseIds(JSON.stringify(ids))).toEqual(ids);
    expect(databaseIds({ core: "x" })).toBeNull();
  });

  it("backs up the identity database only where this environment has one", () => {
    const base = { CF_API_TOKEN: "t", CF_ACCOUNT_ID: "a".repeat(32) };
    const without = backupConfig({ ...base, D1_DATABASE_IDS: ids });
    expect(without.ok && without.databases).toEqual(["core", "b2b", "local"]);
    const identity = "8ff8bd68-72c1-4e5c-9f69-df6e93d85b3a";
    const withId = backupConfig({ ...base, D1_DATABASE_IDS: { ...ids, identity } });
    expect(withId.ok && withId.databases).toEqual(["core", "b2b", "local", "identity"]);
    expect(withId.ok && withId.ids.identity).toBe(identity);
    // A named but broken id is rejected, so a typo never silently skips a backup.
    expect(databaseIds({ ...ids, identity: "typo" })).toBeNull();
  });

  it("the history table accepts identity backups (migration 0015 keeps earlier runs)", async () => {
    const id = await createRun(core, "identity", "manual", "a@b.co");
    expect((await getRun(core, id))?.database).toBe("identity");
  });
});

describe("restore drill", () => {
  async function succeededBackup(bucket: ReturnType<typeof memBucket>, sql: string, tables: Record<string, number>) {
    const id = await createRun(core, "local", "manual", "a@b.co");
    bucket.objects.set("b.sql", enc.encode(sql));
    await markSucceeded(core, id, { r2Key: "b.sql", sizeBytes: sql.length, sha256: "a".repeat(64), tables });
    return id;
  }

  /**
   * Fake D1 import API that executes the uploaded SQL into the drill database. Like Cloudflare, it
   * keeps uploaded files per database + MD5: an init for a file it already holds returns no upload
   * URL and starts the import itself (the response is the first poll).
   */
  function fakeImportApi(drill: Db & { raw: import("node:sqlite").DatabaseSync }, uploads: Map<string, Uint8Array>) {
    let pending = "";
    const calls = { init: 0, put: 0, ingest: 0, reused: 0 };
    const stored = (db: string, md5: string) => uploads.get(`https://upload/${db}/${md5}`);
    const api: D1Api = {
      exportStep: async () => ({ status: "error" }),
      importInit: async (db, md5) => {
        calls.init++;
        const existing = stored(db, md5);
        if (existing && createHash("md5").update(existing).digest("hex") === md5) {
          calls.reused++;
          pending = new TextDecoder().decode(existing);
          return { kind: "already_uploaded", first: { status: "active", bookmark: "bm" } };
        }
        return { kind: "upload", uploadUrl: `https://upload/${db}/${md5}`, filename: `${md5}.sql` };
      },
      importIngest: async (db, md5) => {
        calls.ingest++;
        pending = new TextDecoder().decode(stored(db, md5));
        return { status: "active", bookmark: "bm" } satisfies ImportPoll;
      },
      importPoll: async () => {
        drill.raw.exec(pending);
        return { status: "complete", numQueries: 9 };
      },
    };
    const fetchFn = (async (url: string, init: RequestInit) => {
      calls.put++;
      const body = new Uint8Array(await new Response(init.body as ReadableStream).arrayBuffer());
      uploads.set(url, body);
      return new Response(null, { status: 200, headers: { etag: `"${createHash("md5").update(body).digest("hex")}"` } });
    }) as unknown as typeof fetch;
    return { api, fetchFn, calls };
  }

  const SQL = 'CREATE TABLE "people" (id INTEGER PRIMARY KEY, name TEXT);\nINSERT INTO "people" VALUES(1,\'Aji\');\nINSERT INTO "people" VALUES(2,\'دبي\');\n';

  it("restores into an emptied drill database and verifies row counts", async () => {
    const bucket = memBucket();
    const backupId = await succeededBackup(bucket, SQL, { people: 2 });
    const drillDb = createTestDb("local"); // starts with tables that must be removed first
    expect(await emptyDatabase(drillDb)).toBeGreaterThan(0);
    const { api, fetchFn } = fakeImportApi(drillDb, new Map());

    const d = await createDrill(core, backupId, { email: "a@b.co" });
    if (!d.ok) throw new Error();
    expect(await createDrill(core, backupId, { email: "a@b.co" })).toMatchObject({ ok: false, status: 409 }); // one at a time
    const first = await startImport({ api, bucket, hasher: nodeHasher, fetchFn: workersLike(fetchFn) }, "drill-db", "b.sql");
    await waitForImport(api, "drill-db", first, { sleep: async () => undefined });
    const v = await verifyCounts(drillDb, { people: 2 });
    expect(v).toEqual({ passed: true, detail: { people: { expected: 2, actual: 2 } }, brokenReferences: 0 });
    await finishDrill(core, d.id, v);
    expect((await listDrills(core))[0]).toMatchObject({ status: "passed" });
  });

  it("drills the same backup twice in a row: the first uploads, the second reuses Cloudflare's copy", async () => {
    const bucket = memBucket();
    const backupId = await succeededBackup(bucket, SQL, { people: 2 });
    const drillDb = createTestDb("local");
    const { api, fetchFn, calls } = fakeImportApi(drillDb, new Map());
    const deps = { api, bucket, hasher: nodeHasher, fetchFn: workersLike(fetchFn) };

    for (const round of [1, 2, 3]) {
      const d = await createDrill(core, backupId, { email: "a@b.co" });
      if (!d.ok) throw new Error();
      await emptyDatabase(drillDb); // the previous round's restore is still there
      await waitForImport(api, "drill-db", await startImport(deps, "drill-db", "b.sql"), { sleep: async () => undefined });
      const v = await verifyCounts(drillDb, { people: 2 });
      expect(v).toEqual({ passed: true, detail: { people: { expected: 2, actual: 2 } }, brokenReferences: 0 });
      await finishDrill(core, d.id, v);
      // Round 1 uploads and ingests; later rounds upload nothing and never call ingest.
      expect(calls).toEqual({ init: round, put: 1, ingest: 1, reused: round - 1 });
    }
    expect((await listDrills(core)).map((x) => x.status)).toEqual(["passed", "passed", "passed"]);
  });

  it("uploads again when the backup's checksum differs from the file Cloudflare already holds", async () => {
    const bucket = memBucket();
    const uploads = new Map<string, Uint8Array>();
    const drillDb = createTestDb("local");
    const { api, fetchFn, calls } = fakeImportApi(drillDb, uploads);
    const deps = { api, bucket, hasher: nodeHasher, fetchFn: workersLike(fetchFn) };
    await succeededBackup(bucket, SQL, { people: 2 });
    await emptyDatabase(drillDb);
    await waitForImport(api, "drill-db", await startImport(deps, "drill-db", "b.sql"), { sleep: async () => undefined });
    // A different backup (different MD5) never matches the stored copy, so it is uploaded.
    bucket.objects.set("b.sql", enc.encode(SQL + "INSERT INTO \"people\" VALUES(3,'x');\n"));
    await emptyDatabase(drillDb);
    await waitForImport(api, "drill-db", await startImport(deps, "drill-db", "b.sql"), { sleep: async () => undefined });
    expect(calls).toMatchObject({ put: 2, ingest: 2, reused: 0 });
    expect((await verifyCounts(drillDb, { people: 3 })).passed).toBe(true);
  });

  it("still refuses a first-time upload whose returned checksum doesn't match the backup", async () => {
    const bucket = memBucket();
    await succeededBackup(bucket, SQL, { people: 2 });
    const drillDb = createTestDb("local");
    const { api } = fakeImportApi(drillDb, new Map());
    const badPut = (async () => new Response(null, { status: 200, headers: { etag: '"0000"' } })) as unknown as typeof fetch;
    await expect(startImport({ api, bucket, hasher: nodeHasher, fetchFn: workersLike(badPut) }, "drill-db", "b.sql")).rejects.toThrow(/checksum doesn't match/);
  });

  it("fails the drill when the restored data doesn't match the backup", async () => {
    const bucket = memBucket();
    const backupId = await succeededBackup(bucket, SQL, { people: 3, missing_table: 1 });
    const drillDb = createTestDb("local");
    await emptyDatabase(drillDb);
    const { api, fetchFn } = fakeImportApi(drillDb, new Map());
    const d = await createDrill(core, backupId, { email: "a@b.co" });
    if (!d.ok) throw new Error();
    await waitForImport(api, "x", await startImport({ api, bucket, hasher: nodeHasher, fetchFn }, "x", "b.sql"), { sleep: async () => undefined });
    const v = await verifyCounts(drillDb, { people: 3, missing_table: 1 });
    expect(v.passed).toBe(false);
    expect(v.detail).toEqual({ people: { expected: 3, actual: 2 }, missing_table: { expected: 1, actual: null } });
    await finishDrill(core, d.id, { ...v, error: "Row counts after the restore don't match the backup." });
    expect(await backupNotificationSource(core).list()).toMatchObject([{ title: "Restore drill failed" }]);
  });

  it("fails the drill when restored rows point at rows that don't exist, even with matching counts", async () => {
    const drillDb = createTestDb("local");
    await emptyDatabase(drillDb);
    drillDb.raw.exec("PRAGMA foreign_keys = OFF; CREATE TABLE parent (id TEXT PRIMARY KEY); CREATE TABLE child (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES parent (id)); INSERT INTO parent VALUES ('p1'); INSERT INTO child VALUES ('c1', 'p1'), ('c2', 'gone');");
    const v = await verifyCounts(drillDb, { parent: 1, child: 2 });
    expect(v).toMatchObject({ passed: false, brokenReferences: 1, detail: { parent: { expected: 1, actual: 1 }, child: { expected: 2, actual: 2 } } });
  });

  it("empties a drill database whose copied triggers would refuse the deletes, children before parents", async () => {
    const drillDb = createTestDb("local");
    await emptyDatabase(drillDb);
    drillDb.raw.exec(`CREATE TABLE owners (id TEXT PRIMARY KEY);
      CREATE TABLE members (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES owners (id) ON DELETE CASCADE);
      CREATE TRIGGER keep_last BEFORE DELETE ON members BEGIN SELECT RAISE(ABORT, 'last_owner'); END;
      CREATE VIEW member_view AS SELECT * FROM members;
      INSERT INTO owners VALUES ('o1'); INSERT INTO members VALUES ('m1', 'o1');`);
    expect(await emptyDatabase(drillDb)).toBe(2);
    expect(drillDb.raw.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").get()).toEqual({ n: 0 });
  });

  it("can't drill a failed or missing backup", async () => {
    const bad = await createRun(core, "core", "manual", "a@b.co");
    await markFailed(core, bad, "x");
    expect(await createDrill(core, bad, { email: "a@b.co" })).toMatchObject({ ok: false, status: 409 });
    expect(await createDrill(core, "nope", { email: "a@b.co" })).toMatchObject({ ok: false, status: 404 });
  });
});

describe("security headers", () => {
  it("adds protective headers everywhere and no-store + noindex on admin", () => {
    const pub = withSecurityHeaders(new Response("ok", { headers: { "Cache-Control": "public, max-age=60" } }), new URL("https://uaegtm.com/"));
    expect(pub.headers.get("X-Frame-Options")).toBe("DENY");
    expect(pub.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(pub.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(pub.headers.get("Strict-Transport-Security")).toContain("max-age=31536000");
    expect(pub.headers.get("Cache-Control")).toBe("public, max-age=60");
    const admin = withSecurityHeaders(new Response("x"), new URL("https://uaegtm.com/api/admin/health"));
    expect(admin.headers.get("Cache-Control")).toBe("no-store");
    expect(admin.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(withSecurityHeaders(new Response("x"), new URL("http://localhost/")).headers.get("Strict-Transport-Security")).toBeNull();
  });
});
