import { describe, expect, it } from "vitest";
import { cloudflareD1Api } from "./d1-api";

/** A fetch that answers every call with one Cloudflare envelope and records the request bodies. */
function cf(result: unknown, success = true) {
  const bodies: unknown[] = [];
  const fetchFn = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ success, result, errors: success ? [] : [{ message: "nope" }] }), { status: success ? 200 : 400 });
  }) as unknown as typeof fetch;
  return { api: cloudflareD1Api("acct", "token", fetchFn), bodies };
}

describe("D1 import init", () => {
  it("returns the upload URL for a file Cloudflare doesn't have yet", async () => {
    const { api, bodies } = cf({ upload_url: "https://r2/up", filename: "db-md5.sql" });
    expect(await api.importInit("db", "md5")).toEqual({ kind: "upload", uploadUrl: "https://r2/up", filename: "db-md5.sql" });
    expect(bodies).toEqual([{ action: "init", etag: "md5" }]);
  });

  it("treats a response without an upload URL but with a progress bookmark as an import Cloudflare already started", async () => {
    const { api } = cf({ filename: "db-md5.sql", status: "active", at_bookmark: "bm-1", success: true, type: "import" });
    expect(await api.importInit("db", "md5")).toEqual({ kind: "already_uploaded", first: { status: "active", bookmark: "bm-1", error: undefined, numQueries: undefined } });
  });

  it("passes on a finished or failed import of the existing copy", async () => {
    expect(await cf({ status: "complete", at_bookmark: "bm", result: { num_queries: 7 } }).api.importInit("db", "md5")).toMatchObject({
      kind: "already_uploaded",
      first: { status: "complete", numQueries: 7 },
    });
    expect(await cf({ status: "error", error: "bad sql" }).api.importInit("db", "md5")).toMatchObject({
      kind: "already_uploaded",
      first: { status: "error", error: "bad sql" },
    });
  });

  it("never assumes an existing file when Cloudflare confirms neither an upload nor a started import", async () => {
    await expect(cf({ filename: "db-md5.sql" }).api.importInit("db", "md5")).rejects.toThrow(/no upload URL returned and no import started/);
    await expect(cf({}).api.importInit("db", "md5")).rejects.toThrow(/no upload URL returned and no import started/);
  });

  it("refuses an upload URL without a file name, and surfaces API errors", async () => {
    await expect(cf({ upload_url: "https://r2/up" }).api.importInit("db", "md5")).rejects.toThrow(/without a file name/);
    await expect(cf(null, false).api.importInit("db", "md5")).rejects.toThrow(/D1 import API: nope/);
  });
});
